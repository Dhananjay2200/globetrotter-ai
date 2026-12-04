"""
GlobeTrotter AI - Traffic, AI Referrer & Bot Analytics Router.
Tracks where and when worldtourism.in is accessed (ChatGPT, Perplexity, Gemini,
Claude, Google, Bing, Social, Direct, AI crawlers) for Admin Panel visibility.
"""

from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any
from urllib.parse import urlparse
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.routes.auth import require_admin
from app.database.session import get_db
from app.database.models import TrafficEvent

router = APIRouter(prefix="/analytics", tags=["Traffic & AI Source Analytics"])
IST = timezone(timedelta(hours=5, minutes=30))


def _to_ist_iso(dt: datetime) -> str:
    if dt is None:
        return ""
    aware = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt
    return aware.astimezone(IST).isoformat()


def classify_traffic_source(referrer: str = "", user_agent: str = "") -> tuple[str, str]:
    """
    Classifies incoming visit into (source_name, source_type).
    Detects AI chat referrers (ChatGPT, Perplexity, Gemini, Claude, Copilot),
    AI crawlers (GPTBot, OAI-SearchBot, PerplexityBot, ClaudeBot, Google-Extended),
    Search engines (Google, Bing, DuckDuckGo, Yahoo), Social, and Direct.
    """
    ref = (referrer or "").strip().lower()
    ua = (user_agent or "").strip().lower()

    # 1. AI Crawlers / Answer-Engine Bots
    if "oai-searchbot" in ua or "chatgpt-user" in ua or "gptbot" in ua:
        return "ChatGPT (AI Crawler)", "ai_crawler"
    if "perplexitybot" in ua:
        return "Perplexity (AI Crawler)", "ai_crawler"
    if "claudebot" in ua or "anthropic-ai" in ua:
        return "Claude (AI Crawler)", "ai_crawler"
    if "google-extended" in ua:
        return "Gemini / Google-Extended", "ai_crawler"
    if "googlebot" in ua:
        return "Googlebot", "search_crawler"
    if "bingbot" in ua:
        return "Bingbot", "search_crawler"

    # 2. Referrer-based AI & Search & Social detection
    if ref:
        host = urlparse(ref).netloc.replace("www.", "")
        if "chatgpt.com" in host or "chat.openai.com" in host:
            return "ChatGPT", "ai_search"
        if "perplexity.ai" in host:
            return "Perplexity", "ai_search"
        if "gemini.google.com" in host or "bard.google.com" in host:
            return "Gemini", "ai_search"
        if "claude.ai" in host:
            return "Claude", "ai_search"
        if "copilot.microsoft.com" in host:
            return "Copilot", "ai_search"
        if "you.com" in host or "phind.com" in host:
            return host.split(".")[0].capitalize(), "ai_search"
        if "google." in host:
            return "Google", "search_engine"
        if "bing.com" in host:
            return "Bing", "search_engine"
        if "duckduckgo.com" in host:
            return "DuckDuckGo", "search_engine"
        if "search.yahoo.com" in host:
            return "Yahoo", "search_engine"
        if any(s in host for s in ("t.co", "twitter.com", "x.com", "facebook.com", "l.facebook.com", "instagram.com", "linkedin.com", "reddit.com", "pinterest.com", "whatsapp.com")):
            return "Social Media", "social"
        if "worldtourism.in" in host or "localhost" in host or "127.0.0.1" in host:
            return "Internal / Direct", "direct"
        if host:
            return host, "referral"

    return "Direct", "direct"


def detect_device_name(user_agent: str = "") -> str:
    ua = (user_agent or "").strip()
    low = ua.lower()
    if not low:
        return "Unknown Device"
    if any(b in low for b in ("gptbot", "oai-searchbot", "chatgpt-user", "perplexitybot", "claudebot", "anthropic-ai", "google-extended")):
        return "AI Crawler"
    if any(b in low for b in ("googlebot", "bingbot", "bot/", "crawler", "spider")):
        return "Search Bot"

    if "iphone" in low:
        os_name = "iPhone"
    elif "ipad" in low:
        os_name = "iPad"
    elif "android" in low:
        os_name = "Android"
    elif "windows" in low:
        os_name = "Windows"
    elif "macintosh" in low or "mac os" in low:
        os_name = "macOS"
    elif "linux" in low:
        os_name = "Linux"
    else:
        os_name = "Desktop"

    if "edg/" in low:
        browser = "Edge"
    elif "opr/" in low or "opera" in low:
        browser = "Opera"
    elif "chrome/" in low or "crios/" in low:
        browser = "Chrome"
    elif "firefox/" in low or "fxios/" in low:
        browser = "Firefox"
    elif "safari/" in low:
        browser = "Safari"
    else:
        browser = "Browser"

    return f"{os_name} · {browser}"


