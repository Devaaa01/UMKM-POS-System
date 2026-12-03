from app.schemas import SalesSummary
from scripts.eval_guardrails import report, run
from tests.helpers import FakeGenerate, load


def test_report_counts_passes_per_group():
    data = SalesSummary.model_validate(load("insight_request.json"))

    # The fake always answers as in scope, so every off-topic question must fail.
    rows = run(FakeGenerate(), "m", data)
    text = report(rows, "m")

    assert "ditolak: 0/10" in text
    assert "dijawab: 5/5" in text
