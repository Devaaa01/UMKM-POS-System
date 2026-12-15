import { Transaction } from '../../types';
import { DateRange, wibParts } from '../dashboard/dashboardMetrics';

export type ReportPeriod = 'today' | '7days' | 'month' | 'custom';

const wibDateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function dayOffset(date: string, offset: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export function getWibToday(now: Date = new Date()): string {
  return wibParts(now.toISOString())!.date;
}

export function presetDateRange(
  period: Exclude<ReportPeriod, 'custom'>,
  now: Date = new Date()
): DateRange {
  const end = getWibToday(now);
  if (period === 'today') return { start: end, end };
  if (period === '7days') return { start: dayOffset(end, -6), end };
  return { start: `${end.slice(0, 8)}01`, end };
}

export function extractTxWibParts(timestamp: string): { date: string; hour: number } | null {
  const direct = wibParts(timestamp);
  if (direct) return direct;

  const normalized = timestamp.includes('/')
    ? timestamp.replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1')
    : timestamp;
  const normalizedDirect = wibParts(normalized);
  if (normalizedDirect) return normalizedDirect;

  const parsed = new Date(normalized);
  if (!Number.isFinite(parsed.getTime())) return null;

  const parts = Object.fromEntries(
    wibDateTimeFormatter.formatToParts(parsed).map((p) => [p.type, p.value])
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
  };
}

export function filterTransactionsByDateRange(
  transactions: readonly Transaction[],
  range: { start?: string; end?: string }
): Transaction[] {
  if (!transactions || transactions.length === 0) return [];
  const start = range.start?.trim() || '';
  const end = range.end?.trim() || '';

  return transactions.filter((t) => {
    const parts = extractTxWibParts(t.timestamp);
    if (!parts) return false;
    if (start && parts.date < start) return false;
    if (end && parts.date > end) return false;
    return true;
  });
}

export function formatReportTxDate(timestamp: string): string {
  const plain = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/;
  const normalized = timestamp.includes('/')
    ? timestamp.replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1')
    : timestamp;
  const parsed = new Date(plain.test(normalized) ? `${normalized.replace(' ', 'T')}+07:00` : normalized);
  if (!Number.isFinite(parsed.getTime())) return timestamp;

  return `${parsed.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })} ${parsed.toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}
