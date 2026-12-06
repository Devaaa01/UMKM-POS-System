import json
from pathlib import Path

from app.schemas import ModelAnswer

EXAMPLES = Path(__file__).resolve().parents[1] / "examples"


def load(name: str) -> dict:
    return json.loads((EXAMPLES / name).read_text(encoding="utf-8"))


class FakeGenerate:
    """Stands in for Gemini: records the prompts, then answers or raises."""

    def __init__(self, error: Exception | None = None):
        self.error = error
        self.calls: list[tuple[str, str]] = []

    def __call__(self, system_prompt: str, user_prompt: str) -> ModelAnswer:
        self.calls.append((system_prompt, user_prompt))
        if self.error:
            raise self.error
        return ModelAnswer(
            summary="Ringkasan uji.",
            highlights=[],
            recommendations=[],
            spoken_summary="Ringkasan uji.",
            in_scope=True,
        )
