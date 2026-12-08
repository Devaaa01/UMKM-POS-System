"""Reproducible analytics for the synthetic POS history. Inputs are read-only."""
from pathlib import Path
import argparse
from decimal import Decimal, ROUND_HALF_UP
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
TABLE_COLUMNS = {
    'orders': 'id order_number order_type total payment_method status customer_note created_at completed_at'.split(),
    'order_items': 'id order_id product_id product_name product_price quantity note'.split(),
    'transactions': 'id order_number order_type total payment_method cash_received change_amount is_voided void_reason voided_at customer_note created_at'.split(),
}
MAIN = {'ayam', 'nila', 'lele'}

def require(condition, message):
    if not bool(condition):
        raise ValueError(message)

def read_clean(root=ROOT):
    root = Path(root)
    frames = {}
    for table, columns in TABLE_COLUMNS.items():
        df = pd.read_csv(root / 'data' / 'processed' / f'{table}_clean.csv', encoding='utf-8-sig', dtype=str, keep_default_na=False)
        require(list(df.columns) == columns, f'Unexpected columns: {table}')
        require(df.id.ne('').all() and df.id.is_unique, f'Invalid/duplicate ID: {table}')
        frames[table] = df
    products = pd.read_csv(root / 'data/reference/products.csv', encoding='utf-8-sig')
    require(products.id.is_unique, 'Duplicate catalog IDs')
    return frames, products

def prepare(root=ROOT):
    frames, products = read_clean(root)
    o, i, t = [frames[k].copy() for k in ('orders', 'order_items', 'transactions')]
    for df, cols in [(o,['order_number','total']), (i,['id','product_id','product_price','quantity']), (t,['order_number','total','cash_received','change_amount','is_voided'])]:
        for col in cols:
            require(df[col].str.fullmatch(r'\d+').all(), f'Invalid nonnegative integer: {col}')
            df[col] = df[col].astype('int64')
    for df in (o,t):
        require(df.order_number.gt(0).all() & df.total.ge(0).all(), 'Invalid order number or total')
        df['timestamp'] = pd.to_datetime(df.created_at, format='%Y-%m-%d %H:%M:%S', errors='raise')
        df['date'] = df.timestamp.dt.normalize()
        require(not df.duplicated(['date','order_number']).any(), 'Duplicate logical order key')
        require(df.payment_method.isin(['cash','qris']).all() and df.order_type.isin(['dine_in','takeaway']).all(), 'Invalid order/payment type')
    require(t.is_voided.isin([0,1]).all(), 'Invalid void flag')
    require(t.cash_received.ge(t.total).all() and (t.cash_received-t.total).eq(t.change_amount).all(), 'Invalid payment arithmetic')
    require(t.loc[t.payment_method.eq('qris'), 'change_amount'].eq(0).all(), 'Invalid QRIS change')
    require(i.quantity.gt(0).all() and i.product_price.ge(0).all(), 'Invalid quantity or price')
    require(i.id.is_unique and i.order_id.isin(o.id).all(), 'Invalid item ID / orphan item')
    link = t.merge(o[['id','date','order_number','total','order_type','payment_method','status']], on=['date','order_number'], how='outer', suffixes=('','_order'), validate='one_to_one', indicator=True)
    require(link._merge.eq('both').all(), 'Unmatched order/transaction')
    for col in ['total','order_type','payment_method']:
        require(link[col].eq(link[f'{col}_order']).all(), f'Order/transaction mismatch: {col}')
    require(link.status.eq(link.is_voided.map({0:'completed',1:'cancelled'})).all(), 'Status/void mismatch')
    items = i.merge(products[['id','name','category','price']], left_on='product_id', right_on='id', suffixes=('','_catalog'), how='left', validate='many_to_one', indicator=True)
    require(items._merge.eq('both').all(), 'Unknown product')
    require(items.product_name.eq(items.name).all() and items.product_price.eq(items.price).all(), 'Product name/price mismatch')
    items['revenue'] = items.product_price * items.quantity
    totals = items.groupby('order_id').revenue.sum()
    require(o.id.isin(totals.index).all() and o.set_index('id').total.eq(totals).all(), 'Item total mismatch')
    items['main_portions'] = items.quantity.where(items.category.isin(MAIN), 0)
    item_totals = items.groupby('order_id').agg(portions_sold=('quantity','sum'), main_portions=('main_portions','sum'))
    link = link.merge(item_totals, left_on='id_order', right_index=True, validate='one_to_one')
    valid = link.loc[link.is_voided.eq(0)].copy()
    valid_items = items.merge(valid[['id_order','date','timestamp']], left_on='order_id', right_on='id_order', validate='many_to_one')
    return frames, products, valid, valid_items

