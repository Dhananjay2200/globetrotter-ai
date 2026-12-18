"""
GlobeTrotter AI - Admin Authentication Router.
Provides secure credential verification against environment settings (.env),
3-attempt / 2-minute brute-force lockout synced across workers,
HMAC-SHA256 Bearer token generation, HttpOnly session cookies, and route protection.
"""

import hmac
import hashlib
import threading
import time
import base64
import json
import secrets
from typing import Dict, Optional, Tuple
from fastapi import APIRouter, Depends, HTTPException, Header, Request, Response, status
from pydantic import BaseModel, Field
from app.config import get_settings
from app.utils.logging import logger

router = APIRouter(prefix="/auth", tags=["Admin Authentication"])
SESSION_COOKIE_NAME = "worldtourist_admin_session"
AUTH_LOCKOUTS_KEY = "admin_auth_lockouts"
MAX_FAILED_LOGIN_ATTEMPTS = 3
LOCKOUT_DURATION_SECONDS = 120

_lockout_guard = threading.Lock()
_mem_lockouts: Dict[str, Dict[str, float]] = {}


class LoginRequest(BaseModel):
    code: str = Field("", max_length=6)
    username: str = Field(..., description="Admin username")
    password: str = Field(..., description="Admin password")


class LoginResponse(BaseModel):
    masked_email: str = ""
    status: str
    token: str
    username: str
    expires_in: int


class VerifyResponse(BaseModel):
    role: str
    valid: bool
    username: str


def _get_client_ip(request: Optional[Request]) -> str:
    if request is None:
        return "unknown"
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        first_ip = forwarded.split(",")[0].strip()
        if first_ip:
            return first_ip
    real_ip = request.headers.get("x-real-ip", "").strip()
    if real_ip:
        return real_ip
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def _read_lockouts() -> Dict[str, Dict[str, float]]:
    settings = get_settings()
    if settings.APP_ENV == "testing":
        return dict(_mem_lockouts)

    from app.database.models import SystemSetting
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        row = db.query(SystemSetting).filter(SystemSetting.key == AUTH_LOCKOUTS_KEY).first()
        if row and row.value:
            data = json.loads(row.value)
            if isinstance(data, dict):
                return data
    except Exception as exc:
        logger.debug(f"[Auth] Fallback reading lockouts from memory: {exc}")
    finally:
        db.close()
    return dict(_mem_lockouts)


def _write_lockouts(data: Dict[str, Dict[str, float]]) -> None:
    global _mem_lockouts
    now = time.time()
    # Prune expired lockouts so the map stays small
    cleaned = {
        ip: entry
        for ip, entry in data.items()
        if entry.get("locked_until", 0) > now or entry.get("attempts", 0) > 0
    }
    _mem_lockouts = cleaned

    settings = get_settings()
    if settings.APP_ENV == "testing":
        return

    from app.database.models import SystemSetting
    from app.database.session import SessionLocal

    db = SessionLocal()
    try:
        row = db.query(SystemSetting).filter(SystemSetting.key == AUTH_LOCKOUTS_KEY).first()
        serialized = json.dumps(cleaned)
        if row is None:
            db.add(SystemSetting(key=AUTH_LOCKOUTS_KEY, value=serialized))
        else:
            row.value = serialized
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.debug(f"[Auth] Fallback saving lockouts in memory: {exc}")
    finally:
        db.close()


def _check_ip_lockout(ip: str) -> int:
    """Returns remaining lockout seconds (>0) if locked, else 0."""
    with _lockout_guard:
        data = _read_lockouts()
        entry = data.get(ip)
        if not entry:
            return 0
        remaining = int(entry.get("locked_until", 0) - time.time())
        return max(0, remaining)


def _record_failed_attempt(ip: str) -> Tuple[int, int]:
    """
    Records a failed login attempt for `ip`.
    Returns (remaining_attempts_before_lockout, lockout_seconds_if_triggered).
    """
    with _lockout_guard:
        data = _read_lockouts()
        now = time.time()
        entry = data.get(ip) or {"attempts": 0, "locked_until": 0}
        if entry.get("locked_until", 0) > now:
            return 0, max(1, int(entry["locked_until"] - now))

        attempts = int(entry.get("attempts", 0)) + 1
        if attempts >= MAX_FAILED_LOGIN_ATTEMPTS:
            data[ip] = {"attempts": 0, "locked_until": now + LOCKOUT_DURATION_SECONDS}
            _write_lockouts(data)
            return 0, LOCKOUT_DURATION_SECONDS

        data[ip] = {"attempts": attempts, "locked_until": 0}
        _write_lockouts(data)
        return MAX_FAILED_LOGIN_ATTEMPTS - attempts, 0


