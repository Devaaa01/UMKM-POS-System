import pytest

pytest.importorskip("fastapi")
pytest.importorskip("httpx")
pytest.importorskip("google.genai")

from fastapi.testclient import TestClient  # noqa: E402

from app import main  # noqa: E402
from app.config import Settings, get_settings  # noqa: E402
from app.errors import ServiceError  # noqa: E402
from tests.helpers import FakeGenerate, load  # noqa: E402

KEY = "test-internal-key"
AUTH = {"X-Internal-Key": KEY}
ENDPOINTS = [("/v1/insight", "insight_request.json"), ("/v1/chat", "chat_request.json")]


@pytest.fixture
def setup():
    """Returns a factory for a client that never reads .env or calls Gemini."""

    def make(generate=None, internal_key=KEY):
        generate = generate or FakeGenerate()
        main.app.dependency_overrides[get_settings] = lambda: Settings(
            "unused", "test-model", 20, internal_key
        )
        main.app.dependency_overrides[main.get_generator] = lambda: generate
        return TestClient(main.app), generate

    main.cache.clear()
    yield make
    main.app.dependency_overrides.clear()


@pytest.mark.parametrize("path, example", ENDPOINTS)
def test_success(setup, path, example):
    client, _ = setup()

    response = client.post(path, json=load(example), headers=AUTH)

    assert response.status_code == 200
    assert response.json()["source"] == "gemini"
    assert response.json()["model"] == "test-model"


@pytest.mark.parametrize("path, example", ENDPOINTS)
@pytest.mark.parametrize("headers", [{}, {"X-Internal-Key": "wrong"}])
def test_missing_or_wrong_key_is_rejected(setup, path, example, headers):
    client, generate = setup()

    response = client.post(path, json=load(example), headers=headers)

    assert response.status_code == 401
    assert response.json()["error"] == "unauthorized"
    assert generate.calls == []


def test_unset_server_key_rejects_everything(setup):
    client, _ = setup(internal_key="")

    response = client.post("/v1/insight", json=load("insight_request.json"), headers=AUTH)

    assert response.status_code == 401


@pytest.mark.parametrize("path, example", ENDPOINTS)
@pytest.mark.parametrize(
    "code, status",
    [
        ("rate_limited", 429),
        ("upstream_invalid_response", 502),
        ("upstream_unavailable", 503),
        ("upstream_timeout", 504),
    ],
)
def test_gemini_failures_return_error_with_fallback(setup, path, example, code, status):
    client, _ = setup(FakeGenerate(ServiceError(code)))

    response = client.post(path, json=load(example), headers=AUTH)

    body = response.json()
    assert response.status_code == status
    assert body["error"] == code
    assert body["message"]
    assert body["fallback"]["source"] == "rule_based"


def test_recommendations(setup):
    client, generate = setup()
    payload = load("recommendation_request.json")

    response = client.post("/v1/recommendations", json=payload, headers=AUTH)

    assert response.status_code == 200
    assert response.json()["strategy"] == "co_occurrence"
    assert response.json()["items"][0]["product_id"] == 19
    assert generate.calls == []


def test_recommendations_need_the_key(setup):
    client, _ = setup()

    response = client.post("/v1/recommendations", json=load("recommendation_request.json"))

    assert response.status_code == 401


def test_invalid_payload_uses_contract_error_format(setup):
    client, _ = setup()
    payload = load("insight_request.json") | {"customer_note": "Sambal pisah"}

    response = client.post("/v1/insight", json=payload, headers=AUTH)

    assert response.status_code == 422
    assert set(response.json()) == {"error", "message"}
    assert response.json()["error"] == "invalid_request"
