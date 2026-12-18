"""
Application Configuration Module using Pydantic Settings.
Loads environment variables and provides validated system settings.
"""

from functools import lru_cache
import secrets
from typing import Any, List, Literal, Optional
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # App Settings
    APP_NAME: str = "GlobeTrotter AI"
    APP_ENV: Literal["development", "testing", "production"] = "development"
    DEBUG: bool = False
    HOST: str = "127.0.0.1"
    PORT: int = 8000

    # Production Domain & CORS / Cookie Security (worldtourism.in)
    SITE_URL: str = "https://worldtourism.in"
    FRONTEND_URL: str = "https://worldtourism.in"
    ALLOWED_HOSTS: str = "worldtourism.in,www.worldtourism.in,admin.worldtourism.in,localhost,127.0.0.1"
    CORS_ORIGINS: str = (
        "https://worldtourism.in,https://www.worldtourism.in,https://admin.worldtourism.in,"
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:8000,http://127.0.0.1:8000"
    )
    COOKIE_DOMAIN: str = ".worldtourism.in"
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
    COOKIE_SECURE: Optional[bool] = None

    @field_validator("DEBUG", mode="before")
    @classmethod
    def parse_debug(cls, v: Any) -> bool:
        """Gracefully handle boolean parsing across varied OS environment flags."""
        if isinstance(v, bool):
            return v
        if isinstance(v, str):
            clean_val = v.strip().lower()
            if clean_val in ("true", "1", "t", "yes", "y", "dev", "development"):
                return True
            if clean_val in ("false", "0", "f", "no", "n", "release", "prod", "production"):
                return False
        return bool(v)

    # NVIDIA NIM / LLM Configuration
    NVIDIA_API_KEY: str = "nvapi-placeholder"
    NVIDIA_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    NVIDIA_MODEL_NAME: str = "nvidia/nemotron-3.5-bolt-e4b"
    LLM_TEMPERATURE: float = 0.7
    LLM_MAX_TOKENS: int = 4096
    LLM_TIMEOUT: int = 60

    # Research & Search API Configuration
    TAVILY_API_KEY: str = ""
    TAVILY_SEARCH_DEPTH: str = "advanced"
    GEOAPIFY_API_KEY: str = ""

    # Permitted Image Provider Keys (Optional: Wikimedia Commons is default free provider)
    UNSPLASH_ACCESS_KEY: str = ""
    PEXELS_API_KEY: str = ""

    # PostgreSQL Database Configuration (High-Concurrency Connection Pool)
    DATABASE_URL: str = "postgresql+psycopg2://postgres:your_password@localhost:5432/globetrotter_ai"
    DB_POOL_SIZE: int = 50
    DB_MAX_OVERFLOW: int = 100
    DB_ECHO: bool = False

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def sanitize_database_url(cls, v: Any) -> Any:
        """
        Normalizes Render/Heroku 'postgres://' schemes to 'postgresql://' for SQLAlchemy 2.0
        and auto-encodes special characters like '#' in database passwords.
        """
        if isinstance(v, str) and "://" in v:
            if v.startswith("postgres://"):
                v = "postgresql://" + v[len("postgres://"):]
            scheme, rest = v.split("://", 1)
            if "@" in rest:
                userinfo, hostinfo = rest.rsplit("@", 1)
                if ":" in userinfo:
                    user, pwd = userinfo.split(":", 1)
                    if "#" in pwd:
                        pwd = pwd.replace("#", "%23")
                    return f"{scheme}://{user}:{pwd}@{hostinfo}"
        return v

    # Production Limits & Autopilot Persistence
    DAILY_ARTICLE_LIMIT: int = 200
    DEFAULT_QUALITY_THRESHOLD: float = 8.0
    AUTO_START_AUTOMATION: bool = True

    # Admin Portal Authentication (Compulsory from .env)
    ADMIN_USERNAME: str = ""
    GROQ_API_KEY: str = ''
    GROQ_MODEL: str = 'openai/gpt-oss-120b'
    NVIDIA_FALLBACK_MODEL: str = ''
    GA4_PROPERTY_ID: str = ''
    GOOGLE_APPLICATION_CREDENTIALS: str = ''
    LECTO_API_KEY: str = ''
    LECTO_CHARACTER_LIMIT: int = 0
    GOOGLE_TRANSLATE_API_KEY: str = ''
    GOOGLE_TRANSLATE_MONTHLY_CHARS: int = 0
    ADMIN_EMAIL: str = ''
    ADMIN_EMAIL_OTP: bool = False
    TEAM_PASSWORD: str = ''
    CLOUDFLARE_API_TOKEN: str = ''
    CLOUDFLARE_ACCOUNT_ID: str = ''
    CLOUDFLARE_IMAGE_MODEL: str = '@cf/black-forest-labs/flux-1-schnell'
    ADMIN_PASSWORD: str = ""
    JWT_SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(32))

    # Public Reader Google Sign-In
    GOOGLE_CLIENT_ID: str = ""

    # SMTP Mail Configuration (for Footer Contact / Inquiry)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_USE_TLS: bool = True
    CONTACT_TO_EMAIL: str = ""

    @property
    def cors_origins_list(self) -> List[str]:
        """Parses comma-separated CORS origins cleanly."""
        return [o.strip().rstrip("/") for o in (self.CORS_ORIGINS or "").split(",") if o.strip()]

    @property
    def cookie_secure_flag(self) -> bool:
        """Uses HTTPS-only cookies automatically in production unless explicitly overridden."""
        if self.COOKIE_SECURE is not None:
            return bool(self.COOKIE_SECURE)
        return self.APP_ENV == "production"

    # Pydantic Settings Configuration
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


@lru_cache()
def get_settings() -> Settings:
    """Return a cached singleton instance of system settings."""
    return Settings()
