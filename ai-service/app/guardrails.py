"""Checks applied to every model answer before it reaches the user."""

import re

from app.errors import ServiceError
from app.prompts import REFUSAL
from app.schemas import ModelAnswer, SalesSummary

# Digits with Indonesian separators, plus an optional unit that changes their meaning.
NUMBER = re.compile(r"(\d+(?:[.,]\d+)*)(\s*(?:%|persen\b|ribu\b|rb\b|juta\b|jt\b))?", re.IGNORECASE)
MULTIPLIERS = {"ribu": 1_000, "rb": 1_000, "juta": 1_000_000, "jt": 1_000_000}


def enforce(answer: ModelAnswer, data: SalesSummary, question: str = "") -> ModelAnswer:
    if not answer.in_scope:
        # A fixed refusal, so nothing off-topic can slip through next to it.
        return ModelAnswer(
            summary=REFUSAL,
            highlights=[],
            recommendations=[],
            spoken_summary=REFUSAL,
            in_scope=False,
        )
    unknown = unknown_numbers(answer, data, question)
    if unknown:
        raise ServiceError(
            "upstream_invalid_response", f"Numbers not in the payload: {', '.join(unknown)}"
        )
    return answer


def unknown_numbers(answer: ModelAnswer, data: SalesSummary, question: str = "") -> list[str]:
    """Numbers written in the answer that appear neither in the data nor in the question.

    This proves a number exists, not that the model attached it to the right thing,
    and it does not read numbers spelled out as words.
    """
    allowed = {number for _, number in _numbers(question)}
    allowed |= {number for text in _leaves(data.model_dump()) for _, number in _numbers(text)}

    texts = [answer.summary, answer.spoken_summary, *answer.highlights, *answer.recommendations]
    return [
        written
        for text in texts
        # Drop list numbering such as "1. " before checking.
        for written, number in _numbers(re.sub(r"^\s*\d+[.)]\s+", "", text))
        if number not in allowed
    ]


def _leaves(value):
    if isinstance(value, dict):
        value = list(value.values())
    if isinstance(value, list):
        for item in value:
            yield from _leaves(item)
    elif isinstance(value, int):
        yield str(abs(value))
    elif isinstance(value, str):
        yield value  # menu names such as "Vit Botol 550ml", period "7days"


def _numbers(text: str):
    """Yields (as written, (value, is_percentage)) for every number in the text."""
    text = re.sub(r"(?<=\d):00\b", "", text)  # 15:00 means hour 15
    for match in NUMBER.finditer(text):
        digits, unit = match.group(1), (match.group(2) or "").strip().lower()
        if re.fullmatch(r"\d{1,3}(\.\d{3})+(,\d+)?", digits):  # 1.250.000
            digits = digits.replace(".", "")
        elif re.fullmatch(r"\d{1,3}(,\d{3}){2,}", digits):  # 1,250,000
            digits = digits.replace(",", "")
        try:
            value = round(float(digits.replace(",", ".")) * MULTIPLIERS.get(unit, 1), 3)
        except ValueError:  # e.g. a date such as 01.12.2026
            value = None
        yield match.group(0), (value, unit in ("%", "persen"))
