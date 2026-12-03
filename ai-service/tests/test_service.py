from datetime import timedelta

import pytest

from app import service
from app.clock import now_wib
from app.errors import ServiceError
from app.fallback import build_fallback
from app.prompts import chat_prompt, insight_prompt
from app.schemas import ChatRequest, SalesSummary
from app.service import InsightCache, answer_question, create_insight
from tests.helpers import FakeGenerate, load


def summary(**changes) -> SalesSummary:
    return SalesSummary.model_validate(load("insight_request.json") | changes)


def empty_summary() -> SalesSummary:
    zero = dict.fromkeys(
        ["total_omset", "order_count", "portions_sold", "avg_order", "void_count"], 0
    )
    return summary(kpi=zero, previous_kpi=None, top_menu=[], peak_hours=[], low_stock=None)


def test_fallback_uses_payload_numbers():
    result = build_fallback(summary())

    assert result.source == "rule_based"
    assert result.summary == (
        "Hari ini omset Rp1.250.000 dari 31 pesanan, "
        "naik dibanding periode sebelumnya (Rp1.180.000)."
    )
    assert "Menu paling banyak terjual: Es Teh Manis (20)." in result.highlights
    assert "Jam paling ramai pukul 12.00 dengan 6 pesanan." in result.highlights
    assert "Stok Ikan Lele tersisa 2." in result.highlights
    assert "pukul 10.00" in result.recommendations[0]


def test_empty_data_does_not_call_the_model():
    generate = FakeGenerate()

    result = create_insight(empty_summary(), generate, "m", InsightCache())

    assert generate.calls == []
    assert result.source == "rule_based"
    assert "Belum ada data" in result.summary


def test_same_payload_is_served_from_cache():
    generate, cache = FakeGenerate(), InsightCache()

    first = create_insight(summary(), generate, "m", cache)
    second = create_insight(summary(), generate, "m", cache)

    assert (first.source, second.source) == ("gemini", "cache")
    assert len(generate.calls) == 1


def test_changed_numbers_or_model_bypass_the_cache():
    generate, cache = FakeGenerate(), InsightCache()
    changed = load("insight_request.json")["kpi"] | {"order_count": 32}

    create_insight(summary(), generate, "m", cache)
    create_insight(summary(kpi=changed), generate, "m", cache)
    create_insight(summary(), generate, "other-model", cache)

    assert len(generate.calls) == 3


def test_cache_expires_the_next_day(monkeypatch):
    generate, cache = FakeGenerate(), InsightCache()
    create_insight(summary(), generate, "m", cache)
    tomorrow = now_wib() + timedelta(days=1)
    monkeypatch.setattr(service, "now_wib", lambda: tomorrow)

    assert create_insight(summary(), generate, "m", cache).source == "gemini"


def test_failures_are_not_cached():
    cache = InsightCache()
    with pytest.raises(ServiceError):
        create_insight(summary(), FakeGenerate(ServiceError("upstream_timeout")), "m", cache)

    assert create_insight(summary(), FakeGenerate(), "m", cache).source == "gemini"


def test_chat_sends_question_and_data_to_the_model():
    generate = FakeGenerate()
    request = ChatRequest.model_validate(load("chat_request.json"))

    answer_question(request, generate, "m")

    _, user_prompt = generate.calls[0]
    assert request.question in user_prompt
    assert '"total_omset":1250000' in user_prompt


def test_tied_quiet_hours_are_all_given_to_the_model():
    prompt = insight_prompt(summary())

    assert "Jam paling ramai: 12.00 (6 pesanan)." in prompt
    assert "Jam paling sepi: 10.00, 15.00, 20.00 (1 pesanan)." in prompt


def test_no_hour_facts_without_sales():
    assert "<fakta>" not in insight_prompt(empty_summary())


def test_low_stock_instruction_is_only_in_the_insight_request():
    request = ChatRequest.model_validate(load("chat_request.json"))

    assert "low_stock" in insight_prompt(summary())
    assert "low_stock" not in chat_prompt(request)
