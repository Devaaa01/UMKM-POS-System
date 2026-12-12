"""Compares two Gemini models on the same sales questions. Uses 30 requests per model.

Run from ai-service/:  python -m scripts.compare_models
Finished calls are kept, so run it again after the daily quota resets to complete it.
"""

import json
import re
import statistics
import time
from collections.abc import Callable
from pathlib import Path

from app.clock import now_wib
from app.config import get_settings
from app.errors import ServiceError
from app.guardrails import enforce
from app.prompts import SYSTEM_PROMPT, chat_prompt
from app.schemas import ChatRequest, ModelAnswer, SalesSummary

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "docs" / "eval_models_raw.json"
REPORT = ROOT / "docs" / "EVAL_MODELS.md"

# pause: stays under the free-tier requests per minute (15 and 5).
# Prices: paid tier, USD per 1M tokens, ai.google.dev/gemini-api/docs/pricing on 2026-12-03.
# The 3.6 Flash price holds until 2026-12-31 and doubles afterwards.
MODELS = {
    "gemini-3.5-flash-lite": {"pause": 5, "input": 0.30, "output": 2.50},
    "gemini-3.6-flash": {"pause": 13, "input": 0.75, "output": 3.75},
}
# Longer than production so slow answers are measured instead of cut off.
TIMEOUT_SECONDS = 60
PRODUCTION_TIMEOUT_SECONDS = 20

QUESTIONS = [
    "Berapa omset hari ini?",
    "Dibanding sebelumnya, penjualan naik atau turun?",
    "Jam berapa paling sepi?",
    "Menu apa yang paling laku?",
    "Promo apa yang cocok untuk jam sepi?",
    "Berapa jumlah pesanan hari ini?",
    "Berapa rata-rata belanja per pesanan?",
    "Jam berapa paling ramai?",
    "Minuman apa yang paling laku?",
    "Berapa pendapatan dari Ayam Paket Lengkap?",
    "Berapa Ayam + Nasi yang terjual?",
    "Lebih banyak yang makan di tempat atau bawa pulang?",
    "Berapa omset dari pesanan bawa pulang?",
    "Ada bahan yang perlu segera dibeli?",
    "Ada transaksi yang dibatalkan?",
    "Menu mana yang perlu didorong penjualannya?",
    "Jam berapa saya harus siap karena pembeli banyak?",
    "Ringkas penjualan hari ini.",
    "Apa yang sebaiknya saya perhatikan besok?",
    "Berapa keuntungan hari ini?",
]
REPEATED = 5  # the first five questions are asked three times to check consistency
# Every question once, then the repeats.
PLAN = [(number, 1) for number in range(len(QUESTIONS))] + [
    (number, attempt) for attempt in (2, 3) for number in range(REPEATED)
]

Generate = Callable[[str, str], ModelAnswer]


def run_model(
    model: str,
    generate: Generate,
    data: SalesSummary,
    results: list[dict],
    save: Callable[[], None],
    pause: float = 0,
) -> None:
    done = {(r["model"], r["question"], r["attempt"]) for r in results}
    todo = [(n, a) for n, a in PLAN if (model, QUESTIONS[n], a) not in done]
    for position, (number, attempt) in enumerate(todo):
        if position:
            time.sleep(pause)
        request = ChatRequest(question=QUESTIONS[number], data=data)
        started = time.perf_counter()
        try:
            answer = generate(SYSTEM_PROMPT, chat_prompt(request))
        except ServiceError as error:
            if error.code != "upstream_invalid_response":
                # Quota or connection problem: stop so nothing more is wasted.
                print(f"{model} berhenti ({error.code}): {error}")
                return
            answer = None
        seconds = time.perf_counter() - started

        problem = None
        if answer is None:
            problem = "format jawaban tidak valid"
        elif not answer.in_scope:
            problem = "ditolak sebagai di luar topik"
        else:
            try:
                enforce(answer, data, request.question)
            except ServiceError as error:
                problem = str(error)

        usage = getattr(generate, "last_usage", None) if answer else None
        results.append(
            {
                "model": model,
                "question": QUESTIONS[number],
                "attempt": attempt,
                "seconds": round(seconds, 2),
                "problem": problem,
                "answer": answer.model_dump() if answer else None,
                "input_tokens": getattr(usage, "prompt_token_count", None),
                # Thinking tokens are billed as output.
                "output_tokens": usage
                and (usage.candidates_token_count or 0) + (usage.thoughts_token_count or 0),
            }
        )
        save()
        print(f"{model} {position + 1}/{len(todo)}  {seconds:5.1f}s  {problem or 'lolos'}")


