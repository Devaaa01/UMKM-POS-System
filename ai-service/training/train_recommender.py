"""Cleans the DS sales data, compares recommenders and saves the chosen model.

Run from ai-service/ (<data> is the DS folder that holds raw/ and reference/):
    python -m training.train_recommender --data <data>
"""

import argparse
import csv
import re
from collections import Counter
from collections.abc import Callable
from pathlib import Path

from app.recommender import SCORINGS, Recommender

ROOT = Path(__file__).resolve().parents[1]
MODEL_PATH = ROOT / "models" / "recommender.json"
REPORT_PATH = ROOT / "docs" / "EVAL_RECOMMENDER.md"

# Split by time so the model is always judged on orders newer than those it learned from.
VALIDATION_MONTH = "202610"  # chooses the scoring
TEST_MONTH = "202611"  # touched only for the final numbers
STAT_LABELS = {
    "orders_raw": "Baris pesanan mentah",
    "duplicate_orders": "Pesanan duplikat dibuang",
    "cancelled_orders": "Pesanan batal atau void dibuang",
    "items_raw": "Baris item mentah",
    "duplicate_items": "Item duplikat dibuang",
    "product_from_id_only": "Nama menu rusak, produk diambil dari id",
    "product_from_name": "Id produk salah atau kosong, diambil dari nama",
    "unresolved_items": "Item tidak bisa dikenali",
    "valid_orders": "Pesanan valid untuk model",
}


def iso(date: str) -> str:
    return f"{date[:4]}-{date[4:6]}-{date[6:]}"


def read_csv(path: Path) -> list[dict]:
    with path.open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def unique_by_id(rows: list[dict]) -> list[dict]:
    return list({row["id"]: row for row in rows}.values())


def name_key(name: str) -> str:
    """Ignores case, spacing and punctuation: ' AYAM  + NASI ' matches 'Ayam + Nasi'."""
    return re.sub(r"[^a-z0-9]", "", name.lower())


def load_baskets(data_dir: Path) -> tuple[list[tuple[str, set[int]]], dict[str, int]]:
    """Returns (order date as YYYYMMDD, product ids) per valid order, plus cleaning counts."""
    products = read_csv(data_dir / "reference" / "products.csv")
    ids_by_name = {name_key(p["name"]): int(p["id"]) for p in products}
    valid_ids = set(ids_by_name.values())

    orders_raw = read_csv(data_dir / "raw" / "orders_raw.csv")
    items_raw = read_csv(data_dir / "raw" / "order_items_raw.csv")
    transactions = unique_by_id(read_csv(data_dir / "raw" / "transactions_raw.csv"))
    orders, items = unique_by_id(orders_raw), unique_by_id(items_raw)

    cancelled = {o["id"] for o in orders if o["status"].strip().lower() == "cancelled"}
    cancelled |= {t["id"].replace("TX-", "Q-", 1) for t in transactions if t["is_voided"] == "1"}

    stats = Counter(
        orders_raw=len(orders_raw),
        duplicate_orders=len(orders_raw) - len(orders),
        cancelled_orders=len(cancelled),
        items_raw=len(items_raw),
        duplicate_items=len(items_raw) - len(items),
        product_from_id_only=0,
        product_from_name=0,
        unresolved_items=0,
    )

    baskets: dict[str, set[int]] = {}
    for item in items:
        # A readable name wins over the id; a misspelled name falls back to the id.
        raw_id = int(item["product_id"]) if item["product_id"].isdigit() else None
        product_id = ids_by_name.get(name_key(item["product_name"]))
        if product_id is None:
            product_id = raw_id if raw_id in valid_ids else None
            stats["product_from_id_only"] += product_id is not None
        elif product_id != raw_id:
            stats["product_from_name"] += 1
        if product_id is None:
            stats["unresolved_items"] += 1
            continue
        # Quantity is not used: recommendations only need to know the product was ordered.
        if item["order_id"] not in cancelled:
            baskets.setdefault(item["order_id"], set()).add(product_id)

    stats["valid_orders"] = len(baskets)
    # The order id is Q-SYN-YYYYMMDD-NNN; its date is clean, unlike created_at.
    return sorted((order_id[6:14], basket) for order_id, basket in baskets.items()), dict(stats)


