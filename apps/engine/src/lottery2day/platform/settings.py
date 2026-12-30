"""Configuration from the environment."""

from pathlib import Path

from pydantic import Field, PostgresDsn
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="LOTTERY2DAY_", env_file=".env", extra="ignore")

    database_url: PostgresDsn = PostgresDsn(
        "postgresql+psycopg://lottery2day:lottery2day@localhost:5432/lottery2day"
    )
    dataset_path: Path = Path("../../data/thai-glo/draws.jsonl")
    articles_path: Path = Path("../../data/journal")
    training_interval_hours: float = Field(default=6.0, gt=0)
    log_level: str = "INFO"
