"""
GlobeTrotter AI - Admin Authentication Router.
Provides secure credential verification against environment settings (.env),
HMAC-SHA256 Bearer token generation, HttpOnly session cookies, and route protection.
"""

import hmac
import hashlib
import time
import base64
import json
import secrets
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Header, Request, Response, status
from pydantic import BaseModel, Field
from app.config import get_settings
from app.utils.logging import logger

router = APIRouter(prefix="/auth", tags=["Admin Authentication"])
SESSION_COOKIE_NAME = "worldtourist_admin_session"


class LoginRequest(BaseModel):
    username: str = Field(..., description="Admin username")
    password: str = Field(..., description="Admin password")


class LoginResponse(BaseModel):
    status: str
    token: str
    username: str
    expires_in: int


class VerifyResponse(BaseModel):
    valid: bool
    username: str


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
    return username


@router.post("/login", response_model=LoginResponse)
def login_admin(payload: LoginRequest, response: Response):
    """
    Verifies admin credentials from .env settings.
    Uses timing-attack safe constant-time string comparison and issues both Bearer token
    and HttpOnly session cookie.
    """
    settings = get_settings()

    username_match = secrets.compare_digest(payload.username.strip(), settings.ADMIN_USERNAME)
    password_match = secrets.compare_digest(payload.password, settings.ADMIN_PASSWORD)

    if not (username_match and password_match):
        logger.warning(f"[Auth] Failed admin login attempt for username: '{payload.username}'")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrator credentials. Please verify your username and password.",
        )

    ttl_seconds = 86400
    token = generate_admin_token(settings.ADMIN_USERNAME, settings.JWT_SECRET_KEY, ttl_seconds=ttl_seconds)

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

    logger.info(f"[Auth] Admin user '{settings.ADMIN_USERNAME}' successfully authenticated.")
    return LoginResponse(
        status="success",
        token=token,
        username=settings.ADMIN_USERNAME,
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
def verify_session(authorization: Optional[str] = Header(None)):
    """Verifies active Admin Bearer token."""
    settings = get_settings()
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization token missing.",
        )

    token = authorization.split(" ", 1)[1].strip()
    username = verify_admin_token(token, settings.JWT_SECRET_KEY)

    if not username:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please log in again.",
        )

    return VerifyResponse(valid=True, username=username)
