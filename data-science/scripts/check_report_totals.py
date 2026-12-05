"""Check that an exported sales CSV adds up to the same figures as the database.

Reads the SQLite file only (never writes). Export the CSV from Rekap Penjualan,
then run this on the same day with the same period:

    python check_report_totals.py --db <backend/database/pos.sqlite> --csv <export.csv> --period today
"""
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import argparse
import csv
import re
import sqlite3
import sys

WIB = timezone(timedelta(hours=7))
LABELS = {'total_omset': 'Omset (Rp)', 'order_count': 'Transaksi sah', 'portions_sold': 'Unit terjual', 'void_count': 'Transaksi batal'}


def period_start(period, today):
    return {'today': today, '7days': today - timedelta(days=6), 'month': today.replace(day=1)}[period].isoformat()


def from_database(db_path, start):
    # Same rules as TransactionController::getKpi in the backend
    connection = sqlite3.connect(Path(db_path).resolve().as_uri() + '?mode=ro', uri=True)
    try:
        one = lambda sql: connection.execute(sql, (start,)).fetchone()
        valid = '(is_voided = 0 OR is_voided IS NULL)'
        omset, count = one(f'SELECT COALESCE(SUM(total), 0), COUNT(*) FROM transactions WHERE {valid} AND DATE(created_at) >= ?')
        units = one(
            'SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi JOIN orders o ON oi.order_id = o.id '
            'JOIN transactions t ON (t.order_id = o.id OR (t.order_id IS NULL AND t.order_number = o.order_number '
            'AND DATE(t.created_at) = DATE(o.created_at))) '
            'WHERE (t.is_voided = 0 OR t.is_voided IS NULL) AND DATE(t.created_at) >= ?'
        )[0]
        voided = one('SELECT COUNT(*) FROM transactions WHERE is_voided = 1 AND DATE(created_at) >= ?')[0]
    finally:
        connection.close()
    return {'total_omset': omset, 'order_count': count, 'portions_sold': units, 'void_count': voided}


def from_csv(csv_path):
    with open(csv_path, encoding='utf-8-sig', newline='') as handle:
        reader = csv.DictReader(handle)
        missing = {'Status', 'Omset', 'Item Pesanan'} - set(reader.fieldnames or [])
        if missing:
            raise ValueError(f'CSV tidak punya kolom {sorted(missing)}. Pakai file asli hasil ekspor versi terbaru.')
        rows = list(reader)
    valid = [row for row in rows if row['Status'] == 'Selesai']
    return {
        'total_omset': sum(int(row['Omset']) for row in rows),
        'order_count': len(valid),
        'portions_sold': sum(int(qty) for row in valid for qty in re.findall(r'\((\d+)x\)', row['Item Pesanan'])),
        'void_count': len(rows) - len(valid),
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--db', required=True, type=Path)
    parser.add_argument('--csv', required=True, type=Path)
    parser.add_argument('--period', required=True, choices=['today', '7days', 'month'])
    parser.add_argument('--today', type=date.fromisoformat, help='date of the export, default today in WIB')
    args = parser.parse_args(argv)
    if not args.db.is_file():
        parser.error(f'database tidak ditemukan: {args.db}')

    start = period_start(args.period, args.today or datetime.now(WIB).date())
    database, report = from_database(args.db, start), from_csv(args.csv)
    print(f'Periode {args.period}, mulai {start}\n')
    print(f'{"":16}{"Database":>14}{"CSV":>14}')
    for key, label in LABELS.items():
        result = 'SAMA' if database[key] == report[key] else 'BEDA'
        print(f'{label:16}{database[key]:>14}{report[key]:>14}  {result}')
    if database != report:
        print('\nAda selisih. Cek periodenya, pesanan offline yang belum terkirim, lalu ekspor ulang.')
        return 1
    print('\nSemua angka sama.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
