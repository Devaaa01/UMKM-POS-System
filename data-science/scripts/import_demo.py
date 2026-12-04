"""Validate and optionally import synthetic history into an EMPTY demo MySQL database.
No production connection, no stock mutations, no deletion, no schema migration.
"""
import argparse
import os
import re
from pathlib import Path
from sales_analysis import ROOT, TABLE_COLUMNS, prepare, kpi

NUMERIC = {'order_number','total','product_id','product_price','quantity','cash_received','change_amount','is_voided'}
NULLABLE = {'customer_note','completed_at','note','void_reason','voided_at'}

def rows_for(table, frame):
    for row in frame.itertuples(index=False, name=None):
        yield tuple(int(value) if col in NUMERIC or (table=='order_items' and col=='id') else (None if col in NULLABLE and value=='' else value) for col,value in zip(TABLE_COLUMNS[table],row))

def load_history(connection, frames, products, expected):
    cursor = connection.cursor()
    try:
        cursor.execute("SET SESSION time_zone = '+07:00'")
        connection.start_transaction()
        cursor.execute('SELECT DATABASE()')
        name = cursor.fetchone()[0]
        if not name or not re.fullmatch(r'[A-Za-z0-9_]+_demo',name):
            raise ValueError('Only a database name ending in _demo is allowed')
        cursor.execute("SELECT TABLE_NAME, ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('orders','order_items','transactions','ingredients','products')")
        engines = dict(cursor.fetchall())
        if len(engines)!=5 or any(str(v).upper()!='INNODB' for v in engines.values()):
            raise ValueError('All required tables must exist and use InnoDB')
        cursor.execute("SELECT COUNT(*) FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=DATABASE() AND EVENT_OBJECT_TABLE IN ('orders','order_items','transactions')")
        if cursor.fetchone()[0]:
            raise ValueError('Import refused: triggers exist on history tables')
        for table in TABLE_COLUMNS:
            cursor.execute(f'SELECT COUNT(*) FROM `{table}`')
            if cursor.fetchone()[0]:
                raise ValueError(f'{table} is not empty; use a separate demo database with master data only')
        cursor.execute('SELECT id,name,category,price FROM products')
        catalog = {int(i):(n,c,int(p)) for i,n,c,p in cursor.fetchall()}
        for r in products.itertuples():
            if catalog.get(int(r.id)) != (r.name,r.category,int(r.price)):
                raise ValueError(f'Demo catalog mismatch for product {r.id}')
        cursor.execute('SELECT id,stock FROM ingredients ORDER BY id FOR UPDATE')
        stock = cursor.fetchall()
        if not stock:
            raise ValueError('Demo ingredients missing')
        for table, cols in TABLE_COLUMNS.items():
            sql = f"INSERT INTO `{table}` ({','.join('`'+c+'`' for c in cols)}) VALUES ({','.join(['%s']*len(cols))})"
            rows=list(rows_for(table,frames[table]))
            for offset in range(0,len(rows),500):
                cursor.executemany(sql,rows[offset:offset+500])
            cursor.execute(f'SELECT COUNT(*) FROM `{table}`')
            if cursor.fetchone()[0]!=len(rows):
                raise ValueError(f'Row count mismatch: {table}')
        cursor.execute('SELECT COALESCE(SUM(total),0),COUNT(*) FROM transactions WHERE is_voided=0')
        revenue,count = map(int,cursor.fetchone())
        cursor.execute('''SELECT COALESCE(SUM(i.quantity),0) FROM order_items i JOIN orders o ON i.order_id=o.id JOIN transactions t ON t.order_number=o.order_number AND DATE(t.created_at)=DATE(o.created_at) WHERE t.is_voided=0''')
        units=int(cursor.fetchone()[0])
        if (revenue,count,units)!=(expected['total_omset'],expected['order_count'],expected['portions_sold']):
            raise ValueError('KPI mismatch; rolling back')
        cursor.execute('SELECT id,stock FROM ingredients ORDER BY id')
        if cursor.fetchall()!=stock:
            raise ValueError('Stock changed; rolling back')
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
    finally:
        cursor.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true',help='Actually insert rows; default validates CSV only')
    args=parser.parse_args()
    frames,products,valid,_=prepare(ROOT)
    expected=kpi(valid)
    print('Synthetic data validated:', {k:len(v) for k,v in frames.items()},expected)
    if not args.apply:
        print('Dry run only: no database connection.')
        return
    name=os.environ.get('DS_DEMO_DB_NAME','')
    if not re.fullmatch(r'[A-Za-z0-9_]+_demo',name):
        parser.error('DS_DEMO_DB_NAME must end in _demo')
    if not os.environ.get('DS_DEMO_DB_USER'):
        parser.error('Set DS_DEMO_DB_USER explicitly')
    import mysql.connector
    connection=mysql.connector.connect(host=os.environ.get('DS_DEMO_DB_HOST','127.0.0.1'),port=int(os.environ.get('DS_DEMO_DB_PORT','3306')),database=name,user=os.environ['DS_DEMO_DB_USER'],password=os.environ.get('DS_DEMO_DB_PASSWORD',''),autocommit=True)
    try:
        load_history(connection,frames,products,expected)
        print('Demo import committed; historical KPIs match; stock unchanged.')
    finally:
        connection.close()

if __name__=='__main__':
    main()
