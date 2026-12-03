"""Insight and chat logic, independent of the web framework and the Gemini SDK."""

import hashlib
from collections.abc import Callable

from app.clock import now_wib
from app.fallback import build_fallback
from app.prompts import SYSTEM_PROMPT, chat_prompt, insight_prompt
from app.schemas import AssistantResponse, ChatRequest, ModelAnswer, SalesSummary

# (system_prompt, user_prompt) -> answer; raises ServiceError when Gemini fails.
Generate = Callable[[str, str], ModelAnswer]


class InsightCache:
    """In-memory cache that only keeps today's insights; lost on restart."""

    def __init__(self) -> None:
        self._day = None
        self._items: dict[str, AssistantResponse] = {}

    def get(self, key: str) -> AssistantResponse | None:
        self._expire()
        return self._items.get(key)

    def put(self, key: str, response: AssistantResponse) -> None:
        self._expire()
        self._items[key] = response

    def clear(self) -> None:
        self._items.clear()

    def _expire(self) -> None:
        today = now_wib().date()
        if today != self._day:
            self._day = today
            self._items.clear()


def create_insight(
    data: SalesSummary, generate: Generate, model: str, cache: InsightCache
) -> AssistantResponse:
    if data.kpi.order_count == 0:
        return build_fallback(data)  # nothing to analyse, so save the quota

    # The key covers the numbers, so a new transaction produces a fresh insight.
    key = hashlib.sha256(f"{model}|{data.model_dump_json()}".encode()).hexdigest()
    cached = cache.get(key)
    if cached is not None:
        return cached.model_copy(update={"source": "cache"})

    response = _respond(generate(SYSTEM_PROMPT, insight_prompt(data)), model)
    cache.put(key, response)
    return response


def answer_question(request: ChatRequest, generate: Generate, model: str) -> AssistantResponse:
    return _respond(generate(SYSTEM_PROMPT, chat_prompt(request)), model)


def _respond(answer: ModelAnswer, model: str) -> AssistantResponse:
    return AssistantResponse(
        **answer.model_dump(), source="gemini", model=model, generated_at=now_wib()
    )
