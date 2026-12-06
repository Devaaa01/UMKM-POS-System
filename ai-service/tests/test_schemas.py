import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from app import schemas

EXAMPLES = Path(__file__).resolve().parents[1] / "examples"


def load(name: str) -> dict:
    return json.loads((EXAMPLES / name).read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    "filename, model",
    [
        ("insight_request.json", schemas.SalesSummary),
        ("chat_request.json", schemas.ChatRequest),
        ("assistant_response.json", schemas.AssistantResponse),
        ("error_response.json", schemas.ErrorResponse),
        ("recommendation_request.json", schemas.RecommendationRequest),
        ("recommendation_response.json", schemas.RecommendationResponse),
    ],
)
def test_examples_match_contract(filename, model):
    model.model_validate(load(filename))


def test_customer_note_is_rejected():
    payload = load("insight_request.json") | {"customer_note": "Sambal pisah"}
    with pytest.raises(ValidationError):
        schemas.SalesSummary.model_validate(payload)


def test_peak_hours_is_required():
    payload = load("insight_request.json")
    del payload["peak_hours"]
    with pytest.raises(ValidationError):
        schemas.SalesSummary.model_validate(payload)


def test_optional_blocks_can_be_omitted():
    payload = load("insight_request.json")
    for key in ("previous_kpi", "by_channel", "low_stock"):
        del payload[key]
    schemas.SalesSummary.model_validate(payload)


def test_empty_sales_data_is_valid():
    zero = dict.fromkeys(["total_omset", "order_count", "portions_sold", "avg_order", "void_count"], 0)
    schemas.SalesSummary(period="today", kpi=zero, top_menu=[], peak_hours=[])


@pytest.mark.parametrize(
    "change",
    [
        {"period": "year"},
        {"peak_hours": [{"hour": 24, "orders": 1}]},
        {"by_channel": [{"channel": "tiktok", "orders": 1, "revenue": 1}]},
    ],
)
def test_invalid_values_are_rejected(change):
    with pytest.raises(ValidationError):
        schemas.SalesSummary.model_validate(load("insight_request.json") | change)
