"""The only module that talks to the Gemini SDK."""

import httpx2
from google import genai
from google.genai import errors, types
from pydantic import ValidationError

from app.errors import ServiceError
from app.schemas import ModelAnswer


class GeminiGenerator:
    def __init__(self, api_key: str, model: str, timeout_seconds: float):
        self.model = model
        self.client = None
        self.last_usage = None  # token counts of the latest call, for evaluation
        if api_key:
            self.client = genai.Client(
                api_key=api_key,
                http_options=types.HttpOptions(
                    # SDK 3.x defaults to v1, reported to reject system_instruction.
                    api_version="v1beta",
                    timeout=int(timeout_seconds * 1000),  # milliseconds
                    # No automatic retries: each one would use up free quota.
                    retry_options=types.HttpRetryOptions(attempts=1),
                ),
            )

    def __call__(self, system_prompt: str, user_prompt: str) -> ModelAnswer:
        if self.client is None:
            raise ServiceError("upstream_unavailable", "GEMINI_API_KEY is not set")
        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    response_mime_type="application/json",
                    response_json_schema=ModelAnswer.model_json_schema(),
                ),
            )
        except errors.APIError as error:
            code = {408: "upstream_timeout", 429: "rate_limited", 504: "upstream_timeout"}.get(
                error.code, "upstream_unavailable"
            )
            raise ServiceError(code, f"Gemini API error {error.code}: {error.message}") from error
        except errors.UnknownApiResponseError as error:
            raise ServiceError("upstream_invalid_response", "Unreadable API response") from error
        except httpx2.TimeoutException as error:
            raise ServiceError("upstream_timeout", "Gemini request timed out") from error
        except httpx2.HTTPError as error:
            raise ServiceError("upstream_unavailable", f"Connection failed: {error}") from error

        self.last_usage = getattr(response, "usage_metadata", None)
        try:
            return ModelAnswer.model_validate_json(response.text or "")
        except ValidationError as error:
            raise ServiceError("upstream_invalid_response", "Unusable model output") from error