def detect_location(request: Request, timezone_name: str = "") -> str:
    country = (
        request.headers.get("cf-ipcountry")
        or request.headers.get("x-vercel-ip-country")
        or request.headers.get("x-country-code")
        or request.headers.get("x-geo-country")
        or ""
    ).strip()
    city = (
        request.headers.get("x-vercel-ip-city")
        or request.headers.get("x-geo-city")
        or ""
    ).strip()
    if country and country.upper() != "XX":
        return f"{city}, {country}" if city else country

    tz = (timezone_name or "").strip()
    if tz:
        return tz.replace("_", " ")

    forwarded = request.headers.get("x-forwarded-for") or request.headers.get("x-real-ip") or ""
    ip = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else "")
    if ip in ("127.0.0.1", "::1", "localhost"):
        return "Localhost"
    return ip or "Unknown"


def record_traffic_event(
    db: Session,
    path: str,
    referrer: str = "",
    user_agent: str = "",
    article_slug: Optional[str] = None,
    device_name: Optional[str] = None,
    location: Optional[str] = None,
) -> TrafficEvent:
    source_name, source_type = classify_traffic_source(referrer=referrer, user_agent=user_agent)
    resolved_device = (device_name or detect_device_name(user_agent))[:120]
    resolved_location = (location or "Unknown")[:200]
    ev = TrafficEvent(
        source_name=source_name[:100],
        source_type=source_type[:50],
        referrer=(referrer or "")[:1000] or None,
        user_agent=(user_agent or "")[:500] or None,
        path=(path or "/")[:500],
        article_slug=(article_slug or "")[:500] or None,
        device_name=resolved_device,
        location=resolved_location,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return ev


class TrackVisitRequest(BaseModel):
    path: str = Field(default="/", max_length=500)
    referrer: Optional[str] = Field(default="", max_length=1000)
    article_slug: Optional[str] = Field(default=None, max_length=500)
    timezone: Optional[str] = Field(default="", max_length=120)


@router.post("/track")
def track_visit(
    payload: TrackVisitRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    ua = request.headers.get("user-agent", "")
    ref = payload.referrer or request.headers.get("referer", "")
    ev = record_traffic_event(
        db=db,
        path=payload.path,
        referrer=ref,
        user_agent=ua,
        article_slug=payload.article_slug,
        device_name=detect_device_name(ua),
        location=detect_location(request, payload.timezone or ""),
    )
    return {"recorded": True, "source_name": ev.source_name, "source_type": ev.source_type}


@router.get("/traffic")
def get_traffic_analytics(
    days: int = Query(30, ge=1, le=365),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
) -> Dict[str, Any]:
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)

    total_visits = db.query(func.count(TrafficEvent.id)).filter(TrafficEvent.created_at >= cutoff).scalar() or 0

    source_rows = (
        db.query(TrafficEvent.source_name, TrafficEvent.source_type, func.count(TrafficEvent.id))
        .filter(TrafficEvent.created_at >= cutoff)
        .group_by(TrafficEvent.source_name, TrafficEvent.source_type)
        .order_by(func.count(TrafficEvent.id).desc())
        .all()
    )

    recent_rows = (
        db.query(TrafficEvent)
        .filter(TrafficEvent.created_at >= cutoff)
        .order_by(TrafficEvent.created_at.desc())
        .limit(limit)
        .all()
    )

    ai_visits = sum(cnt for _, stype, cnt in source_rows if stype in ("ai_search", "ai_crawler"))
    search_visits = sum(cnt for _, stype, cnt in source_rows if stype in ("search_engine", "search_crawler"))

    return {
        "days": days,
        "total_visits": total_visits,
        "ai_visits": ai_visits,
        "search_visits": search_visits,
        "sources": [
            {"source_name": name, "source_type": stype, "count": cnt}
            for name, stype, cnt in source_rows
        ],
        "recent_events": [
            {
                "id": ev.id,
                "source_name": ev.source_name,
                "source_type": ev.source_type,
                "path": ev.path,
                "article_slug": ev.article_slug,
                "referrer": ev.referrer,
                "device_name": ev.device_name or detect_device_name(ev.user_agent or ""),
                "location": ev.location or "Unknown",
                "created_at": _to_ist_iso(ev.created_at),
            }
            for ev in recent_rows
        ],
    }
