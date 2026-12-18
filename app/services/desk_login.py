"""Email challenges for explicitly bound travel desk members."""
from email.message import EmailMessage
import hmac
import re
import secrets
import time
from fastapi import HTTPException
from sqlalchemy import text, delete
from app.database.models import DeskLogin, DeskChallenge
from app.database.session import SessionLocal
from app.config import get_settings


def bind(db, user_id, username):
    username = username.strip().lower()
    if not re.fullmatch(r"[a-z0-9_.-]{3,64}", username) or username == get_settings().ADMIN_USERNAME.lower():
        raise HTTPException(422, "Use a unique username with 3 to 64 letters, numbers, dots, dashes or underscores.")
    if db.get(DeskLogin, username):
        raise HTTPException(409, "Username already assigned.")
    db.add(DeskLogin(username=username, user_id=user_id, identity=secrets.token_hex(24)))


def member(username):
    with SessionLocal() as db:
        binding = db.get(DeskLogin, username.lower())
        if not binding:
            return None
        row = db.execute(text("SELECT id, role, email FROM admin_team_users WHERE id=:id "
                              "AND status IN ('active','invited')"), {"id":binding.user_id}).mappings().first()
        if not row or row["role"] not in {"Owner","Editor","Viewer"}:
            return None
        return dict(row, identity=binding.identity)


def send_code(email, code):
    from app.services.newsletter_service import _open_smtp
    server, sender = _open_smtp()
    if server is None:
        raise ValueError("SMTP unavailable")
    with server:
        msg = EmailMessage()
        msg["From"], msg["To"] = sender, email
        msg["Subject"] = "World Tourism sign-in code"
        msg.set_content(f"Your World Tourism code is {code}. It expires in five minutes. Never share this code.")
        server.send_message(msg)


def challenge(identity, email, code):
    if not re.fullmatch(r"[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+", email):
        raise HTTPException(503, "Sign-in email is not configured.")
    now = int(time.time())
    cfg = get_settings()
    def digest(value):
        return hmac.digest(cfg.JWT_SECRET_KEY.encode(), f"{identity}:{email}:{value}".encode(), "sha256").hex()
    with SessionLocal() as db:
        row = db.get(DeskChallenge, identity, with_for_update=True)
        if code:
            if not row or row.expires <= now or row.attempts >= 5:
                raise HTTPException(401, "Request a fresh code.")
            if not secrets.compare_digest(row.digest, digest(code)):
                row.attempts += 1
                db.commit()
                raise HTTPException(401, "Incorrect sign-in code.")
            used = db.execute(delete(DeskChallenge).where(DeskChallenge.identity == identity,
                              DeskChallenge.digest == row.digest, DeskChallenge.expires > now))
            if used.rowcount != 1:
                raise HTTPException(401, "Request a fresh code.")
            db.commit()
            return None
        if row and row.expires > now + 240:
            raise HTTPException(400, "Use the latest email or wait one minute before resending.")
        code = f"{secrets.randbelow(1000000):06d}"
        db.merge(DeskChallenge(identity=identity, digest=digest(code), expires=now+300, attempts=0))
        db.flush()
        try:
            send_code(email, code)
        except Exception:
            raise HTTPException(503, "Unable to deliver the sign-in email.") from None
        db.commit()
    local, domain = email.split("@")
    return local[:1] + "***" + (local[-1:] if len(local)>2 else "") + "@" + domain