def _clear_failed_attempts(ip: str) -> None:
    with _lockout_guard:
        data = _read_lockouts()
        if ip in data:
            data.pop(ip, None)
            _write_lockouts(data)


def generate_admin_token(username: str, secret: str, ttl_seconds: int = 86400) -> str:
    """
    Generates a cryptographically signed HMAC-SHA256 session token.
    Token format: base64(payload).signature
    """
    payload = {
        "sub": username,
        "exp": int(time.time()) + ttl_seconds,
        "iat": int(time.time()),
    }
    payload_json = json.dumps(payload, separators=(',', ':'))
    payload_b64 = base64.urlsafe_b64encode(payload_json.encode()).decode().rstrip("=")
    sig = hmac.new(secret.encode("utf-8"), payload_b64.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{payload_b64}.{sig}"


def verify_admin_token(token: str, secret: str) -> Optional[str]:
    """
    Validates token signature and expiration.
    Returns username if valid, None if invalid or expired.
    """
    try:
        parts = token.split(".")
        if len(parts) != 2:
            return None
        payload_b64, sig = parts
        expected_sig = hmac.new(secret.encode("utf-8"), payload_b64.encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return None

        # Re-add padding for base64 decode
        padding = "=" * ((4 - len(payload_b64) % 4) % 4)
        payload_bytes = base64.urlsafe_b64decode((payload_b64 + padding).encode("utf-8"))
        payload = json.loads(payload_bytes.decode("utf-8"))

        if payload.get("exp", 0) < int(time.time()):
            return None

        return payload.get("sub")
    except Exception as exc:
        logger.warning(f"[Auth] Token verification failed: {exc}")
        return None


def _extract_token(request: Optional[Request], authorization: Optional[str]) -> Optional[str]:
    if authorization and authorization.lower().startswith("bearer "):
        candidate = authorization.split(" ", 1)[1].strip()
        if candidate:
            return candidate
    if request is not None:
        cookie_val = request.cookies.get(SESSION_COOKIE_NAME)
        if cookie_val:
            return cookie_val.strip()
    return None


def require_admin(
    request: Request,
    authorization: Optional[str] = Header(None),
) -> str:
    """FastAPI dependency protecting mutating admin endpoints."""
    settings = get_settings()
    token = _extract_token(request, authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Administrative authentication required.",
        )

    username = verify_admin_token(token, settings.JWT_SECRET_KEY)
    if not username:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired administrative session.",
        )
    if username.startswith("member:"):
        from app.services.desk_login import member
        _, handle, identity = username.split(":", 2)
        record = member(handle)
        if not settings.TEAM_PASSWORD or not record or record["identity"] != identity:
            raise HTTPException(401, "Sign in again.")
        if record["role"] != "Owner":
            path = request.url.path.split("/")
            if any(part in path for part in ("users", "settings", "automation", "newsletter", "providers")):
                if not (request.method == "GET" and "automation" in path):
                    raise HTTPException(403, "Owner access required.")
            if request.method not in ("GET","HEAD") and (record["role"] == "Viewer" or "categories" in path):
                raise HTTPException(403, "Insufficient permissions.")
        return handle
    if username != settings.ADMIN_USERNAME:
        raise HTTPException(401, "Sign in again.")
    return username


@router.get("/lockout-status")
def get_lockout_status(request: Request):
    """Returns remaining lockout seconds for the requesting client IP."""
    client_ip = _get_client_ip(request)
    remaining = _check_ip_lockout(client_ip)
    return {
        "locked": remaining > 0,
        "retry_after": remaining,
        "max_attempts": MAX_FAILED_LOGIN_ATTEMPTS,
    }


@router.post("/login", response_model=LoginResponse)
def login_admin(payload: LoginRequest, request: Request, response: Response):
    """
    Verifies admin credentials from .env settings.
    Enforces a 2-minute (120s) lockout after 3 consecutive failed attempts.
    """
    settings = get_settings()
    client_ip = _get_client_ip(request)

    locked_remaining = _check_ip_lockout(client_ip)
    if locked_remaining > 0:
        mins, secs = divmod(locked_remaining, 60)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed login attempts. Please wait {mins}m {secs:02d}s before trying again.",
            headers={"Retry-After": str(locked_remaining)},
        )

    from app.services.desk_login import member, challenge
    username = payload.username.strip()
    owner = secrets.compare_digest(username.encode(), settings.ADMIN_USERNAME.encode())
    record = member(username) if not owner and settings.TEAM_PASSWORD else None
    pw_bytes = payload.password.encode()
    if owner:
        valid_pw = (
            (bool(settings.ADMIN_PASSWORD) and secrets.compare_digest(pw_bytes, settings.ADMIN_PASSWORD.encode()))
            or (bool(settings.TEAM_PASSWORD) and secrets.compare_digest(pw_bytes, settings.TEAM_PASSWORD.encode()))
        )
    else:
        valid_pw = bool(record and settings.TEAM_PASSWORD and secrets.compare_digest(pw_bytes, settings.TEAM_PASSWORD.encode()))
    if not valid_pw:
        attempts_left, lockout_sec = _record_failed_attempt(client_ip)
        if lockout_sec > 0:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many failed login attempts (3/3). Login locked for 2 minutes.",
                headers={"Retry-After": str(lockout_sec)},
            )
        attempt_word = "attempt" if attempts_left == 1 else "attempts"
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid administrator credentials. Please verify your username and password. ({attempts_left} {attempt_word} remaining)",
        )

    from app.api.routes.admin_ops import _ensure_tables
    from app.database.session import SessionLocal as _SessionLocal
    from sqlalchemy import text as _text

    owner_email = settings.ADMIN_EMAIL.strip()
    try:
        _ensure_tables()
        with _SessionLocal() as _db:
            db_owner_email = _db.execute(_text("SELECT email FROM admin_team_users WHERE role='Owner' ORDER BY id LIMIT 1")).scalar()
            if db_owner_email:
                owner_email = db_owner_email.strip()
    except Exception:
        pass

    subject = settings.ADMIN_USERNAME
    login_email = record["email"] if record else owner_email
    login_role = record["role"] if record else "Owner"
    login_method = "email_otp" if (record or settings.ADMIN_EMAIL_OTP) else "password"

    if record or settings.ADMIN_EMAIL_OTP:
        identity = record["identity"] if record else "owner"
        masked = challenge(identity, login_email, payload.code)
        if masked:
            return LoginResponse(status="email_required", token="", expires_in=300,
                                 username=username, masked_email=masked)
        if record:
            subject = f"member:{username.lower()}:{identity}"
    _clear_failed_attempts(client_ip)

    try:
        _ensure_tables()
        with _SessionLocal() as _db:
            if record:
                _db.execute(_text("UPDATE admin_team_users SET status='active', last_active_at=CURRENT_TIMESTAMP WHERE id=:id"),
                            {"id": record["id"]})
            _db.execute(
                _text("""INSERT INTO admin_login_history (user_email, role, ip_address, user_agent, method, success)
                         VALUES (:email, :role, :ip, :ua, :method, TRUE)"""),
                {
                    "email": login_email or username,
                    "role": login_role,
                    "ip": client_ip,
                    "ua": (request.headers.get("user-agent") or "")[:240],
                    "method": login_method,
                },
            )
            _db.commit()
    except Exception:
        pass

    ttl_seconds = 86400 * 15
    token = generate_admin_token(subject, settings.JWT_SECRET_KEY, ttl_seconds=ttl_seconds)

    cookie_domain = (
        settings.COOKIE_DOMAIN
        if settings.APP_ENV == "production" and settings.COOKIE_DOMAIN
        else None
    )
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.cookie_secure_flag,
        samesite=settings.COOKIE_SAMESITE,
        domain=cookie_domain,
        max_age=ttl_seconds,
        path="/",
    )

    logger.info("[Auth] Travel desk session established.")
    return LoginResponse(
        status="success",
        token=token,
        username=username,
        expires_in=ttl_seconds,
    )


