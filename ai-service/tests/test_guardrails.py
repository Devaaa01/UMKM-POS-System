import pytest

from app.errors import ServiceError
from app.guardrails import enforce, unknown_numbers
from app.prompts import REFUSAL, SYSTEM_PROMPT
from app.schemas import ModelAnswer, SalesSummary
from app.service import InsightCache, create_insight
from tests.helpers import load

DATA = SalesSummary.model_validate(load("insight_request.json"))


def answer(text: str, **changes) -> ModelAnswer:
    fields = {
        "summary": text,
        "highlights": [],
        "recommendations": [],
        "spoken_summary": "Ringkasan.",
        "in_scope": True,
    }
    return ModelAnswer(**(fields | changes))


@pytest.mark.parametrize(
    "text",
    [
        "Omset Rp1.250.000 dari 31 pesanan dan 78 item.",
        "Omset 1.250.000 rupiah, sebelumnya Rp 1.180.000.",
        "Omset Rp1,25 juta.",
        "Rata-rata Rp40.323 per pesanan.",
        "Jam ramai pukul 12 dan 18.00, sepi pukul 15:00.",
        "Ikan Lele tersisa 2.",
        "1. Buat promo pada jam sepi.",
    ],
)
def test_numbers_from_the_payload_are_accepted(text):
    assert unknown_numbers(answer(text), DATA) == []


@pytest.mark.parametrize(
    "text",
    [
        "Omset naik Rp70.000.",  # derived difference
        "Omset naik 6%.",  # 6 exists in the data, the percentage does not
        "Omset sekitar Rp1,2 juta.",  # rounded
        "Beri diskon 15 persen.",
        "Jual paket seharga Rp25.000.",
        "Paling ramai pukul 12.30.",
        "Data tanggal 01.12.2026.",
    ],
)
def test_new_numbers_are_rejected(text):
    with pytest.raises(ServiceError) as caught:
        enforce(answer(text), DATA)

    assert caught.value.code == "upstream_invalid_response"


@pytest.mark.parametrize("field", ["highlights", "recommendations"])
def test_list_fields_are_checked_too(field):
    assert unknown_numbers(answer("Aman.", **{field: ["Target 99 pesanan."]}), DATA) == ["99"]


def test_numbers_from_the_question_may_be_repeated():
    reply = answer("Diskon 10% belum bisa dinilai dari data ini.")

    assert unknown_numbers(reply, DATA, "Kalau diskon 10% bagaimana?") == []


def test_numbers_in_menu_names_and_period_are_accepted():
    data = SalesSummary.model_validate(
        load("insight_request.json")
        | {"period": "7days", "top_menu": [{"name": "Vit Botol 550ml", "qty": 4, "revenue": 1}]}
    )

    assert unknown_numbers(answer("Dalam 7 hari, Vit Botol 550ml terjual 4."), data) == []


def test_off_topic_answer_is_replaced_by_the_fixed_refusal():
    leaked = answer("Resepnya 3 butir telur.", highlights=["Bahan"], in_scope=False)

    result = enforce(leaked, DATA)

    assert result.summary == result.spoken_summary == REFUSAL
    assert result.highlights == [] and result.recommendations == []
    assert result.in_scope is False


@pytest.mark.parametrize("reply", [answer("Omset naik 99%."), answer("x", in_scope=False)])
def test_bad_insight_is_not_cached(reply):
    cache = InsightCache()
    with pytest.raises(ServiceError):
        create_insight(DATA, lambda *_: reply, "m", cache)

    assert create_insight(DATA, lambda *_: answer("Aman."), "m", cache).source == "gemini"


def test_system_prompt_has_no_unfilled_placeholder():
    assert "<REFUSAL>" not in SYSTEM_PROMPT
    assert REFUSAL in SYSTEM_PROMPT
