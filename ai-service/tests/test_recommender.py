from pathlib import Path

import pytest

from app.recommender import SCORINGS, Recommender
from app.schemas import RecommendationRequest
from app.service import recommend_products
from training.train_recommender import evaluate, load_baskets

MODEL_PATH = Path(__file__).resolve().parents[1] / "models" / "recommender.json"
# Product 1 goes with 2; product 3 is popular but unrelated.
BASKETS = [{1, 2}, {1, 2}, {1, 2}, {3}, {3}, {3}, {3}, {3, 4}]


@pytest.mark.parametrize("scoring", SCORINGS)
def test_co_occurrence_beats_popularity_for_a_clear_pair(scoring):
    model = Recommender.fit(BASKETS, scoring)

    assert model.co_occurrence({1}, 3)[0][0] == 2
    assert model.popularity({1}, 3)[0][0] == 3


def test_products_in_the_cart_are_not_recommended():
    _, items = Recommender.fit(BASKETS).recommend({1, 3}, 5)

    assert {1, 3}.isdisjoint(product_id for product_id, _ in items)


def test_unknown_product_falls_back_to_popularity():
    strategy, items = Recommender.fit(BASKETS).recommend({999}, 2)

    assert strategy == "popularity"
    assert items[0][0] == 3


def test_save_and_load_give_the_same_recommendations(tmp_path):
    model = Recommender.fit(BASKETS, "cosine")
    model.save(tmp_path / "model.json")

    loaded = Recommender.load(tmp_path / "model.json")

    assert loaded.recommend({1}, 3) == model.recommend({1}, 3)


def test_evaluation_counts_hidden_products_found():
    result = evaluate(Recommender.fit(BASKETS).co_occurrence, [{1, 2}, {3}])

    assert result["trials"] == 2  # single-product orders cannot be tested
    assert result["precision_at_1"] == 1
    assert result["precision_at_3"] == pytest.approx(1 / 3)


def test_trained_model_suggests_rice_with_plain_chicken():
    request = RecommendationRequest(product_ids=[4], limit=3)

    response = recommend_products(request, Recommender.load(MODEL_PATH))

    assert response.strategy == "co_occurrence"
    assert response.items[0].product_id == 19
    assert len(response.items) == 3


def write(path: Path, header: str, *rows: str) -> None:
    path.parent.mkdir(exist_ok=True)
    path.write_text("\n".join([header, *rows]) + "\n", encoding="utf-8-sig")


def test_cleaning_handles_duplicates_cancellations_and_typos(tmp_path):
    write(tmp_path / "reference" / "products.csv", "id,name", "1,Ayam + Nasi", "2,Tahu")
    write(
        tmp_path / "raw" / "orders_raw.csv",
        "id,status",
        "Q-SYN-20260601-001,completed",
        "Q-SYN-20260601-001,completed",
        "Q-SYN-20260601-002, Cancelled ",
        "Q-SYN-20260601-003,Selesai",
    )
    write(
        tmp_path / "raw" / "transactions_raw.csv",
        "id,is_voided",
        "TX-SYN-20260601-003,1",
    )
    write(
        tmp_path / "raw" / "order_items_raw.csv",
        "id,order_id,product_id,product_name",
        "10,Q-SYN-20260601-001,N/A, AYAM  + NASI ",  # id missing, name readable
        "11,Q-SYN-20260601-001,2,Tau",  # misspelled name, id usable
        "11,Q-SYN-20260601-001,2,Tau",  # duplicate row
        "12,Q-SYN-20260601-002,2,Tahu",
        "13,Q-SYN-20260601-003,2,Tahu",
    )

    baskets, stats = load_baskets(tmp_path)

    assert baskets == [("20260601", {1, 2})]
    assert stats["duplicate_orders"] == stats["duplicate_items"] == 1
    assert stats["cancelled_orders"] == 2
    assert stats["unresolved_items"] == 0
