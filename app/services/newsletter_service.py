"""
Newsletter Subscriber & Latest Headlines Email Service (World Tourism).
Handles multi-subscriber persistence, immediate welcome + latest headlines email,
batched digest delivery for multiple users, and one-click unsubscribe.
"""

from __future__ import annotations

import logging
import secrets
import smtplib
import threading
from datetime import datetime, timezone
from email.message import EmailMessage
from html import escape
from typing import Any, Dict, List

from sqlalchemy import text

from app.config import get_settings
from app.database.models import Article
from app.database.session import SessionLocal, engine

logger = logging.getLogger(__name__)
_TABLE_READY = False


def ensure_newsletter_table() -> None:
    global _TABLE_READY
    if _TABLE_READY:
        return
    with engine.begin() as conn:
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS newsletter_subscribers (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                unsubscribe_token VARCHAR(64) NOT NULL,
                subscribed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                last_sent_at TIMESTAMP NULL
            )
        """))
    _TABLE_READY = True


def _get_latest_headlines(limit: int = 5) -> List[Dict[str, str]]:
    cfg = get_settings()
    base = cfg.SITE_URL.rstrip("/")
    db = SessionLocal()
    try:
        rows = (
            db.query(Article)
            .filter(Article.status == "published")
            .order_by(Article.published_at.desc())
            .limit(limit)
            .all()
        )
        return [
            {
                "title": r.title or "Latest Travel Story",
                "url": f"{base}/blog/{r.slug}",
                "category": getattr(r, "category", "") or "Travel",
            }
            for r in rows
            if r.slug
        ]
    finally:
        db.close()


def _build_email_message(
    to_email: str,
    subject: str,
    intro: str,
    headlines: List[Dict[str, str]],
    unsub_url: str,
    from_addr: str,
) -> EmailMessage:
    cfg = get_settings()
    base = cfg.SITE_URL.rstrip("/")
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = from_addr
    msg["To"] = to_email

    plain_lines = [intro, "", "Latest Headlines from World Tourism:", ""]
    for i, h in enumerate(headlines, 1):
        plain_lines.append(f"{i}. {h['title']} ({h['category']})\n   {h['url']}")
    plain_lines.extend(["", f"Visit World Tourism: {base}", f"Unsubscribe: {unsub_url}"])
    msg.set_content("\n".join(plain_lines))

    items_html = "".join(
        f'<li style="margin:0 0 12px;">'
        f'<span style="display:inline-block;font-size:11px;font-weight:700;color:#0E7C7B;text-transform:uppercase;">{escape(h["category"])}</span><br/>'
        f'<a href="{escape(h["url"])}" style="color:#13232F;font-weight:600;text-decoration:none;font-size:15px;">{escape(h["title"])}</a>'
        f'</li>'
        for h in headlines
    )
    html_body = f"""
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#ffffff;color:#13232F;border:1px solid #e5e7eb;border-radius:12px;">
      <h2 style="margin:0 0 8px;color:#0E7C7B;">World Tourism</h2>
      <p style="margin:0 0 18px;font-size:14px;color:#374151;line-height:1.6;">{escape(intro)}</p>
      <h3 style="margin:0 0 12px;font-size:15px;border-bottom:1px solid #e5e7eb;padding-bottom:8px;">Latest Headlines</h3>
      <ul style="padding-left:18px;margin:0 0 20px;">{items_html}</ul>
      <p style="font-size:12px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:12px;">
        <a href="{escape(base)}" style="color:#0E7C7B;">worldtourism.in</a> &middot;
        <a href="{escape(unsub_url)}" style="color:#6b7280;">Unsubscribe</a>
      </p>
    </div>
    """
    msg.add_alternative(html_body, subtype="html")
    return msg


def _open_smtp():
    cfg = get_settings()
    host = (cfg.SMTP_HOST or "").strip()
    if not host:
        return None, ""
    smtp_user = (cfg.SMTP_USERNAME or "").strip()
    smtp_pass = (cfg.SMTP_PASSWORD or "").strip()
    from_addr = (cfg.SMTP_FROM_EMAIL or smtp_user or "noreply@worldtourism.in").strip()
    server = smtplib.SMTP(host, cfg.SMTP_PORT, timeout=20)
    if cfg.SMTP_USE_TLS:
        server.starttls()
    if smtp_user and smtp_pass:
        server.login(smtp_user, smtp_pass)
    return server, from_addr


def subscribe_user(email: str) -> Dict[str, Any]:
    clean_email = (email or "").strip().lower()
    if not clean_email or "@" not in clean_email or "." not in clean_email.split("@")[-1]:
        raise ValueError("Please enter a valid email address.")

    ensure_newsletter_table()
    token = secrets.token_urlsafe(24)
    db = SessionLocal()
    try:
        row = db.execute(
            text("""
                INSERT INTO newsletter_subscribers (email, is_active, unsubscribe_token)
                VALUES (:email, TRUE, :tok)
                ON CONFLICT (email) DO UPDATE
                SET is_active = TRUE
                RETURNING id, email, unsubscribe_token
            """),
            {"email": clean_email, "tok": token},
        ).mappings().first()
        db.commit()
        unsub_token = row["unsubscribe_token"]
    finally:
        db.close()

    def _send_welcome():
        try:
            server, from_addr = _open_smtp()
            if not server:
                return
            try:
                cfg = get_settings()
                base = cfg.SITE_URL.rstrip("/")
                headlines = _get_latest_headlines(5)
                unsub_url = f"{base}/api/v1/auth/unsubscribe?token={unsub_token}"
                msg = _build_email_message(
                    to_email=clean_email,
                    subject="Thanks for subscribing to World Tourism — Latest Headlines",
                    intro="Thanks for subscribing to World Tourism! Here are today's latest travel headlines:",
                    headlines=headlines,
                    unsub_url=unsub_url,
                    from_addr=from_addr,
                )
                server.send_message(msg)
                db2 = SessionLocal()
                try:
                    db2.execute(
                        text("UPDATE newsletter_subscribers SET last_sent_at = :ts WHERE email = :email"),
                        {"ts": datetime.now(timezone.utc).replace(tzinfo=None), "email": clean_email},
                    )
                    db2.commit()
                finally:
                    db2.close()
            finally:
                try:
                    server.quit()
                except Exception:
                    pass
        except Exception as exc:
            logger.warning(f"[Newsletter] Welcome email failed for {clean_email}: {exc}")

    threading.Thread(target=_send_welcome, daemon=True).start()
    return {"ok": True, "email": clean_email, "message": "Thanks for subscribing! Latest headlines have been sent to your email."}


def send_digest_to_all(max_headlines: int = 8) -> Dict[str, Any]:
    ensure_newsletter_table()
    db = SessionLocal()
    try:
        subs = db.execute(
            text("SELECT email, unsubscribe_token FROM newsletter_subscribers WHERE is_active = TRUE ORDER BY id ASC")
        ).mappings().all()
    finally:
        db.close()

    if not subs:
        return {"sent": 0, "total_subscribers": 0}

    headlines = _get_latest_headlines(max_headlines)
    if not headlines:
        return {"sent": 0, "total_subscribers": len(subs)}

    def _batch_send():
        cfg = get_settings()
        base = cfg.SITE_URL.rstrip("/")
        sent_emails: List[str] = []
        server = None
        from_addr = ""
        try:
            for idx, sub in enumerate(subs):
                if server is None or idx % 50 == 0:
                    if server is not None:
                        try:
                            server.quit()
                        except Exception:
                            pass
                    server, from_addr = _open_smtp()
                    if not server:
                        return
                try:
                    unsub_url = f"{base}/api/v1/auth/unsubscribe?token={sub['unsubscribe_token']}"
                    msg = _build_email_message(
                        to_email=sub["email"],
                        subject=f"World Tourism Latest: {headlines[0]['title'][:70]}",
                        intro="Here are the latest travel headlines from World Tourism:",
                        headlines=headlines,
                        unsub_url=unsub_url,
                        from_addr=from_addr,
                    )
                    server.send_message(msg)
                    sent_emails.append(sub["email"])
                except Exception as exc:
                    logger.warning(f"[Newsletter] Digest send failed for {sub['email']}: {exc}")
        finally:
            if server is not None:
                try:
                    server.quit()
                except Exception:
                    pass
            if sent_emails:
                db2 = SessionLocal()
                try:
                    now = datetime.now(timezone.utc).replace(tzinfo=None)
                    for em in sent_emails:
                        db2.execute(
                            text("UPDATE newsletter_subscribers SET last_sent_at = :ts WHERE email = :email"),
                            {"ts": now, "email": em},
                        )
                    db2.commit()
                finally:
                    db2.close()

    threading.Thread(target=_batch_send, daemon=True).start()
    return {"queued": True, "total_subscribers": len(subs)}


def unsubscribe_by_token(token: str) -> bool:
    ensure_newsletter_table()
    db = SessionLocal()
    try:
        res = db.execute(
            text("UPDATE newsletter_subscribers SET is_active = FALSE WHERE unsubscribe_token = :tok"),
            {"tok": (token or "").strip()},
        )
        db.commit()
        return (res.rowcount or 0) > 0
    finally:
        db.close()
