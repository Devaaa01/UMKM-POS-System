"""Best sellers, margin per category (ASSUMED HPP), drink attach rate and daily ingredient use.

HPP is not recorded anywhere in the POS, so every margin figure here rests on
reference/hpp_assumption.csv. Edit that file and run again to change it.
"""
from pathlib import Path
import argparse
import pandas as pd

from sales_analysis import ROOT, MAIN, prepare, require, round_rupiah, export_outputs

SPECIAL_WITH_DRINK = {1, 5, 9}  # "Paket Special" already includes a bottle of water


def read_hpp(path, categories):
    hpp = pd.read_csv(path, encoding='utf-8-sig').set_index('category')
    require(hpp.index.is_unique and set(categories) <= set(hpp.index), 'HPP assumption must list every category once')
    ordered = hpp.hpp_pct_low.gt(0) & hpp.hpp_pct_low.le(hpp.hpp_pct_base) & hpp.hpp_pct_base.le(hpp.hpp_pct_high) & hpp.hpp_pct_high.lt(100)
    require(ordered.all(), 'HPP must satisfy 0 < low <= base <= high < 100')
    return hpp


def best_sellers(items):
    keys = ['product_id', 'product_name', 'category']
    out = items.groupby(keys, as_index=False).agg(quantity=('quantity', 'sum'), revenue=('revenue', 'sum'))
    out['qty_share_pct'] = (out.quantity / out.quantity.sum() * 100).round(1)
    out['revenue_share_pct'] = (out.revenue / out.revenue.sum() * 100).round(1)
    out['rank_revenue'] = out.revenue.rank(method='min', ascending=False).astype(int)
    out['rank_qty'] = out.quantity.rank(method='min', ascending=False).astype(int)
    # In how many months was the menu among the five most ordered?
    month = items.date.dt.to_period('M')
    monthly = items.groupby([month.rename('month'), 'product_id']).quantity.sum()
    top5 = monthly.groupby(level='month').rank(method='min', ascending=False).le(5)
    out['months_in_top5'] = out.product_id.map(top5.groupby(level='product_id').sum()).fillna(0).astype(int)
    out['months_total'] = month.nunique()
    return out.sort_values(['rank_qty', 'product_id']).reset_index(drop=True)


def category_margin(items, hpp):
    out = items.groupby('category', as_index=False).agg(quantity=('quantity', 'sum'), revenue=('revenue', 'sum'))
    for level in ('low', 'base', 'high'):
        out[f'assumed_hpp_pct_{level}'] = out.category.map(hpp[f'hpp_pct_{level}'])
    margin = lambda pct: [r - round_rupiah(r * p / 100) for r, p in zip(out.revenue, out[pct])]
    out['assumed_margin_base'] = margin('assumed_hpp_pct_base')
    out['assumed_margin_min'] = margin('assumed_hpp_pct_high')
    out['assumed_margin_max'] = margin('assumed_hpp_pct_low')
    out['margin_share_pct'] = (out.assumed_margin_base / out.assumed_margin_base.sum() * 100).round(1)
    out['margin_rank_base'] = out.assumed_margin_base.rank(method='min', ascending=False).astype(int)
    # Best and worst position when every category moves independently inside its range
    best, worst = [], []
    for i, row in out.iterrows():
        others = out.drop(index=i)
        best.append(1 + int((others.assumed_margin_min > row.assumed_margin_max).sum()))
        worst.append(1 + int((others.assumed_margin_max > row.assumed_margin_min).sum()))
    out['margin_rank_best'], out['margin_rank_worst'] = best, worst
    return out.sort_values('margin_rank_base').reset_index(drop=True)


def drink_attach(items):
    per_order = items.assign(
        main=items.category.isin(MAIN),
        drink=items.category.eq('minuman') | items.product_id.isin(SPECIAL_WITH_DRINK),
    ).groupby('order_id')[['main', 'drink']].any()
    with_main = per_order[per_order.main]
    without = int((~with_main.drink).sum())
    return pd.DataFrame([{
        'orders_with_main_dish': len(with_main),
        'without_any_drink': without,
        'without_any_drink_pct': round(without / len(with_main) * 100, 1) if len(with_main) else 0,
    }])


def ingredient_daily_usage(items, root):
    recipes = pd.read_csv(root / 'data/reference/product_recipes.csv', encoding='utf-8-sig')
    ingredients = pd.read_csv(root / 'data/reference/ingredients.csv', encoding='utf-8-sig')
    used = items[['date', 'product_id', 'quantity']].merge(recipes, on='product_id')
    used['used'] = used.quantity * used.amount
    days = pd.Index(sorted(items.date.unique()), name='date')  # days with sales only
    daily = used.groupby(['date', 'ingredient_id']).used.sum().unstack(fill_value=0).reindex(days, fill_value=0)
    out = pd.DataFrame({
        'avg_per_day': daily.mean().round(1),
        'p90_per_day': daily.quantile(0.9, interpolation='higher').astype(int),
        'max_per_day': daily.max().astype(int),
    }).rename_axis('ingredient_id').reset_index()
    names = ingredients.set_index('id')
    out.insert(1, 'ingredient', out.ingredient_id.map(names['name']))
    out['unit'] = out.ingredient_id.map(names.unit)
    out['initial_stock_in_app'] = out.ingredient_id.map(names.initial_stock)
    return out


def build_menu_outputs(root=ROOT, hpp_path=None):
    root = Path(root)
    _, products, _, items = prepare(root)
    hpp = read_hpp(hpp_path or root / 'data-science/reference/hpp_assumption.csv', products.category)
    return {
        'best_sellers': best_sellers(items),
        'category_margin_assumed': category_margin(items, hpp),
        'drink_attach': drink_attach(items),
        'ingredient_daily_usage': ingredient_daily_usage(items, root),
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--hpp', type=Path, help='another HPP assumption CSV')
    parser.add_argument('--output', type=Path, default=ROOT / 'data-science/analysis_outputs')
    args = parser.parse_args()
    results = build_menu_outputs(hpp_path=args.hpp)
    export_outputs(results, args.output)
    print('Margin figures use ASSUMED HPP, not real cost data.\n')
    for name, frame in results.items():
        print(f'== {name}\n{frame.head(10).to_string(index=False)}\n')