def evaluate(recommend: Callable, baskets: list[set[int]]) -> dict[str, float]:
    """Leave one product out of each order and see whether it is recommended back."""
    trials, hits_at_1, hits_at_3 = 0, 0, 0
    for basket in baskets:
        if len(basket) < 2:
            continue
        for hidden in sorted(basket):
            ranked = [product_id for product_id, _ in recommend(basket - {hidden}, 3)]
            trials += 1
            hits_at_1 += hidden in ranked[:1]
            hits_at_3 += hidden in ranked
    return {
        "trials": trials,
        "precision_at_1": hits_at_1 / trials,
        "precision_at_3": hits_at_3 / trials / 3,
        "hit_rate_at_3": hits_at_3 / trials,
    }


def compare(train: list[set[int]], held_out: list[set[int]]) -> dict[str, dict]:
    results = {"popularity (baseline)": evaluate(Recommender.fit(train).popularity, held_out)}
    for scoring in SCORINGS:
        results[scoring] = evaluate(Recommender.fit(train, scoring).co_occurrence, held_out)
    return results


def table(results: dict[str, dict]) -> list[str]:
    lines = [
        "| Metode | precision@1 | precision@3 | hit rate@3 |",
        "| --- | ---: | ---: | ---: |",
    ]
    for name, r in results.items():
        lines.append(
            f"| {name} | {r['precision_at_1']:.1%} | {r['precision_at_3']:.1%} "
            f"| {r['hit_rate_at_3']:.1%} |"
        )
    return lines


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, required=True, help="DS data folder")
    data_dir = parser.parse_args().data

    dated, stats = load_baskets(data_dir)
    before_validation = [b for date, b in dated if date[:6] < VALIDATION_MONTH]
    validation = [b for date, b in dated if date[:6] == VALIDATION_MONTH]
    before_test = [b for date, b in dated if date[:6] < TEST_MONTH]
    test = [b for date, b in dated if date[:6] == TEST_MONTH]

    validation_results = compare(before_validation, validation)
    chosen = max(SCORINGS, key=lambda s: validation_results[s]["precision_at_3"])
    test_results = compare(before_test, test)

    # Evaluation is done, so the served model learns from every valid order.
    MODEL_PATH.parent.mkdir(exist_ok=True)
    Recommender.fit([b for _, b in dated], chosen).save(
        MODEL_PATH, first_date=iso(dated[0][0]), last_date=iso(dated[-1][0])
    )

    report = [
        "# Evaluasi model rekomendasi menu",
        "",
        "Dibuat oleh `training/train_recommender.py`. Data **sintetis** dari tim DS, "
        f"{iso(dated[0][0])} sampai {iso(dated[-1][0])}.",
        "",
        "## Pembersihan data",
        "",
        "| Langkah | Jumlah |",
        "| --- | ---: |",
        *[f"| {label} | {stats[key]} |" for key, label in STAT_LABELS.items()],
        "",
        "Jumlah (`quantity`) tidak dipakai: model hanya perlu tahu produk apa yang dipesan.",
        "",
        "## Cara uji",
        "",
        "Satu produk disembunyikan dari sebuah pesanan, lalu model menebaknya dari produk lain "
        "(hanya pesanan dengan minimal 2 produk). Karena jawaban benarnya hanya satu, "
        "precision@3 maksimal 33,3%.",
        "",
        f"## Validasi (Oktober, {validation_results[chosen]['trials']} percobaan), "
        "untuk memilih metode",
        "",
        *table(validation_results),
        "",
        f"Dipilih: **{chosen}** (precision@3 tertinggi di antara metode co-occurrence).",
        "",
        f"## Uji akhir (November, {test_results[chosen]['trials']} percobaan)",
        "",
        *table(test_results),
        "",
    ]
    REPORT_PATH.write_text("\n".join(report), encoding="utf-8")
    print("\n".join(report))


if __name__ == "__main__":
    main()
