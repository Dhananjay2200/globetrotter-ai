"""
GlobeTrotter AI - LangGraph Image Discovery Node.
Orchestrates media discovery from permitted repositories, verifies usage licenses,
formats attribution statements, and commits ImageAsset records to PostgreSQL.
"""

from typing import List
from sqlalchemy.orm import Session
from app.database.models import Article, Topic, ImageAsset
from app.services.image_service import discover_article_images, DiscoveredImage
from app.utils.logging import logger


def discover_and_attach_images(
    db: Session,
    article_id: int,
    target_count: int = 3,
) -> List[ImageAsset]:
    """
    Executes media discovery pipeline for an article:
    1. Loads article and destination details.
    2. Searches permitted image repositories (Wikimedia Commons, Unsplash, Pexels).
    3. Validates license permissions and builds legal attributions.
    4. Selects 1 featured image and supporting gallery images.
    5. Commits ImageAsset records to PostgreSQL.
    """
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise ValueError(f"Article with ID {article_id} does not exist.")

    topic = db.query(Topic).filter(Topic.id == article.topic_id).first()
    if not topic:
        raise ValueError(f"Topic associated with Article ID {article_id} not found.")

    logger.info(f"[*] Starting Image Discovery for Article ID {article.id}: '{topic.destination}' ({topic.country})")

    # Extract keywords and alt suggestions from article metadata
    keywords = [article.main_keyword] if article.main_keyword else [topic.category]
    alt_suggestions = [
        f"Featured panoramic view of {topic.destination} in {topic.country}",
        f"Historic architecture and landmark of {topic.destination}",
        f"Cultural atmosphere and landscape at {topic.destination}",
    ]

    from app.services.travel_media import image_key, illustrate
    seen = {image_key(url) for url, in db.query(ImageAsset.image_url).yield_per(500)}
    discovered_images: List[DiscoveredImage] = discover_article_images(
        destination=topic.destination,
        country=topic.country,
        keywords=keywords,
        alt_suggestions=alt_suggestions,
        target_count=target_count,
        excluded_keys=seen,
    )

    # Never attach unlicensed search results. Replacements retain the former gallery.
    candidates = [img for img in discovered_images if img.is_legal and img.image_url.startswith("https://")]
    fresh = []
    for img in candidates:
        key = image_key(img.image_url)
        if key and key not in seen:
            fresh.append(img)
            seen.add(key)
    if not fresh:
        generated = illustrate(db, article, topic)
        if generated:
            fresh.append(generated)
    if not fresh:
        return []
    db.query(Article).filter_by(id=article_id).with_for_update().one()
    db.query(ImageAsset).filter_by(article_id=article_id, is_featured=True).update({"is_featured":False})
    discovered_images = fresh[:target_count]

    saved_assets: List[ImageAsset] = []
    for img in discovered_images:
        asset = ImageAsset(
            article_id=article.id,
            image_url=img.image_url,
            local_path=None,
            provider=img.provider,
            creator=img.creator,
            license_name=img.license_name,
            attribution=img.attribution,
            alt_text=img.alt_text,
            is_featured=not saved_assets,
        )
        db.add(asset)
        saved_assets.append(asset)
    db.commit()
    from app.services.cache_service import blog_cache
    blog_cache.invalidate()
    blog_cache.bump_shared_epoch()

    logger.info(
        f"[+] Successfully saved {len(saved_assets)} image assets for Article ID {article.id}. "
        f"Featured Image ID: {saved_assets[0].id if saved_assets else 'None'}"
    )

    return saved_assets


def backfill_missing_images(limit: int = 10) -> int:
    """
    Finds recent articles with 0 image assets and attaches verified photos,
    then invalidates feed/post RAM caches so missing hero photos appear automatically.
    """
    from app.database.session import SessionLocal
    from app.services.cache_service import blog_cache

    db = SessionLocal()
    updated = 0
    try:
        articles_without_images = (
            db.query(Article)
            .outerjoin(ImageAsset, ImageAsset.article_id == Article.id)
            .filter(ImageAsset.id.is_(None))
            .order_by(Article.id.desc())
            .limit(limit)
            .all()
        )
        for art in articles_without_images:
            try:
                assets = discover_and_attach_images(db=db, article_id=art.id, target_count=3)
                if assets:
                    updated += 1
                    if art.slug:
                        blog_cache.invalidate_prefix(f"post:{art.slug}")
            except Exception as exc:
                db.rollback()
                logger.warning(f"[Images] Backfill skipped Article ID {art.id}: {exc}")
        if updated > 0:
            blog_cache.invalidate_prefix("feed:")
            blog_cache.bump_shared_epoch(db)
            logger.info(f"[+] Image backfill populated photos for {updated} article(s).")
        return updated
    finally:
        db.close()
