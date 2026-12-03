"""
GlobeTrotter AI - Publishing API Router.
Exposes endpoints to publish approved articles, run batch publishing,
query publishing job history, and serve the public blog feed for the React website.
"""

from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Response, Request
from fastapi.responses import Response as FastAPIResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field

from app.api.routes.auth import require_admin
from app.database.session import get_db
from app.database.models import PublishingJob, Article, Topic
from app.services.cache_service import blog_cache
from app.services.publisher_service import (
    publish_article,
    unpublish_article,
    publish_all_pending,
    get_public_feed,
    get_single_published_post_data,
    format_blog_payload,
)

router = APIRouter(prefix="/publish", tags=["Publishing"])


class PublishResponse(BaseModel):
    """Response payload for a successful publishing action."""
    job_id: int
    article_id: int
    status: str
    idempotency_key: str
    website_url: str
    published_at: str
    post: Dict[str, Any]


class BatchPublishResponse(BaseModel):
    """Response payload for batch publishing."""
    total_pending: int
    published_count: int
    published_ids: List[int]
    failed_count: int
    failed_details: List[Dict[str, Any]]


class BatchPublishSelectedRequest(BaseModel):
    """Payload to batch publish user-selected articles."""
    article_ids: List[int]
    force: bool = True


class PublishingJobItem(BaseModel):
    """Summary of a publishing job record."""
    id: int
    article_id: int
    status: str
    attempts: int
    idempotency_key: str
    last_error: Optional[str]
    created_at: str
    updated_at: str


@router.post("/{article_id}", response_model=PublishResponse)
def publish_single_article(
    article_id: int,
    force: bool = Query(True, description="Allow manual admin override for articles below threshold or in review"),
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
):
    """
    Publishes an individual article that has passed the quality gate,
    or allows manual admin override for articles under review/below threshold.
    Guarantees idempotency: re-publishing returns the existing publication record.
    """
    try:
        job, payload = publish_article(db=db, article_id=article_id, force=force)
        return PublishResponse(
            job_id=job.id,
            article_id=job.article_id,
            status=job.status,
            idempotency_key=job.idempotency_key,
            website_url=payload["website_url"],
            published_at=payload["published_at"],
            post=payload,
        )
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Publishing failed: {str(exc)}")


@router.post("/unpublish/{article_id}")
def unpublish_single_article(
    article_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
):
    """
    Unpublishes an article, sets its status back to 'draft',
    and immediately purges the feed and article cache.
    """
    try:
        art = unpublish_article(db=db, article_id=article_id)
        return {
            "status": "success",
            "message": f"Article ID {article_id} ('{art.title}') successfully unpublished.",
            "article_id": art.id,
            "article_status": art.status,
        }
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Unpublishing failed: {str(exc)}")


@router.post("/batch/run", response_model=BatchPublishResponse)
def publish_pending_articles(
    limit: int = Query(50, ge=1, le=200, description="Maximum pending articles to publish"),
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
):
    """
    Scans for all articles in 'quality_passed' status and publishes them in batch.
    """
    result = publish_all_pending(db=db, limit=limit)
    return BatchPublishResponse(**result)


@router.post("/batch/selected")
def publish_selected_articles(
    payload: BatchPublishSelectedRequest,
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
):
    """
    Publishes specific articles selected with checkboxes by the administrator.
    Supports force override so drafts/needs_review articles can be batch published.
    """
    published_ids = []
    failed_details = []
    for art_id in payload.article_ids:
        try:
            job, _ = publish_article(db=db, article_id=art_id, force=payload.force)
            published_ids.append(art_id)
        except Exception as exc:
            failed_details.append({"article_id": art_id, "error": str(exc)})

    return {
        "total_selected": len(payload.article_ids),
        "published_count": len(published_ids),
        "published_ids": published_ids,
        "failed_count": len(failed_details),
        "failed_details": failed_details,
    }


