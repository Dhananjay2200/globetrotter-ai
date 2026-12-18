"""Shared reporting and publication rotation. All daily boundaries are IST."""
from datetime import datetime, timedelta, timezone
import json
import shutil
import re
from pathlib import Path

import psutil
from sqlalchemy import func
from app.config import get_settings
from app.database.models import Article, Topic, SystemSetting, ResearchSource, ImageAsset, TravelDecision

IST = timezone(timedelta(hours=5, minutes=30))
KEY = "tourism_categories_v1"


HERO_KEY = "tourism_hero_v1"


def pinned_id(db):
    setting = db.get(SystemSetting, HERO_KEY)
    if setting:
        pin = json.loads(setting.value)
        if pin["until"] > datetime.now(timezone.utc).timestamp():
            return pin["id"]
    return None


def pin_hero(db, article_id):
    from app.services.cache_service import blog_cache
    until = datetime.now(timezone.utc) + timedelta(hours=6)
    db.merge(SystemSetting(key=HERO_KEY, value=json.dumps({"id":article_id, "until":until.timestamp()})))
    db.commit()
    blog_cache.invalidate()
    blog_cache.bump_shared_epoch()
    return {"id":article_id, "until":until.isoformat()}


def unpin_hero(db):
    from app.services.cache_service import blog_cache
    setting = db.get(SystemSetting, HERO_KEY)
    if setting:
        db.delete(setting)
        db.commit()
    blog_cache.invalidate()
    blog_cache.bump_shared_epoch()
    return {"id": None}


def categories(db):
    from app.services.discovery_service import TOURISM_CATEGORIES
    row = db.get(SystemSetting, KEY)
    if row:
        items = json.loads(row.value)
        if not db.get(SystemSetting, "tourism_categories_pdf_v1"):
            existing = {c["name"].casefold() for c in items}
            added = False
            for name in TOURISM_CATEGORIES:
                if name.casefold() not in existing:
                    items.append(dict(id=f"travel-{len(items)}", name=name, subtopics=[], showInMenu=True,
                                      isDefault=False, seoIntro="", order=len(items)))
                    existing.add(name.casefold())
                    added = True
            if added:
                db.merge(SystemSetting(key=KEY, value=json.dumps(items)))
            db.merge(SystemSetting(key="tourism_categories_pdf_v1", value="1"))
            db.commit()
        return items
    return [dict(id=f"travel-{i}", name=name, subtopics=[], showInMenu=True,
                 isDefault=i == 0, seoIntro="", order=i) for i, name in enumerate(TOURISM_CATEGORIES)]


def tracker(db):
    now = datetime.now(IST)
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    state = db.get(SystemSetting, "automation_state")
    target = int((json.loads(state.value) if state else {}).get("daily_target") or get_settings().DAILY_ARTICLE_LIMIT)
    base = db.query(Topic.category, func.count(Article.id)).join(
        Article, Article.topic_id == Topic.id).filter(Article.status == "published")
    totals = dict(base.group_by(Topic.category).all())
    today = dict(base.filter(Article.published_at >= start.astimezone(timezone.utc),
                             Article.published_at <= now.astimezone(timezone.utc)).group_by(Topic.category).all())
    rows = categories(db)
    quota, remainder = divmod(target, len(rows))
    for i, row in enumerate(rows):
        name = row["name"]
        children = row.get("subtopics", [])
        row.update(today=today.get(name, 0), total=totals.get(name, 0), target=quota + int(i < remainder),
                   nextSubtopic=children[totals.get(name, 0) % len(children)] if children else None)
    # Failed destinations must not monopolize the queue.
    last = dict(db.query(Topic.category, func.max(Topic.id)).group_by(Topic.category).all())
    next_row = min(rows, key=lambda r: (r["today"] >= r["target"], r["today"], last.get(r["name"], 0)))
    return dict(rows=rows, next=next_row, publishedToday=sum(today.values()), target=target)


