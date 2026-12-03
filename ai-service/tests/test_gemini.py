from types import SimpleNamespace

import pytest

pytest.importorskip("google.genai")
httpx2 = pytest.importorskip("httpx2")

from google.genai import errors  # noqa: E402

from app.errors import ServiceError  # noqa: E402
from app.gemini import GeminiGenerator  # noqa: E402

VALID_JSON = (
    '{"summary":"s","highlights":[],"recommendations":[],"spoken_summary":"s","in_scope":true}'
)


def generator_returning(result) -> GeminiGenerator:
    generator = GeminiGenerator("fake-key", "test-model", 20)

    def generate_content(**kwargs):
        if isinstance(result, Exception):
            raise result
        return SimpleNamespace(text=result)

    generator.client = SimpleNamespace(models=SimpleNamespace(generate_content=generate_content))
    return generator


def api_error(status: int) -> errors.APIError:
    return errors.APIError(status, {"error": {"code": status, "message": "x", "status": "X"}})


def test_valid_json_is_parsed():
    assert generator_returning(VALID_JSON)("system", "user").summary == "s"


@pytest.mark.parametrize(
    "result, code",
    [
        (api_error(429), "rate_limited"),
        (api_error(504), "upstream_timeout"),
        (api_error(500), "upstream_unavailable"),
        (httpx2.ReadTimeout("slow"), "upstream_timeout"),
        (httpx2.ConnectError("offline"), "upstream_unavailable"),
        (errors.UnknownApiResponseError("bad"), "upstream_invalid_response"),
        ("not json", "upstream_invalid_response"),
        (None, "upstream_invalid_response"),
    ],
)
def test_failures_map_to_contract_codes(result, code):
    with pytest.raises(ServiceError) as caught:
        generator_returning(result)("system", "user")

    assert caught.value.code == code


def test_missing_api_key_is_reported_as_unavailable():
    with pytest.raises(ServiceError) as caught:
        GeminiGenerator("", "test-model", 20)("system", "user")

    assert caught.value.code == "upstream_unavailable"
