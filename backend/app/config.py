from functools import lru_cache
from typing import List
import os

from dotenv import load_dotenv
from pydantic import BaseModel
from pydantic import Field
from pydantic import computed_field
from pydantic import field_validator


class Settings(BaseModel):
    """Application configuration loaded from environment (.env + process env)."""

    openai_api_key: str | None = Field(default=None)
    anthropic_api_key: str | None = Field(default=None)
    database_url: str = Field(
        default="postgresql+psycopg2://user:password@localhost:5432/llm_eval"
    )
    redis_url: str = Field(default="redis://localhost:6379/0")
    allowed_origins_raw: str = Field(default="http://localhost:3000")
    judge_provider: str = Field(default="openai")

    @field_validator("judge_provider")
    @classmethod
    def validate_judge_provider(cls, v: str) -> str:
        v = v.lower()
        if v not in {"openai", "anthropic"}:
            raise ValueError("JUDGE_PROVIDER must be 'openai' or 'anthropic'")
        return v

    @computed_field
    @property
    def allowed_origins(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins_raw.split(",") if o.strip()]


@lru_cache()
def get_settings() -> Settings:
    """Load settings once per process from environment variables."""
    # Load from backend/.env if present
    load_dotenv()

    return Settings(
        openai_api_key=os.getenv("OPENAI_API_KEY"),
        anthropic_api_key=os.getenv("ANTHROPIC_API_KEY"),
        database_url=os.getenv("DATABASE_URL")
        or "postgresql+psycopg2://user:password@localhost:5432/llm_eval",
        redis_url=os.getenv("REDIS_URL") or "redis://localhost:6379/0",
        allowed_origins_raw=os.getenv("ALLOWED_ORIGINS") or "http://localhost:3000",
        judge_provider=os.getenv("JUDGE_PROVIDER") or "openai",
    )


