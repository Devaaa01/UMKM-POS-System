import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")


@dataclass(frozen=True)
class Settings:
    gemini_api_key: str
    gemini_model: str
    gemini_timeout_seconds: float
    internal_api_key: str


def get_settings() -> Settings:
    return Settings(
        gemini_api_key=os.getenv("GEMINI_API_KEY", ""),
        gemini_model=os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite",
        gemini_timeout_seconds=float(os.getenv("GEMINI_TIMEOUT_SECONDS") or 20),
        internal_api_key=os.getenv("INTERNAL_API_KEY", ""),
    )
