"""
Admin Operations API Routes (World Tourism):
  - Source Requests Inbox (inspect article + stored ResearchSource rows, send sources by email, reject with reason)
  - Platform Settings (General, Publishing, Hero, Languages, Integrations + SMTP test, Notifications, Ads)
  - Editorial Users & Access Control (Invite, Roles, TOTP 2FA setup/verify, Login history)
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import re
from urllib.parse import unquote, urlsplit
import smtplib
import struct
import time
import uuid
from email.message import EmailMessage
from typing import Any, Dict, List, Optional

from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import text

from app.api.routes.auth import require_admin
from app.config import get_settings
from app.database.models import Article, ResearchSource
from app.database.session import SessionLocal, engine
from app.services.scheduler_service import automation_manager

router = APIRouter(prefix="/admin-ops", tags=["Admin Operations"])

_TABLES_READY = False


def _ensure_tables() -> None:
    global _TABLES_READY
    if _TABLES_READY:
        return
    key_type = "INTEGER" if engine.dialect.name == "sqlite" else "SERIAL"
    with engine.begin() as conn:
        conn.execute(text(f"""
            CREATE TABLE IF NOT EXISTS admin_source_requests (
                id {key_type} PRIMARY KEY,
                requester_name VARCHAR(160) DEFAULT '',
                requester_email VARCHAR(255) DEFAULT '',
                article_id INTEGER NULL,
                article_title VARCHAR(500) DEFAULT '',
                url VARCHAR(1000) DEFAULT '',
                jurisdiction_or_region VARCHAR(200) DEFAULT '',
                notes TEXT DEFAULT '',
                status VARCHAR(32) DEFAULT 'pending',
                rejection_reason TEXT DEFAULT '',
                sent_email_body TEXT DEFAULT '',
                handled_by VARCHAR(160) DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
        conn.execute(text(f"""
            CREATE TABLE IF NOT EXISTS admin_platform_settings (
                id INTEGER PRIMARY KEY,
                settings_json TEXT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
        conn.execute(text(f"""
            CREATE TABLE IF NOT EXISTS admin_team_users (
                id {key_type} PRIMARY KEY,
                name VARCHAR(160) NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                role VARCHAR(32) NOT NULL DEFAULT 'Editor',
                totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
                totp_required BOOLEAN NOT NULL DEFAULT TRUE,
                totp_secret VARCHAR(128) DEFAULT '',
                status VARCHAR(32) NOT NULL DEFAULT 'active',
                last_active_at TIMESTAMP NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
        conn.execute(text(f"""
            CREATE TABLE IF NOT EXISTS admin_login_history (
                id {key_type} PRIMARY KEY,
                user_email VARCHAR(255) NOT NULL,
                role VARCHAR(32) DEFAULT 'Owner',
                ip_address VARCHAR(128) DEFAULT '',
                user_agent VARCHAR(500) DEFAULT '',
                method VARCHAR(64) DEFAULT 'password',
                success BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
    _TABLES_READY = True


def _mask_secret(val: Optional[str]) -> str:
    s = (val or "").strip()
    if not s:
        return ""
    if len(s) <= 8:
        return "*" * len(s)
    return f"{s[:4]}{'*' * min(12, len(s) - 8)}{s[-4:]}"


def _default_settings() -> Dict[str, Any]:
    s = get_settings()
    return {
        "general": {
            "siteName": "World Tourism",
            "domain": "worldtourism.in",
            "logoLightUrl": "/brand/logo-light.svg",
            "logoDarkUrl": "/brand/logo-dark-transparent.svg",
            "socialYoutube": "https://youtube.com",
            "socialInstagram": "https://instagram.com",
            "socialFacebook": "https://facebook.com",
            "socialX": "https://x.com",
            "shareWhatsapp": "https://wa.me/?text={text}",
            "shareX": "https://twitter.com/intent/tweet?text={title}&url={url}",
            "shareFacebook": "https://www.facebook.com/sharer/sharer.php?u={url}",
            "shareInstagram": "https://www.instagram.com/",
            "grievanceOfficerName": "Editorial Grievance Desk",
            "grievanceOfficerEmail": "grievance@worldtourism.in",
            "disclaimer": "Verified travel guides, cultural dispatches, and destination intelligence.",
        },
        "publishing": {
            "dailyTarget": max(200, int(getattr(s, "DAILY_ARTICLE_LIMIT", 200) or 200)),
            "cadenceMinutes": 5,
            "cadenceMode": "interval",
            "categoryMix": "50% Destination Guides / 50% Travel Dispatches",
            "autoHoldSensitive": False,
            "qualityThreshold": float(getattr(s, "DEFAULT_QUALITY_THRESHOLD", 8.0) or 8.0),
        },
        "hero": {
            "halfLifeHours": 12,
            "maxHeroHours": 48,
            "layoutMode": "Editorial Hero + Destination Grid",
            "showLiveStrip": True,
        },
        "languages": {
            "enabledLanguages": ["en"],
            "indexingEnabled": True,
        },
        "integrations": {
            "ga4Id": "",
            "clarityId": "",
        },
        "notifications": {
            "recipientEmails": "admin@worldtourism.in",
            "notifyOnFailure": True,
            "notifyOnQuota": True,
            "failureThreshold": 3,
        },
        "ads": {
            "headerSlot": False,
            "headerImageUrl": "",
            "headerTargetUrl": "",
            "inArticleSlot": False,
            "inArticleImageUrl": "",
            "inArticleTargetUrl": "",
            "sidebarSlot": False,
            "sidebarImageUrl": "",
            "sidebarTargetUrl": "",
            "footerSlot": False,
            "footerImageUrl": "",
            "footerTargetUrl": "",
            "adsTxt": "# Add your authorized digital sellers (ads.txt) entries here\n",
        },
    }


def _integration_status() -> List[Dict[str, Any]]:
    s = get_settings()
    keys = [
        ("NVIDIA NIM", getattr(s, "NVIDIA_API_KEY", "")),
        ("Tavily Research", getattr(s, "TAVILY_API_KEY", "")),
        ("Geoapify Places", getattr(s, "GEOAPIFY_API_KEY", "")),
        ("Unsplash Media", getattr(s, "UNSPLASH_ACCESS_KEY", "")),
        ("Pexels Media", getattr(s, "PEXELS_API_KEY", "")),
        ("SMTP Mailer", os.getenv("SMTP_HOST", "")),
    ]
    return [
        {"name": name, "configured": bool((val or "").strip()), "masked": _mask_secret(val)}
        for name, val in keys
    ]


def _generate_totp_code(secret_b32: str, for_time: Optional[int] = None) -> str:
    padded = secret_b32.upper() + "=" * ((8 - len(secret_b32) % 8) % 8)
    key = base64.b32decode(padded, casefold=True)
    counter = int((for_time or time.time()) // 30)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(code_int % 1_000_000).zfill(6)


def _verify_totp_code(secret_b32: str, code: str) -> bool:
    clean = (code or "").strip().replace(" ", "")
    if not clean.isdigit() or len(clean) != 6 or not secret_b32:
        return False
    now = int(time.time())
    return any(_generate_totp_code(secret_b32, now + drift) == clean for drift in (-30, 0, 30))


def _seed_initial_users(db) -> None:
    count = db.execute(text("SELECT COUNT(*) FROM admin_team_users")).scalar() or 0
    if count == 0:
        s = get_settings()
        owner_email = s.ADMIN_EMAIL.strip() or f"{(s.ADMIN_USERNAME or 'admin').strip()}@worldtourism.in"
        secret = base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")
        db.execute(
            text("""
                INSERT INTO admin_team_users (name, email, role, totp_enabled, totp_required, totp_secret, status, last_active_at)
                VALUES (:name, :email, 'Owner', FALSE, TRUE, :secret, 'active', CURRENT_TIMESTAMP)
            """),
            {"name": s.ADMIN_USERNAME or "Admin", "email": owner_email, "secret": secret},
        )
        db.commit()


class SourceRequestCreate(BaseModel):
    requester_name: str = ""
    requester_email: str = ""
    article_id: Optional[int] = None
    article_title: str = ""
    url: str = ""
    jurisdiction_or_region: str = ""
    notes: str = ""


class SendSourcesPayload(BaseModel):
    recipient_email: Optional[str] = None
    subject: Optional[str] = None
    body: str


class RejectRequestPayload(BaseModel):
    reason: str


def _source_article(db, reference, article_id=None):
    if article_id:
        return db.get(Article, article_id)
    value = (reference or "").strip()
    code = re.fullmatch(r"WT-([0-9]{1,10})", value, re.I)
    if code:
        number = int(code[1])
        return db.get(Article, number) if 0 < number <= 2147483647 else None
    try:
        url = urlsplit(value)
    except ValueError:
        return None
    if url.netloc and url.hostname not in {"worldtourism.in", "www.worldtourism.in"}:
        return None
    path = url.fragment if url.fragment.startswith("post/") else url.path
    slug = unquote(path.rstrip("/").split("/")[-1])
    return db.query(Article).filter(Article.slug == slug).first() if slug else None


def _external_source(value):
    try:
        link = urlsplit(value)
        host = (link.hostname or "").rstrip(".")
        return (link.scheme in {"http", "https"} and "." in host
                and not re.search(r"\s", value) and not link.username
                and host != "worldtourism.in" and not host.endswith(".worldtourism.in"))
    except ValueError:
        return False


def _has_source(body):
    return any(_external_source(url) for url in re.findall(r"https?://[^\s<>]+", body, re.I))


@router.get("/source-requests")
def list_source_requests(_admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        rows = db.execute(text("""
            SELECT id, requester_name, requester_email, article_id, article_title, url,
                   jurisdiction_or_region, notes, status, rejection_reason, sent_email_body,
                   handled_by, created_at, updated_at
            FROM admin_source_requests
            ORDER BY id DESC
        """)).mappings().all()

        results = []
        for r in rows:
            item = dict(r)
            article_sources: List[Dict[str, str]] = []
            art = _source_article(db, item.get("url") or item.get("article_title"), item.get("article_id"))
            if art:
                item.update(article_id=art.id, article_title=art.title, article_slug=art.slug)
                sources = db.query(ResearchSource).filter(
                    (ResearchSource.article_id == art.id) |
                    ((ResearchSource.article_id.is_(None)) & (ResearchSource.topic_id == art.topic_id))
                ).order_by(ResearchSource.id).all()
                seen = set()
                for source in sources:
                    url = (source.url or "").strip()
                    if url not in seen and _external_source(url):
                        seen.add(url)
                        article_sources.append({"label": source.publisher or source.title or "Research source", "value": url})
            item["stored_sources"] = article_sources
            item["missing_sent_sources"] = item["status"] == "sent" and not _has_source(item.get("sent_email_body") or "")
            results.append(item)
        return {"requests": results}
    finally:
        db.close()


_PUBLIC_SR_BUCKETS: Dict[str, List[float]] = {}


class PublicSourceRequestCreate(BaseModel):
    article_code_or_url: str
    requester_name: str
    requester_email: str
    reason: str = ""


@router.post("/public/source-request")
def create_public_source_request(payload: PublicSourceRequestCreate, request: Request):
    ip = (request.headers.get("cf-connecting-ip") or request.headers.get("x-forwarded-for") or (request.client.host if request.client else "unknown")).split(",")[0].strip()
    now = time.time()
    bucket = [t for t in _PUBLIC_SR_BUCKETS.get(ip, []) if now - t < 60]
    if len(bucket) >= 5:
        raise HTTPException(status_code=429, detail="Too many requests. Please wait a minute before trying again.")
    bucket.append(now)
    _PUBLIC_SR_BUCKETS[ip] = bucket

    code_or_url = payload.article_code_or_url.strip()
    if not code_or_url or not payload.requester_name.strip() or "@" not in payload.requester_email:
        raise HTTPException(status_code=400, detail="Please enter an article code/URL, your name, and a valid email.")

    _ensure_tables()
    db = SessionLocal()
    try:
        art = _source_article(db, code_or_url)
        db.execute(
            text("""
                INSERT INTO admin_source_requests
                (requester_name, requester_email, article_id, article_title, url, jurisdiction_or_region, notes, status)
                VALUES (:name, :email, :aid, :atitle, :url, :jur, :notes, 'pending')
            """),
            {
                "name": payload.requester_name.strip()[:160],
                "email": payload.requester_email.strip()[:255],
                "aid": art.id if art else None,
                "atitle": art.title if art else code_or_url[:300],
                "url": code_or_url[:500],
                "jur": "Global",
                "notes": payload.reason.strip()[:1000],
            },
        )
        db.commit()
        return {"ok": True, "message": "Source request received. Our editorial desk will email you the recorded sources."}
    finally:
        db.close()


@router.post("/source-requests")
def create_source_request(payload: SourceRequestCreate, _admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        art_title = payload.article_title.strip()
        if payload.article_id and not art_title:
            art = db.query(Article).filter(Article.id == payload.article_id).first()
            if art:
                art_title = art.title
        row = db.execute(
            text("""
                INSERT INTO admin_source_requests
                (requester_name, requester_email, article_id, article_title, url, jurisdiction_or_region, notes, status)
                VALUES (:name, :email, :aid, :atitle, :url, :jur, :notes, 'pending')
                RETURNING id, requester_name, requester_email, article_id, article_title, url,
                          jurisdiction_or_region, notes, status, rejection_reason, created_at
            """),
            {
                "name": payload.requester_name.strip(),
                "email": payload.requester_email.strip(),
                "aid": payload.article_id,
                "atitle": art_title,
                "url": payload.url.strip(),
                "jur": payload.jurisdiction_or_region.strip() or "Global",
                "notes": payload.notes.strip(),
            },
        ).mappings().first()
        db.commit()
        return {"request": dict(row)}
    finally:
        db.close()


def _send_smtp_mail(to_email: str, subject: str, body: str) -> Dict[str, Any]:
    from app.services.newsletter_service import _open_smtp
    server, sender = _open_smtp()
    if not server:
        return {"emailed":False, "note":"SMTP is not configured."}
    with server:
        msg = EmailMessage()
        msg["Subject"], msg["From"], msg["To"] = subject, sender, to_email
        msg.set_content(body)
        server.send_message(msg)
    return {"emailed":True, "note":"Source email accepted by the mail server."}


@router.post("/source-requests/{req_id}/send-email")
def send_sources_by_email(req_id: int, payload: SendSourcesPayload, admin_user: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT * FROM admin_source_requests WHERE id = :id"), {"id": req_id}).mappings().first()
        if not row:
            raise HTTPException(status_code=404, detail="Source request not found")
        if not _has_source(payload.body):
            raise HTTPException(status_code=422, detail="Include at least one external research URL before sending.")
        to_email = (payload.recipient_email or row.get("requester_email") or "").strip()
        subject = (payload.subject or f"Sources for: {row.get('article_title') or 'Article'}").strip()
        mail_status = {"emailed": False, "note": "Response recorded."}
        if to_email:
            try:
                mail_status = _send_smtp_mail(to_email, subject, payload.body)
            except Exception as exc:
                mail_status = {"emailed": False, "note":"Delivery failed. Check SMTP configuration."}
        db.execute(
            text("""
                UPDATE admin_source_requests
                SET status = :delivery, sent_email_body = :body, handled_by = :admin, updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
            """),
            {"id": req_id, "body": payload.body, "admin": admin_user, "delivery":"sent" if mail_status["emailed"] else "pending"},
        )
        db.commit()
        return {"status": "sent" if mail_status["emailed"] else "pending", **mail_status}
    finally:
        db.close()


@router.post("/source-requests/{req_id}/reject")
def reject_source_request(req_id: int, payload: RejectRequestPayload, admin_user: str = Depends(require_admin)):
    _ensure_tables()
    if not payload.reason.strip():
        raise HTTPException(status_code=400, detail="Rejection reason is required")
    db = SessionLocal()
    try:
        res = db.execute(
            text("""
                UPDATE admin_source_requests
                SET status = 'rejected', rejection_reason = :reason, handled_by = :admin, updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
                RETURNING id, requester_email
            """),
            {"id": req_id, "reason": payload.reason.strip(), "admin": admin_user},
        ).first()
        if not res:
            raise HTTPException(status_code=404, detail="Source request not found")
        db.commit()
        emailed = False
        if res.requester_email:
            try:
                emailed = _send_smtp_mail(res.requester_email, "World Tourism source request",
                    "We could not fulfill your source request.\n\n" + payload.reason.strip())["emailed"]
            except Exception:
                emailed = False
        return {"status": "rejected", "emailed": emailed}
    finally:
        db.close()


@router.get("/public/site-config")
def get_public_site_config():
    _ensure_tables()
    defaults = _default_settings()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT settings_json FROM admin_platform_settings WHERE id = 1")).first()
        if row and row[0]:
            saved = json.loads(row[0])
            if isinstance(saved.get("general"), dict):
                defaults["general"].update(saved["general"])
            if isinstance(saved.get("ads"), dict):
                defaults["ads"].update(saved["ads"])
        gen = defaults["general"]
        ads = defaults["ads"]
        return {
            "social": {
                "youtube": (gen.get("socialYoutube") or "").strip(),
                "instagram": (gen.get("socialInstagram") or "").strip(),
                "facebook": (gen.get("socialFacebook") or "").strip(),
                "x": (gen.get("socialX") or "").strip(),
            },
            "share": {
                "whatsapp": (gen.get("shareWhatsapp") or "").strip(),
                "x": (gen.get("shareX") or "").strip(),
                "facebook": (gen.get("shareFacebook") or "").strip(),
                "instagram": (gen.get("shareInstagram") or "").strip(),
            },
            "ads": {
                "headerSlot": bool(ads.get("headerSlot")),
                "headerImageUrl": (ads.get("headerImageUrl") or "").strip(),
                "headerTargetUrl": (ads.get("headerTargetUrl") or "").strip(),
                "inArticleSlot": bool(ads.get("inArticleSlot")),
                "inArticleImageUrl": (ads.get("inArticleImageUrl") or "").strip(),
                "inArticleTargetUrl": (ads.get("inArticleTargetUrl") or "").strip(),
                "sidebarSlot": bool(ads.get("sidebarSlot")),
                "sidebarImageUrl": (ads.get("sidebarImageUrl") or "").strip(),
                "sidebarTargetUrl": (ads.get("sidebarTargetUrl") or "").strip(),
                "footerSlot": bool(ads.get("footerSlot")),
                "footerImageUrl": (ads.get("footerImageUrl") or "").strip(),
                "footerTargetUrl": (ads.get("footerTargetUrl") or "").strip(),
            },
        }
    finally:
        db.close()


_AD_IMAGES_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "static", "ad_images"))


@router.post("/settings/ad-image")
async def upload_ad_image(request: Request, _admin: str = Depends(require_admin)):
    content_type = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    ext_map = {"image/png": ".png", "image/jpeg": ".jpg", "image/jpg": ".jpg", "image/webp": ".webp", "image/gif": ".gif"}
    ext = ext_map.get(content_type)
    if not ext:
        raise HTTPException(status_code=400, detail="Only PNG, JPG, WEBP, or GIF images are allowed.")
    data = await request.body()
    if not data or len(data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be non-empty and under 5 MB.")
    os.makedirs(_AD_IMAGES_DIR, exist_ok=True)
    fname = f"ad_{uuid.uuid4().hex[:12]}{ext}"
    with open(os.path.join(_AD_IMAGES_DIR, fname), "wb") as f:
        f.write(data)
    return {"url": f"/api/v1/admin-ops/public/ad-image/{fname}"}


@router.get("/public/ad-image/{filename}")
def get_ad_image(filename: str):
    safe_name = os.path.basename(filename or "")
    if not safe_name or safe_name != filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    target = os.path.abspath(os.path.join(_AD_IMAGES_DIR, safe_name))
    if not target.startswith(_AD_IMAGES_DIR + os.sep) or not os.path.isfile(target):
        raise HTTPException(status_code=404, detail="Ad image not found.")
    return FileResponse(target)


@router.delete("/settings/ad-image")
def delete_ad_image(url: str = "", _admin: str = Depends(require_admin)):
    prefix = "/api/v1/admin-ops/public/ad-image/"
    if prefix in (url or ""):
        fname = os.path.basename(url.split(prefix, 1)[-1].split("?")[0])
        if fname:
            target = os.path.abspath(os.path.join(_AD_IMAGES_DIR, fname))
            if target.startswith(_AD_IMAGES_DIR + os.sep) and os.path.isfile(target):
                os.remove(target)
    return {"deleted": True}


def get_quality_threshold(db=None) -> float:
    default_val = float(getattr(get_settings(), "DEFAULT_QUALITY_THRESHOLD", 8.0) or 8.0)
    try:
        _ensure_tables()
        with SessionLocal() as s:
            row = s.execute(text("SELECT settings_json FROM admin_platform_settings WHERE id = 1")).first()
            if row and row[0]:
                saved = json.loads(row[0])
                val = (saved.get("publishing") or {}).get("qualityThreshold")
                if val is not None:
                    return max(1.0, min(10.0, float(val)))
    except Exception:
        pass
    return default_val


@router.get("/settings")
def get_admin_settings(_admin: str = Depends(require_admin)):
    _ensure_tables()
    defaults = _default_settings()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT settings_json, updated_at FROM admin_platform_settings WHERE id = 1")).first()
        if row and row[0]:
            saved = json.loads(row[0])
            for section, vals in saved.items():
                if isinstance(vals, dict) and isinstance(defaults.get(section), dict):
                    defaults[section].update(vals)
        return {
            "settings": defaults,
            "integrations_status": _integration_status(),
            "updated_at": row[1].isoformat() if row and row[1] else None,
        }
    finally:
        db.close()


@router.put("/settings")
def save_admin_settings(payload: Dict[str, Any], _admin: str = Depends(require_admin)):
    _ensure_tables()
    settings_data = payload.get("settings") if isinstance(payload.get("settings"), dict) else payload
    pub = settings_data.get("publishing", {})
    if "dailyTarget" in pub:
        pub["dailyTarget"] = max(200, int(pub["dailyTarget"] or 200))
    db = SessionLocal()
    try:
        db.execute(
            text("""
                INSERT INTO admin_platform_settings (id, settings_json, updated_at)
                VALUES (1, :sj, CURRENT_TIMESTAMP)
                ON CONFLICT (id) DO UPDATE SET settings_json = EXCLUDED.settings_json, updated_at = CURRENT_TIMESTAMP
            """),
            {"sj": json.dumps(settings_data)},
        )
        db.commit()

        if pub.get("dailyTarget") or pub.get("cadenceMinutes"):
            def _sync_auto(st: Dict[str, Any]) -> None:
                if pub.get("dailyTarget"):
                    st["daily_target"] = max(200, int(pub["dailyTarget"]))
                if pub.get("cadenceMinutes"):
                    st["interval_seconds"] = max(60, int(pub["cadenceMinutes"]) * 60)
            automation_manager._mutate_state(_sync_auto)

        return {"status": "saved", "settings": settings_data, "integrations_status": _integration_status()}
    finally:
        db.close()


@router.post("/settings/smtp-test")
def test_smtp_connection(payload: Dict[str, Any], _admin: str = Depends(require_admin)):
    host = (os.getenv("SMTP_HOST", "") or "").strip()
    if not host:
        return {"ok": False, "message": "SMTP_HOST is not configured in .env"}
    recipient = (payload.get("email") or os.getenv("SMTP_FROM_EMAIL", "") or os.getenv("SMTP_USERNAME", "")).strip()
    try:
        res = _send_smtp_mail(recipient, "World Tourism — SMTP Test", "SMTP connection test succeeded.")
        return {"ok": res["emailed"], "message": res["note"]}
    except Exception as exc:
        return {"ok": False, "message": f"SMTP test failed: {exc}"}


class InviteUserPayload(BaseModel):
    username: str = ""
    email: str
    name: str = ""
    role: str = "Editor"


class UpdateRolePayload(BaseModel):
    role: str


class VerifyTotpPayload(BaseModel):
    code: str


@router.get("/users")
def list_admin_users(_admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        _seed_initial_users(db)
        users = db.execute(text("""
            SELECT id, name, email, role, totp_enabled, totp_required, status, last_active_at, created_at
            FROM admin_team_users ORDER BY id ASC
        """)).mappings().all()
        history = db.execute(text("""
            SELECT id, user_email, role, ip_address, user_agent, method, success, created_at
            FROM admin_login_history ORDER BY id DESC LIMIT 50
        """)).mappings().all()
        from app.database.models import DeskLogin
        handles = {item.user_id:item.username for item in db.query(DeskLogin)}
        return {"users": [dict(u, username=handles.get(u.id)) for u in users], "login_history": [dict(h) for h in history]}
    finally:
        db.close()


@router.post("/users/invite")
def invite_admin_user(payload: InviteUserPayload, request: Request, admin_user: str = Depends(require_admin)):
    _ensure_tables()
    email = payload.email.strip().lower()
    if "@" not in email:
        raise HTTPException(status_code=400, detail="Valid email is required")
    role = payload.role if payload.role in ("Owner", "Editor", "Viewer") else "Editor"
    name = payload.name.strip() or email.split("@")[0]
    totp_required = role in ("Owner", "Editor")
    secret = base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")
    db = SessionLocal()
    try:
        if db.execute(text("SELECT id FROM admin_team_users WHERE email = :e"), {"e": email}).first():
            raise HTTPException(status_code=409, detail="User already exists")
        row = db.execute(
            text("""
                INSERT INTO admin_team_users (name, email, role, totp_enabled, totp_required, totp_secret, status)
                VALUES (:name, :email, :role, FALSE, :treq, :secret, 'invited')
                RETURNING id, name, email, role, totp_enabled, totp_required, status, last_active_at, created_at
            """),
            {"name": name, "email": email, "role": role, "treq": totp_required, "secret": secret},
        ).mappings().first()
        if payload.username.strip():
            from app.services.desk_login import bind
            bind(db, row["id"], payload.username)
        db.execute(
            text("""
                INSERT INTO admin_login_history (user_email, role, ip_address, user_agent, method, success)
                VALUES (:email, :role, :ip, :ua, 'invited', TRUE)
            """),
            {"email": email, "role": role, "ip": request.client.host if request.client else "", "ua": f"Invited by {admin_user}"},
        )
        db.commit()
        return {"user": dict(row)}
    finally:
        db.close()


class LoginBinding(BaseModel):
    username: str


@router.put("/users/{user_id}/login")
def assign_username(user_id: int, payload: LoginBinding, _admin: str = Depends(require_admin)):
    from app.database.models import DeskLogin
    from app.services.desk_login import bind
    _ensure_tables()
    with SessionLocal() as db:
        if not db.execute(text("SELECT id FROM admin_team_users WHERE id=:id"), {"id":user_id}).first():
            raise HTTPException(404, "Member unavailable.")
        db.query(DeskLogin).filter_by(user_id=user_id).delete()
        if payload.username.strip():
            bind(db, user_id, payload.username)
        db.commit()
    return {"saved": True}


@router.patch("/users/{user_id}/role")
def update_user_role(user_id: int, payload: UpdateRolePayload, _admin: str = Depends(require_admin)):
    _ensure_tables()
    role = payload.role if payload.role in ("Owner", "Editor", "Viewer") else "Editor"
    totp_required = role in ("Owner", "Editor")
    db = SessionLocal()
    try:
        row = db.execute(
            text("""
                UPDATE admin_team_users SET role = :role, totp_required = :treq
                WHERE id = :id
                RETURNING id, name, email, role, totp_enabled, totp_required, status, last_active_at
            """),
            {"id": user_id, "role": role, "treq": totp_required},
        ).mappings().first()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        db.commit()
        return {"user": dict(row)}
    finally:
        db.close()


@router.post("/users/{user_id}/totp/setup")
def setup_user_totp(user_id: int, _admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT id, email, totp_secret FROM admin_team_users WHERE id = :id"), {"id": user_id}).mappings().first()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        secret = row["totp_secret"] or base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")
        db.execute(text("UPDATE admin_team_users SET totp_secret = :s WHERE id = :id"), {"id": user_id, "s": secret})
        db.commit()
        uri = f"otpauth://totp/WorldTourism:{row['email']}?secret={secret}&issuer=WorldTourism"
        return {"secret": secret, "otpauth_url": uri, "current_code_hint": _generate_totp_code(secret)}
    finally:
        db.close()


@router.post("/users/{user_id}/totp/verify")
def verify_user_totp(user_id: int, payload: VerifyTotpPayload, _admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT id, email, role, totp_secret FROM admin_team_users WHERE id = :id"), {"id": user_id}).mappings().first()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        if not _verify_totp_code(row["totp_secret"], payload.code):
            raise HTTPException(status_code=400, detail="Invalid 6-digit TOTP code")
        db.execute(
            text("UPDATE admin_team_users SET totp_enabled = TRUE, status = 'active', last_active_at = CURRENT_TIMESTAMP WHERE id = :id"),
            {"id": user_id},
        )
        db.execute(
            text("""
                INSERT INTO admin_login_history (user_email, role, ip_address, user_agent, method, success)
                VALUES (:email, :role, '127.0.0.1', 'TOTP Verification', 'totp', TRUE)
            """),
            {"email": row["email"], "role": row["role"]},
        )
        db.commit()
        return {"totp_enabled": True}
    finally:
        db.close()


@router.delete("/users/{user_id}")
def delete_admin_user(user_id: int, _admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        from app.database.models import DeskLogin
        db.query(DeskLogin).filter_by(user_id=user_id).delete()
        db.execute(text("DELETE FROM admin_team_users WHERE id = :id"), {"id": user_id})
        db.commit()
        return {"deleted": True}
    finally:
        db.close()


class UpdateEmailBody(BaseModel):
    email: str


class UpdateUsernameBody(BaseModel):
    username: str


@router.patch("/users/{user_id:int}/email")
def update_user_email(user_id: int, body: UpdateEmailBody, _admin: str = Depends(require_admin)):
    _ensure_tables()
    email = (body.email or "").strip().lower()
    if not email or "@" not in email:
        raise HTTPException(400, "Enter a valid email address.")
    db = SessionLocal()
    try:
        if db.execute(text("SELECT id FROM admin_team_users WHERE lower(email)=:email AND id<>:id"),
                      {"email": email, "id": user_id}).first():
            raise HTTPException(409, "This email already belongs to another member.")
        res = db.execute(
            text("UPDATE admin_team_users SET email = :email WHERE id = :id"),
            {"email": email, "id": user_id},
        )
        if not res.rowcount:
            raise HTTPException(404, "User not found")
        db.commit()
        return {"updated": True, "email": email}
    finally:
        db.close()


@router.patch("/users/owner/email")
def update_owner_email(body: UpdateEmailBody, _admin: str = Depends(require_admin)):
    _ensure_tables()
    email = (body.email or "").strip().lower()
    if not email or "@" not in email:
        raise HTTPException(400, "Enter a valid email address.")
    db = SessionLocal()
    try:
        _seed_initial_users(db)
        owner_id = db.execute(text("SELECT id FROM admin_team_users WHERE role='Owner' ORDER BY id LIMIT 1")).scalar()
        if owner_id is None:
            raise HTTPException(404, "Owner record missing.")
        if db.execute(text("SELECT id FROM admin_team_users WHERE lower(email)=:email AND id<>:id"),
                      {"email": email, "id": owner_id}).first():
            raise HTTPException(409, "This email already belongs to another member.")
        db.execute(text("UPDATE admin_team_users SET email=:email WHERE id=:id AND role='Owner'"),
                   {"email": email, "id": owner_id})
        db.commit()
        return {"updated": True, "email": email}
    finally:
        db.close()


@router.patch("/users/{user_id}/username")
def update_user_username(user_id: int, body: UpdateUsernameBody, _admin: str = Depends(require_admin)):
    _ensure_tables()
    username = (body.username or "").strip().lower()
    if not username or len(username) < 2:
        raise HTTPException(400, "Username must be at least 2 characters.")
    db = SessionLocal()
    try:
        from app.database.models import DeskLogin
        row = db.query(DeskLogin).filter_by(user_id=user_id).first()
        if row:
            row.username = username
        else:
            db.add(DeskLogin(username=username, user_id=user_id, identity=f"team:{user_id}"))
        db.commit()
        return {"updated": True, "username": username}
    finally:
        db.close()


@router.get("/dedup-report")
def get_dedup_report(response: Response, day: Optional[date] = None, _admin: str = Depends(require_admin)):
    from app.services.dedup_report import daily_report
    response.headers["Cache-Control"] = "private, no-store"
    with SessionLocal() as db:
        return daily_report(db, day=day)


@router.get("/image-usage")
def image_usage(response: Response, _admin: str = Depends(require_admin)):
    from app.database.models import ImageAsset
    response.headers["Cache-Control"] = "private, no-store"
    with SessionLocal() as db:
        published = (
            db.query(Article.id, Article.title)
            .filter(Article.status == "published")
            .order_by(Article.id.desc())
            .all()
        )
        assets = (
            db.query(
                ImageAsset.article_id,
                ImageAsset.image_url,
                ImageAsset.license_name,
                ImageAsset.attribution,
                ImageAsset.alt_text,
                ImageAsset.is_featured,
            )
            .join(Article, Article.id == ImageAsset.article_id)
            .filter(Article.status == "published")
            .order_by(ImageAsset.is_featured.desc(), ImageAsset.id.desc())
            .all()
        )
        by_article = {}
        for asset in assets:
            by_article.setdefault(asset.article_id, asset)

        grouped: Dict[str, Dict[str, Any]] = {}
        missing_articles: List[Dict[str, Any]] = []
        for art_id, title in published:
            asset = by_article.get(art_id)
            if not asset or not asset.image_url:
                missing_articles.append({"id": art_id, "title": title, "url": None, "caption": None})
                continue
            entry = grouped.setdefault(
                asset.image_url,
                {
                    "url": asset.image_url,
                    "title": title,
                    "license": asset.license_name,
                    "credit": asset.attribution,
                    "ids": [],
                },
            )
            entry["ids"].append(art_id)

        items = list(grouped.values())
        reused = sum(1 for item in items if len(item["ids"]) > 1)
        duplicates = sum(len(item["ids"]) - 1 for item in items if len(item["ids"]) > 1)
        return {
            "total": len(published),
            "items": items,
            "reused": reused,
            "duplicates": duplicates,
            "missing": [m["id"] for m in missing_articles],
            "missing_articles": missing_articles,
            "mismatches": [],
            "hashed": 0,
        }


@router.post("/backfill-missing-images")
def backfill_missing_images(limit: int = 25, _admin: str = Depends(require_admin)):
    from app.database.models import ImageAsset
    from app.graph.nodes.image_search import discover_and_attach_images

    safe_limit = max(1, min(limit, 100))
    updated = skipped = 0
    with SessionLocal() as db:
        has_img = db.query(ImageAsset.article_id).distinct()
        rows = (
            db.query(Article.id)
            .filter(Article.status == "published", ~Article.id.in_(has_img))
            .order_by(Article.id.desc())
            .limit(safe_limit)
            .all()
        )
        for (art_id,) in rows:
            try:
                attached = discover_and_attach_images(db=db, article_id=art_id, target_count=1)
                if attached:
                    updated += 1
                else:
                    skipped += 1
            except Exception:
                skipped += 1
        return {"checked": len(rows), "updated": updated, "skipped": skipped}
