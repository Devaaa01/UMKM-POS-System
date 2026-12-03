from types import SimpleNamespace

from app.errors import ServiceError
from app.schemas import ModelAnswer, SalesSummary
from scripts.compare_models import MODELS, PLAN, report, run_model
from tests.helpers import FakeGenerate, load

MODEL = "gemini-3.5-flash-lite"
DATA = SalesSummary.model_validate(load("insight_request.json"))


class LimitedGenerate(FakeGenerate):
    """Answers `quota` times, then reports that the quota is used up."""

    def __init__(self, quota: int, summary: str = "Omset Rp1.250.000."):
        super().__init__()
        self.quota, self.summary = quota, summary
        self.last_usage = SimpleNamespace(
            prompt_token_count=1000, candidates_token_count=150, thoughts_token_count=50
        )

    def __call__(self, system_prompt: str, user_prompt: str) -> ModelAnswer:
        if len(self.calls) == self.quota:
            raise ServiceError("rate_limited")
        answer = super().__call__(system_prompt, user_prompt)
        return answer.model_copy(update={"summary": self.summary})


def test_plan_is_thirty_calls_per_model():
    assert len(PLAN) == len(set(PLAN)) == 30


def test_a_second_run_finishes_without_repeating_calls():
    results: list[dict] = []
    first, second = LimitedGenerate(quota=20), LimitedGenerate(quota=100)

    run_model(MODEL, first, DATA, results, lambda: None)
    assert len(results) == 20

    run_model(MODEL, second, DATA, results, lambda: None)
    assert len(second.calls) == 10
    assert len({(r["question"], r["attempt"]) for r in results}) == 30


def test_report_has_consistency_and_cost():
    results: list[dict] = []
    run_model(MODEL, LimitedGenerate(quota=100), DATA, results, lambda: None)

    text = report(results)

    price = MODELS[MODEL]
    cost = (1000 * price["input"] + 200 * price["output"]) / 1000
    assert "| Angka sama di 3 percobaan | 5/5 | - |" in text
    assert "| Lolos guardrails | 30/30 | - |" in text
    assert f"US${cost:.2f}" in text


def test_invented_numbers_are_recorded_not_retried():
    results: list[dict] = []

    run_model(MODEL, LimitedGenerate(quota=100, summary="Naik 99%."), DATA, results, lambda: None)

    assert len(results) == 30
    assert all("99%" in r["problem"] for r in results)