@router.post("/logout")
def logout_admin(response: Response):
    """Clears the HttpOnly admin session cookie."""
    settings = get_settings()
    cookie_domain = (
        settings.COOKIE_DOMAIN
        if settings.APP_ENV == "production" and settings.COOKIE_DOMAIN
        else None
    )
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        domain=cookie_domain,
        path="/",
    )
    return {"status": "logged_out"}


@router.get("/verify", response_model=VerifyResponse)
def verify_session(request: Request, authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Authorization token missing.")
    username = require_admin(request, authorization)
    if username == get_settings().ADMIN_USERNAME:
        role = "Owner"
    else:
        from app.services.desk_login import member
        current = member(username)
        if not current:
            raise HTTPException(401, "Sign in again.")
        role = current["role"]
    return VerifyResponse(valid=True, username=username, role=role)


# ==============================================================================
# PUBLIC READER GOOGLE SIGN-IN
# ==============================================================================

READER_COOKIE_NAME = "worldtourism_reader_session"


class GoogleLoginRequest(BaseModel):
    credential: str


def _verify_google_id_token(credential: str, client_id: str) -> dict:
    try:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token

        return id_token.verify_oauth2_token(
            credential, google_requests.Request(), client_id
        )
    except ImportError:
        import requests as http_requests

        resp = http_requests.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": credential},
            timeout=10,
        )
        if resp.status_code != 200:
            raise ValueError("Invalid Google token")
        claims = resp.json()
        if claims.get("aud") != client_id:
            raise ValueError("Token audience mismatch")
        if str(claims.get("email_verified")).lower() != "true":
            raise ValueError("Email not verified")
        claims["email_verified"] = True
        return claims


