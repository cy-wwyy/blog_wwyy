from typing import Literal

from pydantic import PostgresDsn, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        # Repository root .env for local development; Docker provides env vars directly.
        env_file="../.env",
        env_ignore_empty=True,
        extra="ignore",
    )

    PROJECT_NAME: str = "blog"
    API_V1_STR: str = "/api/v1"
    DATABASE_URL: PostgresDsn
    SESSION_COOKIE_NAME: str = "blog_session"
    SESSION_EXPIRE_DAYS: int = 7
    REMEMBER_ME_DAYS: int = 30
    COOKIE_SECURE: bool = False
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_BYTES: int = 10 * 1024 * 1024
    # Media storage: "local" keeps files under UPLOAD_DIR, "oss" stores them in
    # Aliyun OSS only (no local copy).
    MEDIA_STORAGE: Literal["local", "oss"] = "local"
    OSS_ENDPOINT: str = ""
    OSS_BUCKET: str = ""
    OSS_ACCESS_KEY_ID: str = ""
    OSS_ACCESS_KEY_SECRET: str = ""
    OSS_MEDIA_PREFIX: str = "media"
    OSS_PUBLIC_BASE_URL: str = ""
    VISITOR_HASH_SALT: str = "blog-wwyy-visitor-salt"
    SITE_BASE_URL: str = "http://localhost"
    EXTRA_ALLOWED_ORIGINS: str = ""
    # Optional SMTP configuration for comment/guestbook notification emails.
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: str | None = None
    SMTP_PASSWORD: str | None = None
    SMTP_FROM: str | None = None
    SMTP_TLS: bool = True
    SMTP_SSL: bool = False
    SMTP_TIMEOUT: int = 10
    # Used only by offline map asset generation; never expose to the frontend.
    TIANDITU_SERVER_KEY: str | None = None

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _use_psycopg_driver(cls, value: str | PostgresDsn) -> str:
        database_url = str(value)
        for scheme in ("postgres://", "postgresql://"):
            if database_url.startswith(scheme):
                return database_url.replace(scheme, "postgresql+psycopg://", 1)
        return database_url


settings = Settings()
