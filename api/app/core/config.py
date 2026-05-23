"""Application configuration loaded from environment variables."""

from pathlib import Path

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings. All values can be overridden via environment variables."""

    # Database (SQLite file — zero setup)
    database_url: str = "sqlite+aiosqlite:///./bid_intelligence.db"

    # OpenAI
    openai_api_key: str = ""

    # File storage
    upload_dir: Path = Path("./uploads")

    # App
    app_env: str = "development"
    log_level: str = "DEBUG"
    secret_key: str = "change-me-in-production"

    # JWT
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 60
    jwt_refresh_token_expire_days: int = 7

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()
