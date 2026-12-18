"""Authenticated tourism operations and published reader translations."""
import json
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.routes.auth import require_admin
from app.database.models import SystemSetting
from app.database.session import get_db
from app.services import travel_desk as desk
from app.services.translation import LANGUAGES, translate_article, cached_cards

router = APIRouter(prefix="/travel", tags=["Travel desk"])
admin = APIRouter(prefix="/admin", dependencies=[Depends(require_admin)])


class Category(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    id: str = Field(min_length=1, max_length=140)
    seoIntro: str = Field(default="", max_length=2000)
    showInMenu: bool = True
    isDefault: bool = False
    subtopics: list[str] = Field(default_factory=list, max_length=50)
    parent: str = ""
    slug: str = ""


@admin.get("/categories")
def categories(db: Session = Depends(get_db)):
    return desk.tracker(db)


@admin.put("/categories")
def save_categories(items: list[Category], db: Session = Depends(get_db)):
    if not 1 <= len(items) <= 100 or len({c.id for c in items}) != len(items):
        raise HTTPException(422, "Choose 1 to 100 distinct categories.")
    names, rows = set(), []
    for index, item in enumerate(items):
        name = item.name.strip()
        children = [t.strip() for t in item.subtopics]
        if (not name or name.casefold() in names or any(not t or len(t)>100 for t in children)
                or len(set(t.casefold() for t in children)) != len(children)):
            raise HTTPException(422, "Use unique nonempty category and subcategory names.")
        names.add(name.casefold())
        rows.append(item.model_dump() | dict(name=name, order=index, subtopics=children))
    # Explicit editor choices supersede any one-time default category import.
    db.merge(SystemSetting(key=desk.KEY, value=json.dumps(rows)))
    db.merge(SystemSetting(key="tourism_categories_pdf_v1", value="1"))
    db.commit()
    return desk.tracker(db)


@admin.get("/hero")
def get_hero(db: Session = Depends(get_db)):
    return {"id": desk.pinned_id(db)}


@admin.post("/hero/{article_id}")
def pin_hero(article_id: int, db: Session = Depends(get_db)):
    from app.database.models import Article
    if not db.query(Article.id).filter_by(id=article_id, status="published").first():
        raise HTTPException(404, "Only published guides can be featured.")
    return desk.pin_hero(db, article_id)


@admin.delete("/hero")
def unpin_hero(db: Session = Depends(get_db)):
    return desk.unpin_hero(db)


@admin.get("/server-usage")
def server_usage():
    return desk.server_usage()


@admin.get("/metrics")
def metrics(db: Session = Depends(get_db)):
    return desk.metrics(db)


@admin.post("/providers")
async def providers():
    from app.services.provider_health import check_providers
    return await check_providers()


@admin.get("/ga4")
def analytics(days: int = Query(30, ge=1, le=365), start: str = "", end: str = "", detailed: bool = True):
    from app.services.ga4 import report
    return report(days, start, end, detailed=detailed)


@admin.get("/media")
def media(search: str = Query("", max_length=150), offset: int = Query(0, ge=0),
          missing: bool = False, db: Session = Depends(get_db)):
    from app.database.models import Article, ImageAsset
    q = db.query(Article.id, Article.title, ImageAsset.image_url, ImageAsset.attribution,
                 ImageAsset.license_name).outerjoin(ImageAsset,
                 (ImageAsset.article_id == Article.id) & ImageAsset.is_featured.is_(True))
    if search.strip():
        q = q.filter(Article.title.ilike("%" + search.strip() + "%"))
    if missing:
        q = q.filter(ImageAsset.id.is_(None))
    return [dict(row._mapping) for row in q.order_by(Article.id.desc()).offset(offset).limit(24)]


@router.get("/illustrations/{digest}.webp")
def illustration(digest: str, db: Session = Depends(get_db)):
    from fastapi import Response
    from app.database.models import TravelIllustration
    row = db.get(TravelIllustration, digest)
    if not row:
        raise HTTPException(404, "Illustration unavailable.")
    return Response(content=row.content, media_type="image/webp",
                    headers={"Cache-Control":"public, max-age=31536000, immutable"})


router.include_router(admin)


@router.get("/languages")
def languages():
    from app.config import get_settings
    s = get_settings()
    return LANGUAGES if ((s.LECTO_API_KEY and s.LECTO_CHARACTER_LIMIT > 0) or
                         (s.GOOGLE_TRANSLATE_API_KEY and s.GOOGLE_TRANSLATE_MONTHLY_CHARS > 0)) else {}


@router.post("/articles/{article_id}/translation/{language}")
def translation(article_id: int, language: str, preview: bool = False):
    return translate_article(article_id, language, preview=preview)


@router.get("/translations/{language}")
def cards(language: str, ids: str = Query(max_length=1000)):
    if language not in LANGUAGES or not all(i.isdigit() and len(i)<10 for i in ids.split(",")):
        raise HTTPException(422, "Unsupported language or article list.")
    return cached_cards([int(i) for i in ids.split(",")][:100], language)
