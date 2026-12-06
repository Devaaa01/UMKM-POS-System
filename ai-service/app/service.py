"""Insight, chat and recommendation logic, independent of the web framework and the Gemini SDK."""

import hashlib
from collections.abc import Callable

from app.clock import now_wib
from app.errors import ServiceError
from app.fallback import build_fallback
from app.guardrails import enforce
from app.prompts import SYSTEM_PROMPT, chat_prompt, insight_prompt
from app.recommender import Recommender
from app.schemas import (
    AssistantResponse,
    ChatRequest,
    ModelAnswer,
    RecommendationRequest,
    RecommendationResponse,
    RecommendedProduct,
    SalesSummary,
)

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

    answer = enforce(generate(SYSTEM_PROMPT, insight_prompt(data)), data)
    if not answer.in_scope:  # an insight request is never off-topic
        raise ServiceError("upstream_invalid_response", "Model refused an insight request")
    response = _respond(answer, model)
    cache.put(key, response)
    return response


def answer_question(request: ChatRequest, generate: Generate, model: str) -> AssistantResponse:
    answer = generate(SYSTEM_PROMPT, chat_prompt(request))
    return _respond(enforce(answer, request.data, request.question), model)


def recommend_products(
    request: RecommendationRequest, recommender: Recommender
) -> RecommendationResponse:
    strategy, items = recommender.recommend(set(request.product_ids), request.limit)
    return RecommendationResponse(
        items=[RecommendedProduct(product_id=i, score=score) for i, score in items],
        strategy=strategy,
        generated_at=now_wib(),
    )


def _respond(answer: ModelAnswer, model: str) -> AssistantResponse:
    return AssistantResponse(
        **answer.model_dump(), source="gemini", model=model, generated_at=now_wib()
    )
