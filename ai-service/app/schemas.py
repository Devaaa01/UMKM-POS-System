"""API contract between the PHP backend and this service (source of truth).

Changing anything here affects the full-stack team: agree on it first.
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Period = Literal["today", "7days", "month"]
Channel = Literal["dine_in", "takeaway", "whatsapp", "grabfood", "shopeefood", "gofood"]


class RequestModel(BaseModel):
    # Unknown fields are rejected so data such as customer_note never reaches the model.
    model_config = ConfigDict(extra="forbid")


class Kpi(RequestModel):
    total_omset: int = Field(ge=0, description="Rupiah, voided transactions excluded")
    order_count: int = Field(ge=0)
    portions_sold: int = Field(ge=0, description="All menu units, drinks and sides included")
    avg_order: int = Field(ge=0)
    void_count: int = Field(ge=0)


class TopMenuItem(RequestModel):
    name: str = Field(min_length=1, max_length=150)
    qty: int = Field(ge=0)
    revenue: int = Field(ge=0)


class HourlyOrders(RequestModel):
    hour: int = Field(ge=0, le=23, description="Local hour in the given timezone")
    orders: int = Field(ge=0)


class ChannelSales(RequestModel):
    channel: Channel
    orders: int = Field(ge=0)
    revenue: int = Field(ge=0)


class LowStockItem(RequestModel):
    name: str = Field(min_length=1, max_length=100)
    stock: int
    min_stock: int = Field(ge=0)


class SalesSummary(RequestModel):
    period: Period
    timezone: str = "Asia/Jakarta"
    kpi: Kpi
    previous_kpi: Kpi | None = None
    top_menu: list[TopMenuItem] = Field(max_length=10)
    peak_hours: list[HourlyOrders] = Field(max_length=24)
    by_channel: list[ChannelSales] | None = None
    low_stock: list[LowStockItem] | None = Field(default=None, max_length=20)


class ChatRequest(RequestModel):
    question: str = Field(min_length=1, max_length=500)
    data: SalesSummary


class ModelAnswer(BaseModel):
    """The part of a response that the language model writes."""

    summary: str
    highlights: list[str]
    recommendations: list[str]
    spoken_summary: str = Field(description="At most two sentences")
    in_scope: bool


class AssistantResponse(ModelAnswer):
    """Returned by both /v1/insight and /v1/chat."""

    source: Literal["gemini", "cache", "rule_based"]
    model: str | None = None
    generated_at: datetime


class RecommendationRequest(RequestModel):
    product_ids: list[int] = Field(min_length=1, max_length=50, description="Products in the cart")
    limit: int = Field(default=3, ge=1, le=5)


class RecommendedProduct(BaseModel):
    product_id: int
    score: float = Field(ge=0)


class RecommendationResponse(BaseModel):
    items: list[RecommendedProduct]
    strategy: Literal["co_occurrence", "popularity"]
    generated_at: datetime


class ErrorResponse(BaseModel):
    error: Literal[
        "unauthorized",
        "invalid_request",
        "rate_limited",
        "upstream_timeout",
        "upstream_unavailable",
        "upstream_invalid_response",
    ]
    message: str = Field(description="Indonesian text that can be shown to the user")
    fallback: AssistantResponse | None = None


class HealthResponse(BaseModel):
    status: Literal["ok"]
    version: str
