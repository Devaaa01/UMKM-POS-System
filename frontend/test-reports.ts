// Tests for the CSV export and the dashboard numbers. Run: npx tsx test-reports.ts
import { buildTransactionsCsv, reportFileName } from './src/utils/csvExporter';
import { dashboardMetrics, timeframeRange } from './src/pages/dashboard/dashboardMetrics';
import { trendBars } from './src/pages/dashboard/trendBars';
import { filterTransactionsByDateRange, presetDateRange } from './src/pages/reports/reportFilter';
import { Transaction } from './src/types';

let failures = 0;
const check = (ok: boolean, name: string, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${detail}`}`);
  if (!ok) failures++;
};

const tx = (id: string, timestamp: string, total: number, extra: Partial<Transaction> = {}): Transaction => ({
  id,
  orderNumber: 1,
  orderType: 'dine_in',
  items: [
    {
      product: { id: 1, name: 'Ayam', price: total, category: '', description: '', isAvailable: true, tag: '' },
      quantity: 2,
    },
  ],
  total,
  paymentMethod: 'cash',
  timestamp,
  ...extra,
});

// ---------- CSV ----------
const csv = buildTransactionsCsv([
  tx('a', '2026-12-05T19:00:44.050Z', 35000),
  tx('b', '2026-12-06 01:55:29', 30000, { isVoided: true }),
  tx('c', '2026-12-06 10:00:00', 15000, { customerNote: '=HYPERLINK("x")' }),
]);
const lines = csv.replace('﻿', '').split('\r\n');
check(csv.startsWith('﻿No,No Order,Tipe Pesanan,Waktu (WIB),'), 'CSV keeps the BOM and headers', lines[0]);
check(lines[0].endsWith('Total,Status,Omset,Catatan'), 'CSV has Status and Omset columns', lines[0]);
check(lines[1].includes(',2026-12-06 02:00:44,'), 'a browser (UTC) time is written in WIB', lines[1]);
check(lines[2].includes(',2026-12-06 01:55:29,') && lines[2].includes(',30000,Dibatalkan,0,'), 'a voided sale is marked and counts 0', lines[2]);
check(lines[1].includes(',35000,Selesai,35000,'), 'a valid sale counts its total', lines[1]);
check(lines[3].includes(`"'=HYPERLINK(""x"")"`), 'a note cannot become a spreadsheet formula', lines[3]);
check(lines[1].endsWith(',-'), 'an empty note stays "-"', lines[1]);

// 18:30 UTC is 01:30 the next day in WIB
const exportedAt = new Date('2026-12-05T18:30:00Z');
check(reportFileName('today', exportedAt) === 'rekap-penjualan-hari-ini-2026-12-06.csv', 'file name has the period and the WIB date', reportFileName('today', exportedAt));
check(reportFileName('7days', exportedAt).includes('-7-hari-') && reportFileName('month', exportedAt).includes('-bulan-ini-'), 'each period has its own file name');
check(reportFileName('custom', exportedAt, { start: '2026-12-01', end: '2026-12-05' }) === 'rekap-penjualan-2026-12-01-sd-2026-12-05.csv', 'custom range file name includes start and end dates');
check(reportFileName('custom', exportedAt, { start: '2026-12-03', end: '2026-12-03' }) === 'rekap-penjualan-2026-12-03.csv', 'single-day custom file name uses single date');

const wibNow = new Date('2026-12-06T12:00:00+07:00');
check(presetDateRange('today', wibNow).start === '2026-12-06' && presetDateRange('today', wibNow).end === '2026-12-06', 'today preset matches WIB date');
check(presetDateRange('7days', wibNow).start === '2026-11-30' && presetDateRange('7days', wibNow).end === '2026-12-06', '7days preset covers 7 WIB days');
check(presetDateRange('month', wibNow).start === '2026-12-01' && presetDateRange('month', wibNow).end === '2026-12-06', 'month preset starts on 1st of WIB month');

const rangeFilterSales = [
  tx('r1', '2026-12-05T17:30:00.000Z', 10000),
  tx('r2', '2026-12-05T16:30:00.000Z', 20000),
  tx('r3', '2026-12-01 10:00:00', 30000),
  tx('r4', '2026-11-30 23:59:59', 40000),
];
const decRange = filterTransactionsByDateRange(rangeFilterSales, { start: '2026-12-01', end: '2026-12-05' });
check(decRange.map((t) => t.id).join(',') === 'r2,r3', 'custom range filters inclusively by WIB calendar date', decRange.map((t) => t.id).join(','));
const dec6Only = filterTransactionsByDateRange(rangeFilterSales, { start: '2026-12-06', end: '2026-12-06' });
check(dec6Only.map((t) => t.id).join(',') === 'r1', 'single-day custom filter catches UTC midnight rollover into WIB', dec6Only.map((t) => t.id).join(','));

// ---------- Dashboard ----------
const now = new Date('2026-12-06T12:00:00+07:00');
const sales = [
  tx('1', '2026-12-06 11:30:00', 20000),
  tx('2', '2026-12-06T10:15:00.000Z', 30000), // 17:15 WIB
  tx('3', '2026-12-06 12:00:00', 99000, { isVoided: true }),
  tx('4', '2026-12-03 18:00:00', 40000),
  tx('5', '2026-11-10 09:00:00', 50000),
  tx('6', '2026-02-01 12:00:00', 60000),
  tx('7', '2025-01-01 12:00:00', 70000),
];
const sum = (bars: { omset: number }[]) => bars.reduce((n, b) => n + b.omset, 0);
for (const [timeframe, expected] of [['24h', 50000], ['7d', 90000], ['30d', 140000], ['12m', 200000]] as const) {
  const total = dashboardMetrics(sales, timeframeRange(timeframe, now)).totalOmset;
  const bars = trendBars(sales, timeframe, now);
  check(total === expected && sum(bars) === expected, `${timeframe}: bars add up to the real total`, `${total} / ${sum(bars)}`);
}
const today = trendBars(sales, '24h', now);
check(today[0].label === '10' && today[today.length - 1].label === '20', 'today shows opening hours 10-20');
check(today.find((b) => b.label === '17')?.omset === 30000 && today.find((b) => b.label === '11')?.portions === 2, 'sales sit in their WIB hour');
check(trendBars(sales, '7d', now).length === 7 && trendBars(sales, '7d', now)[6].label === 'Min', '7 days end today (Sunday)');
check(sum(trendBars([], '30d', now)) === 0, 'no sales means zero bars, not sample numbers');

console.log(failures === 0 ? '\nAll report tests passed' : `\n${failures} test(s) failed`);
process.exit(failures === 0 ? 0 : 1);