def server_usage():
    memory = psutil.virtual_memory()
    disk = shutil.disk_usage(Path.cwd())
    return {
        "cpu": {"percent": psutil.cpu_percent(interval=0.1), "cores": psutil.cpu_count()},
        "ram": {"percent": memory.percent, "used": memory.total - memory.available, "total": memory.total},
        "disk": {"percent": round(100 * disk.used / disk.total, 1), "used": disk.used, "total": disk.total},
        "sampledAt": datetime.now(timezone.utc).isoformat(),
    }


def metrics(db):
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(hours=24)
    buckets = {(now - timedelta(hours=i)).astimezone(IST).strftime("%H"): 0 for i in reversed(range(24))}
    for stamp, in db.query(Article.published_at).filter(Article.status == "published",
            Article.published_at >= now.astimezone(IST).replace(minute=0, second=0, microsecond=0).astimezone(timezone.utc)-timedelta(hours=23),
            Article.published_at <= now):
        key = (stamp if stamp.tzinfo else stamp.replace(tzinfo=timezone.utc)).astimezone(IST).strftime("%H")
        buckets[key] += 1
    states = db.query(Article.status, func.count(Article.id)).filter(
        Article.created_at >= cutoff).group_by(Article.status).all()
    blocked = dict(db.query(TravelDecision.layer, func.count(TravelDecision.id)).filter(
        TravelDecision.created_at >= cutoff).group_by(TravelDecision.layer).all())
    memory = psutil.virtual_memory()
    disk = shutil.disk_usage(Path.cwd())
    def repeats(field):
        return db.query(field).filter(field.isnot(None), field != "").group_by(field).having(func.count() > 1).count()
    totals = dict(db.query(Article.status, func.count(Article.id)).group_by(Article.status))
    total_likes = int(db.query(func.coalesce(func.sum(Article.likes_count), 0)).scalar() or 0)
    total_shares = int(db.query(func.coalesce(func.sum(Article.shares_count), 0)).scalar() or 0)
    rotation = tracker(db)
    return dict(publishedToday=rotation["publishedToday"], dailyTarget=rotation["target"],
        totalArticles=sum(totals.values()), readyBuffer=totals.get("quality_passed", 0),
        statusCounts={k: int(v) for k, v in totals.items()},
        totalLikes=total_likes, totalShares=total_shares,
        blocked={label:blocked.get(i, 0) for i,label in enumerate(
        ["L1 Destination key","L2 Topic overlap","L3 Guide overlap","L4 Title or slug"],1)},
        hourlyPublish=[dict(hour=k+":00", published=v) for k,v in buckets.items()],
        passFailReasons=[dict(reason=k, count=v, type="pass" if k in ("published","quality_passed") else "review") for k,v in states],
        serverHealth=dict(cpuPct=psutil.cpu_percent(interval=0.1), ramUsedGb=round((memory.total-memory.available)/2**30,2),
            ramTotalGb=round(memory.total/2**30,2), diskPct=round(100*disk.used/disk.total,1)),
        alerts=[dict(id=k,title=f"{v} articles: {k}") for k,v in states if k in ("failed","needs_review")],
        repeated={label:repeats(field) for label,field in [("Source URLs",ResearchSource.url),("Titles",Article.title),
            ("Slugs",Article.slug),("Image URLs",ImageAsset.image_url)]},
        recent=[dict(id=a.id,title=a.title,status=a.status,score=a.quality_score)
                for a in db.query(Article).order_by(Article.id.desc()).limit(12)])


def shingles(content):
    words = re.findall(r"\w+", (content or "").casefold())
    return set(zip(*(words[i:] for i in range(5))))


def duplicate_layer(db, article):
    other = db.query(Article).filter(Article.id != article.id, Article.status == "published")
    if other.filter((func.lower(func.trim(Article.title)) == article.title.strip().lower()) |
                    (Article.slug == article.slug)).first():
        return 4
    current = shingles(article.body_markdown)
    if len(current) >= 40:
        recent = other.with_entities(Article.body_markdown).order_by(Article.published_at.desc()).limit(500)
        for body, in recent.yield_per(10):
            previous = shingles(body)
            if len(previous & current) > 0.30 * len(previous | current):
                return 3
    return None
