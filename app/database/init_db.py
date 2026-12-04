"""
Database Schema Initializer.
Ensures target database exists and creates all registered tables defined in SQLAlchemy models.

Usage:
    python -m app.database.init_db
"""

import sys
from sqlalchemy import text
from app.database.session import engine, ensure_database_exists
from app.database.base import Base
from app.database.models import (
    Destination,
    Topic,
    Article,
    ResearchSource,
    ImageAsset,
    PublishingJob,
    ArticleComment,
    TrafficEvent,
)
from app.utils.logging import logger


def init_db() -> bool:
    """
    Initializes database schema by:
    1. Ensuring the target PostgreSQL database exists (auto-created if missing)
    2. Checking for pgvector extension (for Level 2 semantic duplicate search)
    3. Creating all registered tables if they do not exist
    """
    logger.info("Initializing GlobeTrotter AI database schema...")
    try:
        # Step 1: Ensure target database exists
        ensure_database_exists()

        # Step 2: Check optional pgvector extension
        if "postgresql" in engine.dialect.name:
            try:
                with engine.connect() as conn:
                    conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
                    conn.commit()
                    logger.info("[+] pgvector extension checked/enabled.")
            except Exception:
                # Informational: pgvector is optional on Windows; Level 1 canonical deduplication is primary
                logger.info(
                    "[i] Optional pgvector extension is not installed in local PostgreSQL. "
                    "Level-1 Canonical deduplication is fully active."
                )

        # Step 3: Create all registered SQLAlchemy tables
        Base.metadata.create_all(bind=engine)

        # Step 4: Safely add new columns to existing tables (non-destructive upgrade)
        with engine.connect() as conn:
            if "postgresql" in engine.dialect.name:
                conn.execute(text("ALTER TABLE articles ADD COLUMN IF NOT EXISTS likes_count INTEGER NOT NULL DEFAULT 0;"))
                conn.execute(text("ALTER TABLE articles ADD COLUMN IF NOT EXISTS shares_count INTEGER NOT NULL DEFAULT 0;"))
                conn.execute(text("ALTER TABLE traffic_events ADD COLUMN IF NOT EXISTS device_name VARCHAR(120);"))
                conn.execute(text("ALTER TABLE traffic_events ADD COLUMN IF NOT EXISTS location VARCHAR(200);"))
                conn.execute(text("ALTER TABLE traffic_events ADD COLUMN IF NOT EXISTS session_id VARCHAR(100);"))
                conn.execute(text("ALTER TABLE traffic_events ADD COLUMN IF NOT EXISTS duration_seconds INTEGER NOT NULL DEFAULT 0;"))
                conn.execute(text("ALTER TABLE traffic_events ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;"))
                conn.commit()
            elif "sqlite" in engine.dialect.name:
                cols = {row[1] for row in conn.execute(text("PRAGMA table_info(articles);")).fetchall()}
                if "likes_count" not in cols:
                    conn.execute(text("ALTER TABLE articles ADD COLUMN likes_count INTEGER NOT NULL DEFAULT 0;"))
                if "shares_count" not in cols:
                    conn.execute(text("ALTER TABLE articles ADD COLUMN shares_count INTEGER NOT NULL DEFAULT 0;"))
                tcols = {row[1] for row in conn.execute(text("PRAGMA table_info(traffic_events);")).fetchall()}
                if "device_name" not in tcols:
                    conn.execute(text("ALTER TABLE traffic_events ADD COLUMN device_name VARCHAR(120);"))
                if "location" not in tcols:
                    conn.execute(text("ALTER TABLE traffic_events ADD COLUMN location VARCHAR(200);"))
                if "session_id" not in tcols:
                    conn.execute(text("ALTER TABLE traffic_events ADD COLUMN session_id VARCHAR(100);"))
                if "duration_seconds" not in tcols:
                    conn.execute(text("ALTER TABLE traffic_events ADD COLUMN duration_seconds INTEGER NOT NULL DEFAULT 0;"))
                if "last_seen_at" not in tcols:
                    conn.execute(text("ALTER TABLE traffic_events ADD COLUMN last_seen_at DATETIME;"))
                conn.commit()

        logger.info("[+] Database tables successfully created / verified:")
        for table_name in Base.metadata.tables.keys():
            logger.info(f"    - {table_name}")
        return True
    except Exception as exc:
        logger.error(f"[-] Failed to initialize database: {exc}")
        return False


if __name__ == "__main__":
    success = init_db()
    if not success:
        sys.exit(1)