def _sign_reader_token(user_id: int, email: str, secret: str, expires_seconds: int = 86400 * 7) -> str:
    payload = {
        "sub": email,
        "role": "READER",
        "user_id": user_id,
        "exp": int(time.time()) + expires_seconds,
    }
    payload_b64 = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    sig = hmac.new(secret.encode(), payload_b64.encode(), hashlib.sha256).hexdigest()
    return f"{payload_b64}.{sig}"


def _verify_reader_token(token: str, secret: str) -> Optional[dict]:
    try:
        payload_b64, sig = token.split(".", 1)
        expected = hmac.new(secret.encode(), payload_b64.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        padded = payload_b64 + "=" * (-len(payload_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode()).decode())
        if payload.get("role") != "READER" or int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


@router.get("/google/config")
def google_auth_config():
    from app.config import Settings

    cfg = Settings()
    return {"client_id": cfg.GOOGLE_CLIENT_ID or ""}


@router.post("/google")
def google_login(req: GoogleLoginRequest, response: Response):
    from app.config import Settings
    from app.database.models import ReaderUser
    from app.database.session import SessionLocal

    cfg = Settings()
    if not cfg.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=503,
            detail="Google sign-in is not configured yet (set GOOGLE_CLIENT_ID in .env).",
        )
    try:
        claims = _verify_google_id_token(req.credential, cfg.GOOGLE_CLIENT_ID)
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Google sign-in could not be verified.") from exc

    email = (claims.get("email") or "").strip().lower()
    if not email or not claims.get("email_verified") or not claims.get("sub"):
        raise HTTPException(status_code=401, detail="Google account email is not verified.")

    db = SessionLocal()
    try:
        user = db.query(ReaderUser).filter(ReaderUser.email == email).first()
        if not user:
            user = ReaderUser(email=email, name=claims.get("name"), google_sub=claims["sub"])
            db.add(user)
        elif user.google_sub and user.google_sub != claims["sub"]:
            raise HTTPException(status_code=409, detail="This email is linked to a different Google account.")
        else:
            user.google_sub = claims["sub"]
            user.name = user.name or claims.get("name")
        db.commit()
        db.refresh(user)
        token = _sign_reader_token(user.id, user.email, cfg.JWT_SECRET_KEY)
        cookie_domain = cfg.COOKIE_DOMAIN if cfg.APP_ENV == "production" and cfg.COOKIE_DOMAIN else None
        response.set_cookie(
            key=READER_COOKIE_NAME,
            value=token,
            httponly=True,
            secure=cfg.cookie_secure_flag,
            samesite=cfg.COOKIE_SAMESITE,
            domain=cookie_domain,
            max_age=86400 * 7,
            path="/",
        )
        return {"user": {"email": user.email, "name": user.name or ""}}
    finally:
        db.close()


