import { Transaction } from '../types';
import { orderTypeLabel, paymentLabel } from './channels';

function escapeCSV(val: string | number): string {
  let str = String(val ?? '');
  // Excel runs a cell that starts like this as a formula, so keep it as text
  if (typeof val === 'string' && /^[=+@\t\r]|^-./.test(str)) str = `'${str}`;
  if (/[",;\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Sales made on this device carry UTC time, sales from the server are already WIB
function toWibText(timestamp: string): string {
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(timestamp)) return timestamp;
  const ms = Date.parse(timestamp);
  if (Number.isNaN(ms)) return timestamp;
  return new Date(ms + 7 * 3600_000).toISOString().slice(0, 19).replace('T', ' ');
}

export function buildTransactionsCsv(transactions: Transaction[]): string {
  const headers = [
    'No',
    'No Order',
    'Tipe Pesanan',
    'Waktu (WIB)',
    'Item Pesanan',
    'Metode Bayar',
    'Total',
    'Status',
    'Omset',
    'Catatan',
  ];

  const rows = transactions.map((t, idx) => {
    const no = idx + 1;
    const orderNo = t.orderNumber ? `#${t.orderNumber}` : t.id;
    const orderType = orderTypeLabel(t.orderType);
    const waktu = toWibText(t.timestamp);
    const items = t.items.map((i) => `${i.product.name} (${i.quantity}x)`).join('; ');
    const payment = paymentLabel(t.paymentMethod);
    const total = t.total;
    const status = t.isVoided ? 'Dibatalkan' : 'Selesai';
    const revenue = t.isVoided ? 0 : t.total;
    const note = t.customerNote || '-';

    return [no, orderNo, orderType, waktu, items, payment, total, status, revenue, note]
      .map(escapeCSV)
      .join(',');
  });

  return '\uFEFF' + [headers.map(escapeCSV).join(','), ...rows].join('\r\n');
}

// File name with the period and the export date in WIB, so exports do not overwrite each other
export function reportFileName(
  period: 'today' | '7days' | 'month' | 'custom',
  now: Date = new Date(),
  range?: { start?: string; end?: string }
): string {
  const date = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
  if (period === 'custom') {
    const start = range?.start?.trim();
    const end = range?.end?.trim();
    if (start && end) {
      return start === end
        ? `rekap-penjualan-${start}.csv`
        : `rekap-penjualan-${start}-sd-${end}.csv`;
    }
    if (start) return `rekap-penjualan-mulai-${start}.csv`;
    if (end) return `rekap-penjualan-sampai-${end}.csv`;
    return `rekap-penjualan-kustom-${date}.csv`;
  }
  const label = { today: 'hari-ini', '7days': '7-hari', month: 'bulan-ini' }[period];
  return `rekap-penjualan-${label}-${date}.csv`;
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  filename = 'rekap-penjualan-ayam-cabe-ijo.csv'
): void {
  const csvContent = buildTransactionsCsv(transactions);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
