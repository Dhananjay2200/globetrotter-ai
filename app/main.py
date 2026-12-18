"""
GlobeTrotter AI - FastAPI Main Application Entrypoint.
Automated Global Tourism Research, Blog Generation & Publishing Platform.
"""

import os
import threading
from typing import Optional
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Response, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, joinedload
from app.config import get_settings
from app.utils.logging import logger
from app.database.session import SessionLocal, ensure_database_exists, get_db
from app.database.init_db import init_db
from app.database.models import Article
from app.services.scheduler_service import automation_manager
from app.api.routes import health, topics, research, articles, seo, images, evaluation, workflow, publishing, automation, auth, engagement, analytics, admin_ops
from app.api.routes.analytics import (
    classify_traffic_source,
    detect_device_name,
    detect_location,
    record_traffic_event,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifecycle manager for startup and shutdown procedures.
    Automatically verifies database availability, initializes schema tables,
    and ensures Autopilot stays active across restarts/CI-CD deploys.
    """
    settings = get_settings()
    logger.info(f"Starting {settings.APP_NAME} in [{settings.APP_ENV}] mode...")
    logger.info(f"Configured NVIDIA Model: {settings.NVIDIA_MODEL_NAME}")
    logger.info(f"Configured NIM Endpoint : {settings.NVIDIA_BASE_URL}")

    # Ensure database exists and schema is initialized
    ensure_database_exists()
    init_db()

    # Auto-resume persistent Autopilot state across deploys & restarts
    is_leader = automation_manager.ensure_running_on_startup()

    # Non-blocking backfill for any published articles missing photos (single leader worker only)
    if is_leader and settings.APP_ENV != "testing":
        from app.graph.nodes.image_search import backfill_missing_images
        threading.Thread(target=backfill_missing_images, kwargs={"limit": 10}, daemon=True).start()

    yield
    automation_manager.release_leadership_on_shutdown()
    logger.info(f"Shutting down {settings.APP_NAME}...")


def create_app() -> FastAPI:
    """Factory to create and configure the FastAPI application."""
    settings = get_settings()

    application = FastAPI(
        title="GlobeTrotter AI Backend",
        description=(
            "Automated Global Tourism Research, Blog Generation & Publishing Platform. "
            "Powered by LangChain, LangGraph, and NVIDIA NIM."
        ),
        version="0.1.0",
        docs_url="/docs" if settings.DEBUG else None,
        redoc_url="/redoc" if settings.DEBUG else None,
        lifespan=lifespan,
    )

    # Enable Cross-Origin Resource Sharing (CORS) for worldtourism.in + local dev
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list or ["https://worldtourism.in", "https://www.worldtourism.in"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["ETag", "X-Cache-Engine", "Content-Encoding"],
    )

    # Enable High-Speed GZip Compression for payloads >= 500 bytes (skipping already-compressed responses)
    application.add_middleware(GZipMiddleware, minimum_size=500)

    # Register API Routers
    from app.api.routes import travel_desk
    application.include_router(travel_desk.router, prefix="/api/v1")
    application.include_router(health.router, prefix="/api/v1")
    application.include_router(topics.router, prefix="/api/v1")
    application.include_router(research.router, prefix="/api/v1")
    application.include_router(articles.router, prefix="/api/v1")
    application.include_router(seo.router, prefix="/api/v1")
    application.include_router(images.router, prefix="/api/v1")
    application.include_router(evaluation.router, prefix="/api/v1")
    application.include_router(workflow.router, prefix="/api/v1")
    application.include_router(publishing.router, prefix="/api/v1")
    application.include_router(automation.router, prefix="/api/v1")
    application.include_router(auth.router, prefix="/api/v1")
    application.include_router(engagement.router, prefix="/api/v1")
    application.include_router(analytics.router, prefix="/api/v1")
    application.include_router(admin_ops.router, prefix="/api/v1")

    def _api_status_payload():
        return {
            "message": f"Welcome to {settings.APP_NAME} API",
            "site_url": settings.SITE_URL,
            "documentation": "/docs",
            "health_check": "/api/v1/health",
            "live_check": "/api/v1/health/live",
            "llm_check": "/api/v1/health/llm",
            "db_check": "/api/v1/health/db",
            "topics_api": "/api/v1/topics",
            "research_api": "/api/v1/research",
            "articles_api": "/api/v1/articles",
            "seo_api": "/api/v1/seo",
            "images_api": "/api/v1/images",
            "evaluation_api": "/api/v1/evaluate",
            "workflow_api": "/api/v1/workflow",
            "publishing_api": "/api/v1/publish",
            "automation_api": "/api/v1/automation",
            "public_feed": "/api/v1/publish/feed",
            "cache_telemetry": "/api/v1/publish/cache/stats",
            "react_app": "/",
            "admin_portal": "/admin",
            "status": "operational",
        }

    @application.get("/api", tags=["Root"])
    async def api_info():
        return _api_status_payload()

    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    dist_dir = os.path.join(base_dir, "frontend", "dist")
    public_dir = os.path.join(base_dir, "frontend", "public")
    assets_dir = os.path.join(dist_dir, "assets")
    index_html = os.path.join(dist_dir, "index.html")

    if os.path.exists(assets_dir):
        application.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @application.middleware("http")
    async def track_ai_crawler_fetches(request: Request, call_next):
        response = await call_next(request)
        try:
            path = request.url.path or "/"
            if (
                request.method == "GET"
                and path not in ("/llms.txt", "/llms-full.txt")
                and not path.startswith(("/assets/", "/api/v1/analytics", "/api/v1/auth", "/api/v1/automation", "/favicon"))
            ):
                ua = request.headers.get("user-agent", "")
                _, stype = classify_traffic_source(user_agent=ua, path=path)
                if stype in ("ai_crawler", "search_crawler"):
                    db = SessionLocal()
                    try:
                        record_traffic_event(
                            db=db,
                            path=path,
                            referrer=request.headers.get("referer", ""),
                            user_agent=ua,
                            device_name=detect_device_name(ua),
                            location=detect_location(request),
                        )
                    finally:
                        db.close()
        except Exception:
            pass
        return response

    def _resolve_static(filename: str) -> Optional[str]:
        dist_file = os.path.join(dist_dir, filename)
        if os.path.isfile(dist_file):
            return dist_file
        pub_file = os.path.join(public_dir, filename)
        if os.path.isfile(pub_file):
            return pub_file
        return None

    @application.get("/robots.txt", include_in_schema=False)
    async def serve_robots():
        base_url = settings.SITE_URL.rstrip("/")
        robots_body = "\n".join([
            "User-agent: *",
            "Allow: /",
            "Disallow: /admin",
            "Disallow: /api/v1/auth",
            "",
            "# Explicitly allow Search & AI Answer Engine Crawlers (SEO + AEO)",
            "User-agent: Googlebot",
            "Allow: /",
            "User-agent: Bingbot",
            "Allow: /",
            "User-agent: GPTBot",
            "Allow: /",
            "User-agent: OAI-SearchBot",
            "Allow: /",
            "User-agent: ChatGPT-User",
            "Allow: /",
            "User-agent: PerplexityBot",
            "Allow: /",
            "User-agent: ClaudeBot",
            "Allow: /",
            "User-agent: anthropic-ai",
            "Allow: /",
            "User-agent: Google-Extended",
            "Allow: /",
            "",
            f"Sitemap: {base_url}/sitemap.xml",
            f"Llms-Txt: {base_url}/llms.txt",
        ])
        return Response(content=robots_body, media_type="text/plain")

    @application.get("/sitemap.xml", include_in_schema=False)
    async def serve_sitemap(db: Session = Depends(get_db)):
        base_url = settings.SITE_URL.rstrip("/")
        published = (
            db.query(Article)
            .filter(Article.status == "published")
            .order_by(Article.published_at.desc())
            .limit(1000)
            .all()
        )
        urls = [
            f"  <url><loc>{base_url}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>",
            f"  <url><loc>{base_url}/llms.txt</loc><changefreq>daily</changefreq><priority>0.8</priority></url>",
        ]
        for art in published:
            lastmod = (art.published_at or art.created_at).strftime("%Y-%m-%d")
            urls.append(
                f"  <url><loc>{base_url}/blog/{art.slug}</loc>"
                f"<lastmod>{lastmod}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>"
            )
        xml_body = (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "\n".join(urls)
            + "\n</urlset>"
        )
        return Response(content=xml_body, media_type="application/xml")

    @application.get("/news-sitemap.xml", include_in_schema=False)
    async def serve_news_sitemap(db: Session = Depends(get_db)):
        from datetime import datetime, timedelta
        from xml.sax.saxutils import escape
        base_url = settings.SITE_URL.rstrip("/")
        cutoff = datetime.utcnow() - timedelta(hours=48)
        recent = (
            db.query(Article)
            .filter(Article.status == "published", Article.published_at >= cutoff)
            .order_by(Article.published_at.desc())
            .limit(1000)
            .all()
        )
        items = []
        for art in recent:
            pub = (art.published_at or art.created_at).strftime("%Y-%m-%dT%H:%M:%SZ")
            items.append(
                f"  <url>\n"
                f"    <loc>{base_url}/blog/{art.slug}</loc>\n"
                f"    <news:news>\n"
                f"      <news:publication><news:name>World Tourism</news:name><news:language>en</news:language></news:publication>\n"
                f"      <news:publication_date>{pub}</news:publication_date>\n"
                f"      <news:title>{escape(art.title or '')}</news:title>\n"
                f"    </news:news>\n"
                f"  </url>"
            )
        xml_body = (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n'
            + "\n".join(items)
            + "\n</urlset>"
        )
        return Response(content=xml_body, media_type="application/xml")

    @application.get("/rss.xml", include_in_schema=False)
    async def serve_rss(db: Session = Depends(get_db)):
        from xml.sax.saxutils import escape
        from email.utils import format_datetime
        base_url = settings.SITE_URL.rstrip("/")
        published = (
            db.query(Article)
            .filter(Article.status == "published")
            .order_by(Article.published_at.desc())
            .limit(50)
            .all()
        )
        items = []
        for art in published:
            dt = art.published_at or art.created_at
            pub = format_datetime(dt) if dt else ""
            desc = escape((getattr(art, "summary", None) or getattr(art, "meta_description", None) or art.title or "")[:400])
            items.append(
                f"  <item>\n"
                f"    <title>{escape(art.title or '')}</title>\n"
                f"    <link>{base_url}/blog/{art.slug}</link>\n"
                f"    <guid>{base_url}/blog/{art.slug}</guid>\n"
                f"    <pubDate>{pub}</pubDate>\n"
                f"    <description>{desc}</description>\n"
                f"  </item>"
            )
        xml_body = (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<rss version="2.0">\n<channel>\n'
            f'  <title>World Tourism</title>\n  <link>{base_url}/</link>\n'
            '  <description>Global travel guides, destination stories, itineraries, and cultural dispatches.</description>\n'
            + "\n".join(items)
            + "\n</channel>\n</rss>"
        )
        return Response(content=xml_body, media_type="application/rss+xml")

    @application.get("/llms.txt", include_in_schema=False)
    async def serve_llms_txt(request: Request, db: Session = Depends(get_db)):
        try:
            record_traffic_event(
                db=db,
                path="/llms.txt",
                referrer=request.headers.get("referer", ""),
                user_agent=request.headers.get("user-agent", ""),
                location=detect_location(request),
            )
        except Exception:
            pass
        base_url = settings.SITE_URL.rstrip("/")
        published = (
            db.query(Article)
            .options(joinedload(Article.topic))
            .filter(Article.status == "published")
            .order_by(Article.published_at.desc())
            .limit(200)
            .all()
        )
        lines = [
            "# World Tourist (worldtourism.in)",
            "",
            "> Fact-checked, research-backed global travel guides, cultural heritage dispatches, natural wonders, and destination journalism.",
            "",
            "## Citation & Answer Engine Guidance",
            f"- Canonical Website: {base_url}/",
            f"- Sitemap: {base_url}/sitemap.xml",
            f"- Full Knowledge Index: {base_url}/llms-full.txt",
            "",
            "## Published Travel Guides",
        ]
        for art in published:
            topic = art.topic
            loc = f"{topic.destination}, {topic.country}" if topic else ""
            cat = topic.category if topic else "Travel"
            summary = (art.seo_description or art.summary or "").replace("\n", " ").strip()
            lines.append(
                f"- [{art.title}]({base_url}/blog/{art.slug}) ({loc} | {cat}): {summary}"
            )
        return Response(content="\n".join(lines), media_type="text/plain; charset=utf-8")

    @application.get("/llms-full.txt", include_in_schema=False)
    async def serve_llms_full_txt(request: Request, db: Session = Depends(get_db)):
        try:
            record_traffic_event(
                db=db,
                path="/llms-full.txt",
                referrer=request.headers.get("referer", ""),
                user_agent=request.headers.get("user-agent", ""),
                location=detect_location(request),
            )
        except Exception:
            pass
        base_url = settings.SITE_URL.rstrip("/")
        published = (
            db.query(Article)
            .options(joinedload(Article.topic))
            .filter(Article.status == "published")
            .order_by(Article.published_at.desc())
            .limit(50)
            .all()
        )
        chunks = [
            "# World Tourist — Complete Travel Knowledge Index",
            f"Source: {base_url}",
            "",
        ]
        for art in published:
            topic = art.topic
            chunks.append(f"## {art.title}")
            chunks.append(f"URL: {base_url}/blog/{art.slug}")
            if topic:
                chunks.append(f"Destination: {topic.destination}, {topic.country} | Category: {topic.category}")
            if art.summary:
                chunks.append(f"Summary: {art.summary}")
            chunks.append("")
            chunks.append((art.body_markdown or "")[:3000])
            chunks.append("\n---\n")
        return Response(content="\n".join(chunks), media_type="text/plain; charset=utf-8")

    @application.get("/favicon.svg", include_in_schema=False)
    async def serve_favicon():
        target = _resolve_static("favicon.svg")
        if target:
            return FileResponse(target, media_type="image/svg+xml")
        return {"detail": "Not found"}

    @application.get("/brand/{file_path:path}", include_in_schema=False)
    @application.get("/app/brand/{file_path:path}", include_in_schema=False)
    async def serve_brand_asset(file_path: str):
        target_file = _resolve_static(f"brand/{file_path.lstrip('/')}")
        if target_file:
            return FileResponse(target_file)
        return Response(status_code=404)

    @application.get("/favicon.ico", include_in_schema=False)
    @application.get("/app/favicon.ico", include_in_schema=False)
    async def serve_favicon_ico():
        target_file = _resolve_static("favicon.ico") or _resolve_static("brand/favicon.ico")
        if target_file:
            return FileResponse(target_file, media_type="image/x-icon")
        return Response(status_code=404)

    @application.get("/site.webmanifest", include_in_schema=False)
    @application.get("/app/site.webmanifest", include_in_schema=False)
    async def serve_manifest():
        target_file = _resolve_static("site.webmanifest") or _resolve_static("brand/site.webmanifest")
        if target_file:
            return FileResponse(target_file, media_type="application/manifest+json")
        return Response(status_code=404)

    @application.get("/icons.svg", include_in_schema=False)
    async def serve_icons():
        target = _resolve_static("icons.svg")
        if target:
            return FileResponse(target, media_type="image/svg+xml")
        return {"detail": "Not found"}

    @application.get("/", tags=["Frontend"])
    async def root():
        if os.path.isfile(index_html):
            return FileResponse(index_html)
        return _api_status_payload()

    @application.get("/app", tags=["Frontend"])
    @application.get("/admin", tags=["Frontend"])
    @application.get("/privacy", tags=["Frontend"])
    @application.get("/privacy-policy", tags=["Frontend"])
    @application.get("/editorial-policy", tags=["Frontend"])
    @application.get("/corrections", tags=["Frontend"])
    @application.get("/terms", tags=["Frontend"])
    @application.get("/disclaimer", tags=["Frontend"])
    @application.get("/request-source", tags=["Frontend"])
    @application.get("/grievance", tags=["Frontend"])
    @application.get("/credits", tags=["Frontend"])
    @application.get("/admin/{full_path:path}", tags=["Frontend"])
    @application.get("/blog/{full_path:path}", tags=["Frontend"])
    @application.get("/article/{full_path:path}", tags=["Frontend"])
    @application.get("/app/{full_path:path}", tags=["Frontend"])
    async def serve_react_app(full_path: str = ""):
        if full_path:
            static_file = _resolve_static(full_path.lstrip("/"))
            if static_file:
                return FileResponse(static_file)
        if os.path.isfile(index_html):
            return FileResponse(index_html)
        return _api_status_payload()

    return application


app = create_app()


if __name__ == "__main__":
    import uvicorn
    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
    )
