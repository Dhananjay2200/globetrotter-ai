"""
GlobeTrotter AI - Reader Engagement & Comment Moderation Router.
Handles:
  - Article Likes & Shares (public)
  - Reader Comments (public list/post)
  - Admin Comment Moderation (list all, hide/unhide, delete)
"""

from typing import List, Optional, Literal
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.api.routes.auth import require_admin
from app.database.session import get_db
from app.database.models import Article, ArticleComment
from app.services.cache_service import blog_cache

router = APIRouter(prefix="/engagement", tags=["Engagement & Comments"])


class LikeRequest(BaseModel):
    action: Literal["like", "unlike"] = "like"


class CommentCreateRequest(BaseModel):
    author_name: str = Field(..., min_length=1, max_length=120)
    content: str = Field(..., min_length=2, max_length=2000)


class CommentVisibilityRequest(BaseModel):
    is_hidden: bool


class CommentResponse(BaseModel):
    id: int
    article_id: int
    author_name: str
    content: str
    is_hidden: bool
    created_at: str


class AdminCommentResponse(CommentResponse):
    article_title: Optional[str] = None
    article_slug: Optional[str] = None


def _invalidate_article_cache(db: Session, slug: str) -> None:
    blog_cache.invalidate(prefix="feed:")
    if slug:
        blog_cache.invalidate(prefix=f"post:{slug}")
    blog_cache.bump_shared_epoch(db)


@router.post("/articles/{article_id}/like")
def toggle_article_like(
    article_id: int,
    payload: Optional[LikeRequest] = None,
    db: Session = Depends(get_db),
):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found.")

    action = payload.action if payload else "like"
    current = int(article.likes_count or 0)
    if action == "unlike":
        article.likes_count = max(0, current - 1)
    else:
        article.likes_count = current + 1

    db.commit()
    db.refresh(article)
    _invalidate_article_cache(db, article.slug)
    return {"article_id": article.id, "likes_count": article.likes_count}


@router.post("/articles/{article_id}/share")
def record_article_share(
    article_id: int,
    db: Session = Depends(get_db),
):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found.")

    article.shares_count = int(article.shares_count or 0) + 1
    db.commit()
    db.refresh(article)
    _invalidate_article_cache(db, article.slug)
    return {"article_id": article.id, "shares_count": article.shares_count}


@router.get("/articles/{article_id}/comments", response_model=List[CommentResponse])
def list_public_comments(
    article_id: int,
    db: Session = Depends(get_db),
):
    rows = (
        db.query(ArticleComment)
        .filter(ArticleComment.article_id == article_id, ArticleComment.is_hidden.is_(False))
        .order_by(ArticleComment.created_at.desc())
        .all()
    )
    return [
        CommentResponse(
            id=c.id,
            article_id=c.article_id,
            author_name=c.author_name,
            content=c.content,
            is_hidden=bool(c.is_hidden),
            created_at=c.created_at.isoformat(),
        )
        for c in rows
    ]


@router.post("/articles/{article_id}/comments", response_model=CommentResponse, status_code=status.HTTP_201_CREATED)
def create_public_comment(
    article_id: int,
    payload: CommentCreateRequest,
    db: Session = Depends(get_db),
):
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article not found.")

    author = payload.author_name.strip()
    body = payload.content.strip()
    if not author or not body:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Name and comment cannot be empty.")

    comment = ArticleComment(
        article_id=article_id,
        author_name=author,
        content=body,
        is_hidden=False,
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return CommentResponse(
        id=comment.id,
        article_id=comment.article_id,
        author_name=comment.author_name,
        content=comment.content,
        is_hidden=bool(comment.is_hidden),
        created_at=comment.created_at.isoformat(),
    )


@router.get("/admin/comments", response_model=List[AdminCommentResponse])
def list_all_comments_admin(
    article_id: Optional[int] = Query(None),
    hidden: Optional[bool] = Query(None),
    limit: int = Query(200, ge=1, le=500),
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
):
    query = db.query(ArticleComment).options(joinedload(ArticleComment.article))
    if article_id is not None:
        query = query.filter(ArticleComment.article_id == article_id)
    if hidden is not None:
        query = query.filter(ArticleComment.is_hidden.is_(hidden))

    rows = query.order_by(ArticleComment.created_at.desc()).limit(limit).all()
    return [
        AdminCommentResponse(
            id=c.id,
            article_id=c.article_id,
            author_name=c.author_name,
            content=c.content,
            is_hidden=bool(c.is_hidden),
            created_at=c.created_at.isoformat(),
            article_title=c.article.title if c.article else None,
            article_slug=c.article.slug if c.article else None,
        )
        for c in rows
    ]


@router.patch("/admin/comments/{comment_id}/visibility", response_model=CommentResponse)
def set_comment_visibility(
    comment_id: int,
    payload: CommentVisibilityRequest,
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
):
    comment = db.query(ArticleComment).filter(ArticleComment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found.")

    comment.is_hidden = bool(payload.is_hidden)
    db.commit()
    db.refresh(comment)
    return CommentResponse(
        id=comment.id,
        article_id=comment.article_id,
        author_name=comment.author_name,
        content=comment.content,
        is_hidden=bool(comment.is_hidden),
        created_at=comment.created_at.isoformat(),
    )


@router.delete("/admin/comments/{comment_id}")
def delete_comment_admin(
    comment_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(require_admin),
):
    comment = db.query(ArticleComment).filter(ArticleComment.id == comment_id).first()
    if not comment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found.")

    db.delete(comment)
    db.commit()
    return {"status": "deleted", "comment_id": comment_id}
