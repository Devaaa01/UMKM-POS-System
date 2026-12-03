"""Menu recommendation from how often products appear in the same order."""

import json
import math
from collections import Counter
from itertools import combinations
from pathlib import Path

SCORINGS = ("confidence", "cosine", "lift")


class Recommender:
    def __init__(
        self,
        order_count: int,
        item_counts: dict[int, int],
        pair_counts: dict[tuple[int, int], int],
        scoring: str = "confidence",
    ):
        if scoring not in SCORINGS:
            raise ValueError(f"Unknown scoring: {scoring}")
        self.order_count = order_count
        self.item_counts = item_counts
        self.pair_counts = pair_counts
        self.scoring = scoring

    @classmethod
    def fit(cls, baskets: list[set[int]], scoring: str = "confidence") -> "Recommender":
        items = Counter(item for basket in baskets for item in basket)
        pairs = Counter(pair for basket in baskets for pair in combinations(sorted(basket), 2))
        return cls(len(baskets), dict(items), dict(pairs), scoring)

    def popularity(self, cart: set[int], limit: int) -> list[tuple[int, float]]:
        """Baseline: the products found in most orders."""
        scores = {j: n / self.order_count for j, n in self.item_counts.items() if j not in cart}
        return _top(scores, limit)

    def co_occurrence(self, cart: set[int], limit: int) -> list[tuple[int, float]]:
        """Products bought together with the cart, averaged over the cart products."""
        known = [i for i in cart if i in self.item_counts]
        if not known:
            return []
        scores = {
            j: sum(self._score(i, j) for i in known) / len(known)
            for j in self.item_counts
            if j not in cart
        }
        return _top({j: score for j, score in scores.items() if score > 0}, limit)

    def recommend(self, cart: set[int], limit: int) -> tuple[str, list[tuple[int, float]]]:
        """Falls back to popularity when the cart gives no signal, e.g. only new products."""
        items = self.co_occurrence(cart, limit)
        if items:
            return "co_occurrence", items
        return "popularity", self.popularity(cart, limit)

    def _score(self, i: int, j: int) -> float:
        together = self.pair_counts.get((min(i, j), max(i, j)), 0)
        count_i, count_j = self.item_counts[i], self.item_counts[j]
        if self.scoring == "confidence":
            return together / count_i
        if self.scoring == "cosine":
            return together / math.sqrt(count_i * count_j)
        return together * self.order_count / (count_i * count_j)

    def save(self, path: Path, **metadata) -> None:
        model = metadata | {
            "scoring": self.scoring,
            "order_count": self.order_count,
            "item_counts": {str(i): n for i, n in sorted(self.item_counts.items())},
            "pair_counts": {f"{i}-{j}": n for (i, j), n in sorted(self.pair_counts.items())},
        }
        path.write_text(json.dumps(model, indent=1) + "\n", encoding="utf-8")

    @classmethod
    def load(cls, path: Path) -> "Recommender":
        model = json.loads(path.read_text(encoding="utf-8"))
        return cls(
            model["order_count"],
            {int(i): n for i, n in model["item_counts"].items()},
            {tuple(map(int, key.split("-"))): n for key, n in model["pair_counts"].items()},
            model["scoring"],
        )


def _top(scores: dict[int, float], limit: int) -> list[tuple[int, float]]:
    ranked = sorted(scores.items(), key=lambda item: (-item[1], item[0]))
    return [(product_id, round(score, 4)) for product_id, score in ranked[:limit]]
