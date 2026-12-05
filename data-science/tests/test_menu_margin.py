import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from menu_margin_analysis import ROOT, build_menu_outputs, category_margin, read_hpp
import pandas as pd

HEADER = 'category,hpp_pct_low,hpp_pct_base,hpp_pct_high,note\n'


class MenuMarginTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.out = build_menu_outputs()

    def test_totals_match_sales_snapshot(self):
        for name in ('best_sellers', 'category_margin_assumed'):
            self.assertEqual(int(self.out[name].revenue.sum()), 215892000, name)
            self.assertEqual(int(self.out[name].quantity.sum()), 18822, name)

    def test_ranking_is_ordered(self):
        ranking = self.out['best_sellers']
        self.assertEqual(len(ranking), 24)
        self.assertTrue(ranking.quantity.is_monotonic_decreasing)
        self.assertTrue(ranking.months_in_top5.between(0, 6).all())

    def test_margin_arithmetic(self):
        items = pd.DataFrame({'category': ['ayam', 'minuman'], 'quantity': [1, 2], 'revenue': [20000, 10000]})
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'hpp.csv'
            path.write_text(HEADER + 'ayam,40,50,60,x\nminuman,20,30,40,x\n', encoding='utf-8')
            result = category_margin(items, read_hpp(path, items.category)).set_index('category')
        self.assertEqual(int(result.loc['ayam', 'assumed_margin_base']), 10000)
        self.assertEqual(int(result.loc['ayam', 'assumed_margin_min']), 8000)
        self.assertEqual(int(result.loc['minuman', 'assumed_margin_max']), 8000)
        # ayam (8000..12000) and minuman (6000..8000) only touch, so ayam stays first
        self.assertEqual(result.loc['ayam', ['margin_rank_best', 'margin_rank_worst']].tolist(), [1, 1])

    def test_rank_range_contains_base_rank(self):
        margin = self.out['category_margin_assumed']
        self.assertTrue((margin.margin_rank_best <= margin.margin_rank_base).all())
        self.assertTrue((margin.margin_rank_base <= margin.margin_rank_worst).all())

    def test_bad_assumption_is_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'hpp.csv'
            for body in ('ayam,50,40,60,x\n', 'ayam,40,50,100,x\n', 'nila,40,50,60,x\n'):
                path.write_text(HEADER + body, encoding='utf-8')
                with self.assertRaises(ValueError):
                    read_hpp(path, ['ayam'])

    def test_supporting_metrics(self):
        attach = self.out['drink_attach'].iloc[0]
        self.assertLessEqual(attach.without_any_drink, attach.orders_with_main_dish)
        usage = self.out['ingredient_daily_usage']
        self.assertTrue((usage.p90_per_day <= usage.max_per_day).all())


if __name__ == '__main__':
    unittest.main()