@router.get("/reader/me")
def reader_me(request: Request):
    from app.config import Settings
    from app.database.models import ReaderUser
    from app.database.session import SessionLocal

    cfg = Settings()
    token = request.cookies.get(READER_COOKIE_NAME)
    if not token:
        raise HTTPException(status_code=401, detail="Not signed in.")
    claims = _verify_reader_token(token, cfg.JWT_SECRET_KEY)
    if not claims:
        raise HTTPException(status_code=401, detail="Session expired.")

    db = SessionLocal()
    try:
        user = db.query(ReaderUser).filter(ReaderUser.id == claims.get("user_id")).first()
        if not user:
            raise HTTPException(status_code=401, detail="Session expired.")
        return {"email": user.email, "name": user.name or ""}
    finally:
        db.close()


@router.post("/reader/logout")
def reader_logout(response: Response):
    from app.config import Settings

    cfg = Settings()
    cookie_domain = cfg.COOKIE_DOMAIN if cfg.APP_ENV == "production" and cfg.COOKIE_DOMAIN else None
    response.delete_cookie(key=READER_COOKIE_NAME, domain=cookie_domain, path="/")
    return {"status": "logged_out"}


class ContactMailRequest(BaseModel):
    email: str
    message: str = ""


@router.post("/contact")
def send_footer_contact_mail(req: ContactMailRequest):
    import smtplib
    from datetime import datetime
    from email.message import EmailMessage
    from app.config import Settings

    sender_email = (req.email or "").strip()
    if len(sender_email) > 320 or "@" not in sender_email:
        raise HTTPException(status_code=422, detail="Please enter a valid email address.")

    if not (req.message or "").strip():
        from app.services.newsletter_service import subscribe_user
        try:
            return subscribe_user(sender_email)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))

    cfg = Settings()

    host = (cfg.SMTP_HOST or "").strip()
    smtp_user = (cfg.SMTP_USERNAME or "").strip()
    smtp_pass = (cfg.SMTP_PASSWORD or "").strip()
    from_addr = (cfg.SMTP_FROM_EMAIL or smtp_user).strip()
    to_addr = (cfg.CONTACT_TO_EMAIL or from_addr or smtp_user).strip()

    if not host or not from_addr or not to_addr:
        raise HTTPException(
            status_code=503,
            detail="Mail service is not configured yet (set SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD, CONTACT_TO_EMAIL in .env).",
        )

    msg = EmailMessage()
    msg["Subject"] = f"[World Tourist] Reader message from {sender_email}"
    msg["From"] = from_addr
    msg["To"] = to_addr
    msg["Reply-To"] = sender_email
    body_text = (req.message or "").strip() or "(No message text provided — reader submitted their email in the footer.)"
    msg.set_content(
        f"Site: World Tourist ({cfg.SITE_URL})\n"
        f"From Email: {sender_email}\n"
        f"Sent At (UTC): {datetime.utcnow().isoformat()}Z\n\n"
        f"Message:\n{body_text}\n"
    )

    try:
        with smtplib.SMTP(host, cfg.SMTP_PORT, timeout=15) as server:
            if cfg.SMTP_USE_TLS:
                server.starttls()
            if smtp_user and smtp_pass:
                server.login(smtp_user, smtp_pass)
            server.send_message(msg)
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Could not send email right now. Please try again.") from exc

    return {"status": "sent", "to": to_addr}


class SubscribeRequest(BaseModel):
    email: str


@router.post("/subscribe")
def subscribe_newsletter(req: SubscribeRequest):
    from app.services.newsletter_service import subscribe_user
    try:
        return subscribe_user(req.email)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/unsubscribe")
def unsubscribe_newsletter(token: str = ""):
    from fastapi.responses import HTMLResponse
    from app.services.newsletter_service import unsubscribe_by_token
    ok = unsubscribe_by_token(token)
    msg = "You have been unsubscribed from World Tourism updates." if ok else "Unsubscribe link is invalid or already used."
    return HTMLResponse(f"<html><body style='font-family:sans-serif;padding:40px;text-align:center'><h2>{msg}</h2></body></html>")


@router.post("/newsletter/send-digest")
def trigger_newsletter_digest(_admin: str = Depends(require_admin)):
    from app.services.newsletter_service import send_digest_to_all
    return send_digest_to_all()