def round_rupiah(value):
    return int(Decimal(str(value)).quantize(Decimal('1'), rounding=ROUND_HALF_UP))

def kpi(valid):
    n = len(valid)
    revenue = int(valid.total.sum())
    return {'total_omset':revenue, 'order_count':n, 'portions_sold':int(valid.portions_sold.sum()), 'main_portions':int(valid.main_portions.sum()), 'avg_order':round_rupiah(Decimal(revenue)/n) if n else 0}

def select(valid, start, end):
    start, end = pd.Timestamp(start).normalize(), pd.Timestamp(end).normalize()
    require(start <= end, 'start must be <= end')
    return valid.loc[valid.date.between(start,end)].copy()

def grouped(valid, key):
    out = valid.groupby(key).agg(total_omset=('total','sum'), order_count=('id','size'), portions_sold=('portions_sold','sum'), main_portions=('main_portions','sum'))
    return out

def finish(group):
    group = group.fillna(0).astype('int64')
    group['avg_order'] = [round_rupiah(Decimal(int(r))/int(n)) if n else 0 for r,n in zip(group.total_omset,group.order_count)]
    return group

def peak_hours(valid):
    return finish(grouped(valid.assign(hour=valid.timestamp.dt.hour),'hour').reindex(range(24), fill_value=0)).rename_axis('hour').reset_index()

def build_outputs(root=ROOT, start=None, end=None):
    frames, _, valid_all, items_all = prepare(root)
    # Coverage is based on all transactions, including voids, not only successful sales.
    coverage = pd.to_datetime(frames['transactions'].created_at, format='%Y-%m-%d %H:%M:%S')
    start = pd.Timestamp(start or coverage.min()).normalize()
    end = pd.Timestamp(end or coverage.max()).normalize()
    valid = select(valid_all,start,end)
    items = items_all.loc[items_all.date.between(start,end)]
    days = pd.date_range(start,end,freq='D',name='date')
    daily = finish(grouped(valid,'date').reindex(days, fill_value=0)).reset_index()
    daily['has_valid_sales'] = daily.order_count.gt(0)
    monthly = finish(grouped(valid.assign(month=valid.date.dt.to_period('M').astype(str)), 'month').reindex(pd.period_range(start,end,freq='M').astype(str),fill_value=0)).rename_axis('month').reset_index()
    hourly = peak_hours(valid)
    weekday = finish(grouped(valid.assign(weekday=valid.date.dt.dayofweek),'weekday').reindex(range(7),fill_value=0)).rename_axis('weekday').reset_index()
    weekday['calendar_days'] = [(days.dayofweek==d).sum() for d in range(7)]
    weekday['avg_daily_orders'] = (weekday.order_count/weekday.calendar_days.replace(0,float('nan'))).fillna(0).round(2)
    product = items.groupby(['product_id','product_name','category'],as_index=False).agg(quantity=('quantity','sum'),revenue=('revenue','sum')).sort_values(['quantity','product_id'],ascending=[False,True])
    payment = finish(grouped(valid,'payment_method')).reset_index()
    channel = finish(grouped(valid,'order_type')).reset_index()
    summary = pd.DataFrame([{'start_date':start.date().isoformat(),'end_date':end.date().isoformat(),'calendar_days':len(days),'days_with_valid_sales':int(daily.has_valid_sales.sum()),**kpi(valid)}])
    assert int(daily.total_omset.sum()) == int(monthly.total_omset.sum()) == int(hourly.total_omset.sum()) == int(product.revenue.sum()) == kpi(valid)['total_omset']
    assert int(hourly.order_count.sum()) == len(valid)
    return {'kpi_summary':summary,'daily_sales':daily,'monthly_sales':monthly,'peak_hours':hourly,'weekday_sales':weekday,'product_sales':product,'payment_sales':payment,'channel_sales':channel}

def export_outputs(outputs, destination):
    destination = Path(destination)
    destination.mkdir(parents=True,exist_ok=True)
    for name, df in outputs.items():
        df.to_csv(destination / f'{name}.csv', index=False, encoding='utf-8-sig')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--start'); parser.add_argument('--end')
    parser.add_argument('--output', type=Path, default=ROOT/'data-science/analysis_outputs')
    args = parser.parse_args()
    if (args.start or args.end) and args.output == ROOT/'data-science/analysis_outputs':
        parser.error('Use a separate --output for custom date filters')
    results = build_outputs(start=args.start,end=args.end)
    export_outputs(results,args.output)
    print(results['kpi_summary'].to_string(index=False))
