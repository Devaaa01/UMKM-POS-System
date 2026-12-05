import { dashboardMetrics, timeframeRange, type AnalyticsTransaction } from './dashboardMetrics';
import type { Timeframe } from './SalesOverviewChart';

export type TrendBar = { label: string; omset: number; portions: number };

const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const DAY_MS = 86_400_000;
const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const addDays = (day: string, n: number) => new Date(toDate(day).getTime() + n * DAY_MS).toISOString().slice(0, 10);
const shortDate = (day: string) => `${toDate(day).getUTCDate()} ${MONTHS[toDate(day).getUTCMonth()]}`;

// Bars for the sales chart. They cover the same WIB range as the totals above it.
export function trendBars(
  transactions: readonly AnalyticsTransaction[],
  timeframe: Timeframe,
  now = new Date()
): TrendBar[] {
  const { start, end } = timeframeRange(timeframe, now);
  const bar = (label: string, from: string, to: string): TrendBar => {
    const m = dashboardMetrics(transactions, { start: from, end: to });
    return { label, omset: m.totalOmset, portions: m.portionsSold };
  };

  if (timeframe === '24h') {
    const { hourly } = dashboardMetrics(transactions, { start, end });
    const sold = hourly.filter((h) => h.orderCount > 0).map((h) => h.hour);
    // Opening hours are 10:00-21:00; widen only when a sale falls outside them
    const first = Math.min(10, ...sold);
    const last = Math.max(20, ...sold);
    return hourly.slice(first, last + 1).map((h) => ({
      label: String(h.hour).padStart(2, '0'),
      omset: h.totalOmset,
      portions: h.portionsSold,
    }));
  }

  if (timeframe === '7d') {
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(start, i);
      return bar(DAYS[toDate(day).getUTCDay()], day, day);
    });
  }

  if (timeframe === '30d') {
    return [0, 7, 14, 21, 28].map((offset) => {
      const from = addDays(start, offset);
      const to = offset === 28 ? end : addDays(from, 6);
      return bar(shortDate(from), from, to);
    });
  }

  // 12 months: calendar months, the first and last one are partial
  const year = toDate(start).getUTCFullYear();
  const month = toDate(start).getUTCMonth();
  return Array.from({ length: 13 }, (_, i) => {
    const first = new Date(Date.UTC(year, month + i, 1)).toISOString().slice(0, 10);
    const last = new Date(Date.UTC(year, month + i + 1, 0)).toISOString().slice(0, 10);
    // The first bar is the same month a year earlier, so it carries its year
    const name = MONTHS[toDate(first).getUTCMonth()] + (i === 0 ? ` ${first.slice(2, 4)}` : '');
    return bar(name, first < start ? start : first, last > end ? end : last);
  });
}
