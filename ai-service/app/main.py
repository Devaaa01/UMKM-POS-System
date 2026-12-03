import logging
import secrets
from functools import lru_cache
from pathlib import Path

from fastapi import Depends, FastAPI, Request, Security
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.security import APIKeyHeader

from app.config import Settings, get_settings
from app.errors import ERRORS, ServiceError
from app.fallback import build_fallback
from app.gemini import GeminiGenerator
from app.recommender import Recommender
from app.schemas import (
    AssistantResponse,
    ChatRequest,
    ErrorResponse,
    HealthResponse,
    RecommendationRequest,
    RecommendationResponse,
    SalesSummary,
)
from app.service import (
    Generate,
    InsightCache,
    answer_question,
    create_insight,
    recommend_products,
)

logger = logging.getLogger("uvicorn.error")

app = FastAPI(title="Ayam Cabe Ijo AI Service", version="0.5.0")
cache = InsightCache()
# Trained offline by training/train_recommender.py; no Gemini involved.
recommender = Recommender.load(Path(__file__).resolve().parents[1] / "models" / "recommender.json")

internal_key_header = APIKeyHeader(name="X-Internal-Key", auto_error=False)
error_docs = {status: {"model": ErrorResponse} for status, _ in ERRORS.values()}


def require_internal_key(
    key: str | None = Security(internal_key_header),
    settings: Settings = Depends(get_settings),
) -> None:
    expected = settings.internal_api_key
    # An unset server key rejects everything instead of leaving the service open.
    if not expected or not key or not secrets.compare_digest(key.encode(), expected.encode()):
        raise ServiceError("unauthorized")


@lru_cache
def _build_generator(api_key: str, model: str, timeout: float) -> GeminiGenerator:
    return GeminiGenerator(api_key, model, timeout)


def get_generator(settings: Settings = Depends(get_settings)) -> Generate:
    return _build_generator(
        settings.gemini_api_key, settings.gemini_model, settings.gemini_timeout_seconds
    )


def error_json(code: str, fallback: AssistantResponse | None = None) -> JSONResponse:
    status, message = ERRORS[code]
    body = {"error": code, "message": message}
    if fallback is not None:
        body["fallback"] = fallback.model_dump(mode="json")
    return JSONResponse(body, status_code=status)


@app.exception_handler(ServiceError)
def handle_service_error(request: Request, error: ServiceError) -> JSONResponse:
    return error_json(error.code)


@app.exception_handler(RequestValidationError)
def handle_validation_error(request: Request, error: RequestValidationError) -> JSONResponse:
    # Log where it failed, not the submitted values.
    logger.warning("Invalid request: %s", [(e["loc"], e["msg"]) for e in error.errors()])
    return error_json("invalid_request")


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok", version=app.version)


@app.post(
    "/v1/insight",
    response_model=AssistantResponse,
    responses=error_docs,
    dependencies=[Depends(require_internal_key)],
)
def insight(
    data: SalesSummary,
    settings: Settings = Depends(get_settings),
    generate: Generate = Depends(get_generator),
):
    try:
        return create_insight(data, generate, settings.gemini_model, cache)
    except ServiceError as error:
        logger.warning("Insight failed: %s", error)
        return error_json(error.code, build_fallback(data))


@app.post(
    "/v1/chat",
    response_model=AssistantResponse,
    responses=error_docs,
    dependencies=[Depends(require_internal_key)],
)
def chat(
    request: ChatRequest,
    settings: Settings = Depends(get_settings),
    generate: Generate = Depends(get_generator),
):
    try:
        return answer_question(request, generate, settings.gemini_model)
    except ServiceError as error:
        logger.warning("Chat failed: %s", error)
        return error_json(error.code, build_fallback(request.data))


@app.post(
    "/v1/recommendations",
    response_model=RecommendationResponse,
    responses={status: {"model": ErrorResponse} for status in (401, 422)},
    dependencies=[Depends(require_internal_key)],
)
def recommendations(request: RecommendationRequest):
    return recommend_products(request, recommender)
