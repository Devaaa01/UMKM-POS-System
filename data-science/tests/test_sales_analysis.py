import sys
import sqlite3
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from sales_analysis import ROOT, prepare, kpi, select, peak_hours, build_outputs, TABLE_COLUMNS
from import_demo import rows_for

class AnalyticsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.frames,cls.products,cls.valid,cls.items=prepare(ROOT)
        cls.db=sqlite3.connect(':memory:')
        cls.db.execute('PRAGMA foreign_keys=ON')
        for table,cols in TABLE_COLUMNS.items():
            defs=[]
            for c in cols:
                typ='INTEGER' if c in {'order_number','total','quantity','product_price','is_voided','product_id','cash_received','change_amount'} or (table=='order_items' and c=='id') else 'TEXT'
                defs.append(f'{c} {typ}'+(' PRIMARY KEY' if c=='id' else '')+(' REFERENCES orders(id)' if c=='order_id' else ''))
            cls.db.execute(f'CREATE TABLE {table} ({",".join(defs)})')
            cls.db.executemany(f'INSERT INTO {table} VALUES ({",".join("?" for _ in cols)})',rows_for(table,cls.frames[table]))
    @classmethod
    def tearDownClass(cls): cls.db.close()
    def test_full_snapshot(self):
        self.assertEqual(kpi(self.valid),dict(total_omset=215892000,order_count=5476,portions_sold=18822,main_portions=9359,avg_order=39425))
    def test_sql_backend_parity(self):
        for start,end in [('2026-06-01','2026-11-30'),('2026-11-24','2026-11-30'),('2026-11-01','2026-11-30'),('2026-12-04','2026-12-04'),('2026-07-13','2026-07-13'),('2026-08-17','2026-08-17')]:
            where='WHERE t.is_voided=0 AND DATE(t.created_at) BETWEEN ? AND ?'
            revenue,count=self.db.execute('SELECT COALESCE(SUM(t.total),0),COUNT(*) FROM transactions t '+where,(start,end)).fetchone()
            units=self.db.execute('SELECT COALESCE(SUM(i.quantity),0) FROM order_items i JOIN orders o ON i.order_id=o.id JOIN transactions t ON t.order_number=o.order_number AND DATE(t.created_at)=DATE(o.created_at) '+where,(start,end)).fetchone()[0]
            result=kpi(select(self.valid,start,end))
            self.assertEqual((revenue,count,units),(result['total_omset'],result['order_count'],result['portions_sold']))
            sql=dict(self.db.execute("SELECT CAST(strftime('%H',t.created_at) AS INTEGER),COUNT(*) FROM transactions t "+where+' GROUP BY 1',(start,end)).fetchall())
            self.assertEqual([sql.get(h,0) for h in range(24)],peak_hours(select(self.valid,start,end)).order_count.tolist())
    def test_zero_period(self):
        output=build_outputs(start='2026-12-04',end='2026-12-04')
        self.assertEqual(output['kpi_summary'].iloc[0].order_count,0)
        self.assertEqual(len(output['peak_hours']),24)
    def test_no_void_sales(self):
        self.assertEqual(int(self.valid.is_voided.sum()),0)
        self.assertEqual(len(self.frames['transactions'])-len(self.valid),53)
    def test_daily_consistency(self):
        output=build_outputs()
        self.assertEqual(len(output['daily_sales']),183)
        self.assertEqual(int(output['daily_sales'].has_valid_sales.sum()),180)
        self.assertEqual(int(output['product_sales'].quantity.sum()),18822)

if __name__=='__main__': unittest.main()
