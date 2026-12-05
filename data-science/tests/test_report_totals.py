import contextlib
import io
import sqlite3
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from check_report_totals import from_csv, from_database, main, period_start

HEADER = 'No,No Order,Tipe Pesanan,Waktu (WIB),Item Pesanan,Metode Bayar,Total,Status,Omset,Catatan'
ROWS = [
    '1,#1,Dine In,2026-12-06 10:00:00,Ayam (2x); Es Teh Manis (1x),Tunai,35000,Selesai,35000,-',
    '2,#2,Bungkus,2026-12-06 11:00:00,Lele (1x),QRIS,11000,Dibatalkan,0,"a, b"',
]


class ReportTotalsTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        root = Path(self.folder.name) / 'with space'
        root.mkdir()
        self.db, self.csv = root / 'pos.sqlite', root / 'export.csv'
        connection = sqlite3.connect(self.db)
        connection.executescript('''
            CREATE TABLE orders (id TEXT, order_number INT, created_at TEXT);
            CREATE TABLE order_items (order_id TEXT, quantity INT);
            CREATE TABLE transactions (id TEXT, order_id TEXT, order_number INT, total INT, is_voided INT, created_at TEXT);
            INSERT INTO orders VALUES ('o1', 1, '2026-12-06 10:00:00'), ('o2', 2, '2026-12-06 11:00:00'), ('o0', 1, '2026-12-05 10:00:00');
            INSERT INTO order_items VALUES ('o1', 2), ('o1', 1), ('o2', 1), ('o0', 9);
            INSERT INTO transactions VALUES ('t1', 'o1', 1, 35000, 0, '2026-12-06 10:00:00'),
                ('t2', NULL, 2, 11000, 1, '2026-12-06 11:00:00'), ('t0', 'o0', 1, 99000, 0, '2026-12-05 10:00:00');
        ''')
        connection.commit()
        connection.close()
        self.csv.write_text('﻿' + '\r\n'.join([HEADER, *ROWS]), encoding='utf-8', newline='')

    def tearDown(self):
        self.folder.cleanup()

    def run_main(self):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            code = main(['--db', str(self.db), '--csv', str(self.csv), '--period', 'today', '--today', '2026-12-06'])
        return code, out.getvalue()

    def test_matching_report(self):
        expected = {'total_omset': 35000, 'order_count': 1, 'portions_sold': 3, 'void_count': 1}
        self.assertEqual(from_database(self.db, '2026-12-06'), expected)
        self.assertEqual(from_csv(self.csv), expected)
        self.assertEqual(self.run_main()[0], 0)

    def test_difference_is_reported(self):
        self.csv.write_text('﻿' + HEADER, encoding='utf-8')
        code, output = self.run_main()
        self.assertEqual(code, 1)
        self.assertIn('BEDA', output)

    def test_old_export_is_rejected(self):
        self.csv.write_text('No,Total\n1,5000\n', encoding='utf-8')
        with self.assertRaises(ValueError):
            from_csv(self.csv)

    def test_period_start(self):
        day = date(2026, 12, 6)
        self.assertEqual([period_start(p, day) for p in ('today', '7days', 'month')], ['2026-12-06', '2026-11-30', '2026-12-01'])


if __name__ == '__main__':
    unittest.main()