@router.get("/jobs", response_model=List[PublishingJobItem])
def list_publishing_jobs(
    status: Optional[str] = Query(None, description="Filter by status (pending, in_progress, published, failed)"),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """
    Retrieves the history of publishing jobs and delivery attempts.
    """
    query = db.query(PublishingJob)
    if status:
        query = query.filter(PublishingJob.status == status)

    jobs = query.order_by(PublishingJob.created_at.desc()).offset(offset).limit(limit).all()
    return [
        PublishingJobItem(
            id=j.id,
            article_id=j.article_id,
            status=j.status,
            attempts=j.attempts,
            idempotency_key=j.idempotency_key,
            last_error=j.last_error,
            created_at=j.created_at.isoformat(),
            updated_at=j.updated_at.isoformat(),
        )
        for j in jobs
    ]


@router.get("/feed")
def get_published_feed(
    request: Request,
    category: Optional[str] = Query(None, description="Filter by category"),
    country: Optional[str] = Query(None, description="Filter by country"),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """
    Public blog feed consumed by the React website frontend.
    Returns pre-compressed GZip/JSON bytes directly from RAM with HTTP 304 ETag short-circuiting.
    """
    blog_cache.sync_shared_epoch()
    cache_key = f"feed:resp:{category or 'all'}:{country or 'all'}:{limit}:{offset}"
    accept_encoding = request.headers.get("accept-encoding", "")
    if_none_match = (request.headers.get("if-none-match") or "").strip()

    raw_bytes, etag, is_gz = blog_cache.get_or_load_response(
        cache_key,
        lambda: get_public_feed(db=db, category=category, country=country, limit=limit, offset=offset)[0],
        accept_encoding=accept_encoding,
    )

    headers = {
        "Cache-Control": "public, max-age=0, s-maxage=15, must-revalidate",
        "Vary": "Accept-Encoding",
        "ETag": etag or "",
        "X-Cache-Engine": "GlobeTrotter-HighConcurrency-MemoryCache",
    }
    if etag and if_none_match == etag:
        return FastAPIResponse(status_code=304, headers=headers)
    if is_gz:
        headers["Content-Encoding"] = "gzip"
    return FastAPIResponse(content=raw_bytes or b"{}", media_type="application/json", headers=headers)


@router.get("/post/{slug}")
def get_single_published_post(
    slug: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Public single blog post reader endpoint consumed by React blog post viewer.
    Ultra-low latency microsecond pre-compressed response directly from RAM.
    """
    blog_cache.sync_shared_epoch()
    cache_key = f"post:{slug}:resp"
    accept_encoding = request.headers.get("accept-encoding", "")
    if_none_match = (request.headers.get("if-none-match") or "").strip()

    def _load_post():
        post_data, _ = get_single_published_post_data(db=db, slug=slug)
        return post_data

    raw_bytes, etag, is_gz = blog_cache.get_or_load_response(
        cache_key,
        _load_post,
        accept_encoding=accept_encoding,
    )
    if raw_bytes is None:
        raise HTTPException(status_code=404, detail=f"Published post '{slug}' not found.")

    headers = {
        "Cache-Control": "public, max-age=0, s-maxage=15, must-revalidate",
        "Vary": "Accept-Encoding",
        "ETag": etag or "",
        "X-Cache-Engine": "GlobeTrotter-HighConcurrency-MemoryCache",
    }
    if etag and if_none_match == etag:
        return FastAPIResponse(status_code=304, headers=headers)
    if is_gz:
        headers["Content-Encoding"] = "gzip"
    return FastAPIResponse(content=raw_bytes, media_type="application/json", headers=headers)


@router.get("/cache/stats")
def get_cache_telemetry():
    """
    Returns live in-memory cache metrics: hit ratio, requests count, and latency stats.
    """
    return blog_cache.get_stats()


@router.post("/cache/flush")
def flush_cache(_: str = Depends(require_admin)):
    """
    Manually invalidates the high-concurrency memory cache across all workers.
    """
    blog_cache.invalidate()
    blog_cache.bump_shared_epoch()
    return {"message": "Memory cache successfully flushed.", "stats": blog_cache.get_stats()}
