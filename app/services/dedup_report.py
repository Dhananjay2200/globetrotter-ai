"""Read-only daily deduplication audit for WorldTourism published guides."""
from collections import Counter
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import random
import re
from urllib.parse import urlsplit

from app.database.models import Article, ResearchSource, TravelDecision
from app.services.travel_desk import IST

MAX_CURRENT = 500
MAX_HISTORY = 1000


def digest(text: str) -> bytes:
    return sha256(text.encode()).digest()


def _source_digests(urls):
    result = set()
    for url in urls or ():
        if not isinstance(url, str):
            continue
        try:
            parsed = urlsplit(url)
            host = (parsed.hostname or "").removeprefix("amp.")
        except ValueError:
            continue
        if host:
            result.add(digest(host + parsed.path.rstrip("/").removesuffix("/amp")))
    return result


def features(row, source_urls=()):
    body_text = row.body_markdown or ""
    words = re.findall(r"\w+", re.sub(r"<[^>]+>", " ", body_text).casefold())
    shingles = {hash(tuple(words[i:i + 5])) for i in range(max(0, len(words) - 4))}
    title = " ".join(re.findall(r"\w+", (row.title or "").casefold()))
    grams = set()
    for word in title.split():
        padded = "  " + word + " "
        grams.update(padded[i:i + 3] for i in range(len(word) + 1))
    pub = row.published_at
    if pub and pub.tzinfo is not None:
        pub = pub.astimezone(timezone.utc).replace(tzinfo=None)
    return dict(
        id=row.id,
        title=row.title or "",
        date=pub,
        topic=row.topic_id,
        slug=row.slug or "",
        meta=" ".join((row.seo_description or "").casefold().split()),
        title_key=title,
        grams=grams,
        sources=_source_digests(source_urls),
        body=digest(" ".join(body_text.split())) if body_text.strip() else None,
        shingles=shingles,
    )


def similarity(a: set, b: set) -> float:
    common = len(a & b)
    return common / (len(a) + len(b) - common) if common else 0.0


def daily_report(db, day=None):
    day = day or datetime.now(IST).date()
    start_utc = datetime.combine(day, datetime.min.time(), IST).astimezone(timezone.utc)
    end_utc = start_utc + timedelta(days=1)

    try:
        TravelDecision.__table__.create(bind=db.get_bind(), checkfirst=True)
        drops = (
            db.query(TravelDecision)
            .filter(
                TravelDecision.created_at >= start_utc,
                TravelDecision.created_at < end_utc,
                TravelDecision.layer == 2,
            )
            .count()
        )
    except Exception:
        db.rollback()
        drops = 0

    query = (
        db.query(
            Article.id,
            Article.title,
            Article.body_markdown,
            Article.slug,
            Article.topic_id,
            Article.published_at,
            Article.seo_description,
        )
        .filter(Article.status == "published", Article.published_at.isnot(None), Article.published_at < end_utc)
        .order_by(Article.published_at.desc(), Article.id.desc())
    )
    current = query.filter(Article.published_at >= start_utc).limit(MAX_CURRENT + 1).all()
    history = query.filter(Article.published_at < start_utc).limit(MAX_HISTORY + 1).all() if current else []

    article_ids = [r.id for r in current[:MAX_CURRENT]] + [r.id for r in history[:MAX_HISTORY]]
    sources_by_article = {}
    if article_ids:
        for art_id, url in db.query(ResearchSource.article_id, ResearchSource.url).filter(
            ResearchSource.article_id.in_(article_ids)
        ).all():
            sources_by_article.setdefault(art_id, []).append(url)

    today = [features(row, sources_by_article.get(row.id, ())) for row in reversed(current[:MAX_CURRENT])]
    counts = Counter()
    closest = {}
    flagged = []
    comparisons = 0

    def compare(new, old):
        nonlocal comparisons
        comparisons += 1
        age = (new["date"] - old["date"]) if (new["date"] and old["date"]) else timedelta(days=0)
        matches = []
        if (new["sources"] & old["sources"]) or (new["body"] and new["body"] == old["body"]):
            matches.append("L1")
        if (new["topic"] and new["topic"] == old["topic"]) or (
            age <= timedelta(days=120) and new["title_key"] and new["title_key"] == old["title_key"]
        ):
            matches.append("L2")
        body = similarity(new["shingles"], old["shingles"])
        title = similarity(new["grams"], old["grams"])
        if body >= 0.30:
            matches.append("L3")
        if (
            (age <= timedelta(days=90) and title >= 0.60)
            or (new["slug"] and new["slug"] == old["slug"])
            or (new["meta"] and new["meta"] == old["meta"])
        ):
            matches.append("L4")
        counts.update(matches)
        score = max(body, title)
        if (matches and len(flagged) < 10) or score > closest.get(new["id"], (-1,))[0]:
            pair = dict(
                article=new["title"],
                previous=old["title"],
                ids=[new["id"], old["id"]],
                body=round(body, 4),
                title=round(title, 4),
                layers=matches,
            )
            if matches and len(flagged) < 10:
                flagged.append(pair)
            if score > closest.get(new["id"], (-1,))[0]:
                closest[new["id"]] = (score, pair)

    for i, new in enumerate(today):
        for old in today[:i]:
            compare(new, old)
    for row in history[:MAX_HISTORY]:
        old = features(row, sources_by_article.get(row.id, ()))
        for new in today:
            compare(new, old)

    samples = [pair for _, pair in closest.values()]
    return dict(
        day=str(day),
        published=len(today),
        history=min(len(history), MAX_HISTORY),
        truncated=len(current) > MAX_CURRENT or len(history) > MAX_HISTORY,
        comparisons=comparisons,
        matches=dict(counts),
        story_drops=drops,
        flagged=flagged,
        samples=random.sample(samples, min(10, len(samples))),
    )