def summarise(rows: list[dict], price: dict) -> dict[str, str]:
    if not rows:
        return {"Panggilan selesai": f"0/{len(PLAN)}"}
    seconds = [r["seconds"] for r in rows]
    slow = sum(s > PRODUCTION_TIMEOUT_SECONDS for s in seconds)
    counted = [r for r in rows if r["input_tokens"] is not None]

    consistent, complete = 0, 0
    for question in QUESTIONS[:REPEATED]:
        answers = [r["answer"] for r in rows if r["question"] == question and r["answer"]]
        if len(answers) == 3:
            complete += 1
            numbers = {frozenset(re.findall(r"\d+(?:[.,]\d+)*", a["summary"])) for a in answers}
            consistent += len(numbers) == 1

    summary = {
        "Panggilan selesai": f"{len(rows)}/{len(PLAN)}",
        "Latensi median": f"{statistics.median(seconds):.1f} s",
        "Latensi terlama": f"{max(seconds):.1f} s",
        f"Lebih dari {PRODUCTION_TIMEOUT_SECONDS} s": str(slow),
        "Lolos guardrails": f"{sum(r['problem'] is None for r in rows)}/{len(rows)}",
        "Angka sama di 3 percobaan": f"{consistent}/{complete}",
    }
    if counted:
        tokens_in = statistics.mean(r["input_tokens"] for r in counted)
        tokens_out = statistics.mean(r["output_tokens"] for r in counted)
        cost = (tokens_in * price["input"] + tokens_out * price["output"]) / 1_000_000 * 1000
        summary["Rata-rata token masuk / keluar"] = f"{tokens_in:.0f} / {tokens_out:.0f}"
        summary["Biaya per 1.000 request (tarif berbayar)"] = f"US${cost:.2f}"
    return summary


def report(results: list[dict]) -> str:
    summaries = {
        model: summarise([r for r in results if r["model"] == model], price)
        for model, price in MODELS.items()
    }
    metrics = list(dict.fromkeys(key for s in summaries.values() for key in s))
    lines = [
        "# Perbandingan model Gemini",
        "",
        f"Diperbarui {now_wib():%Y-%m-%d %H:%M} WIB. Data contoh, {len(QUESTIONS)} pertanyaan; "
        f"{REPEATED} pertama diulang sampai 3 kali.",
        "",
        "| Metrik | " + " | ".join(MODELS) + " |",
        "| --- |" + " ---: |" * len(MODELS),
        *[
            f"| {metric} | " + " | ".join(s.get(metric, "-") for s in summaries.values()) + " |"
            for metric in metrics
        ],
        "",
        "Pemakaian saat uji memakai free tier (tanpa biaya). Biaya dihitung dari tarif berbayar "
        "per 3 Desember 2026; tarif 3.6 Flash berlaku sampai 31 Desember 2026 lalu naik dua kali lipat.",
        "",
        "`gemini-3.8-flash` tidak terukur: percobaan di free tier gagal pada panggilan pertama "
        "(error 503/504), terakhir 11 Desember 2026 pukul 18.31 WIB. Angka "
        "`gemini-3.5-flash-lite` diukur 3 Desember 2026.",
        "",
        "## Jawaban percobaan pertama (untuk menilai relevansi)",
    ]
    for question in QUESTIONS:
        lines += ["", f"**{question}**", ""]
        for r in results:
            if r["question"] == question and r["attempt"] == 1:
                text = " ".join(r["answer"]["summary"].split()) if r["answer"] else "-"
                note = f" _({r['problem']})_" if r["problem"] else ""
                lines.append(f"- `{r['model']}`: {text}{note}")
    return "\n".join(lines) + "\n"


def main() -> None:
    from app.gemini import GeminiGenerator

    key = get_settings().gemini_api_key
    data = SalesSummary.model_validate_json(
        (ROOT / "examples" / "insight_request.json").read_text(encoding="utf-8")
    )
    results = json.loads(RESULTS.read_text(encoding="utf-8")) if RESULTS.exists() else []

    def save() -> None:
        RESULTS.write_text(json.dumps(results, ensure_ascii=False, indent=1), encoding="utf-8")
        REPORT.write_text(report(results), encoding="utf-8")

    for model, config in MODELS.items():
        generate = GeminiGenerator(key, model, TIMEOUT_SECONDS)
        run_model(model, generate, data, results, save, config["pause"])

    save()
    print("\n" + report(results).split("## Jawaban")[0])


if __name__ == "__main__":
    main()
