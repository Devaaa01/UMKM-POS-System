import { Transaction } from '../types';
import { orderTypeLabel, paymentLabel } from './channels';

function escapeCSV(val: string | number): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  filename = 'rekap-penjualan-ayam-cabe-ijo.csv'
): void {
  const headers = [
    'No',
    'No Order',
    'Tipe Pesanan',
    'Waktu',
    'Item Pesanan',
    'Metode Bayar',
    'Total',
    'Catatan',
  ];

  const rows = transactions.map((t, idx) => {
    const no = idx + 1;
    const orderNo = t.orderNumber ? `#${t.orderNumber}` : t.id;
    const orderType = orderTypeLabel(t.orderType);
    const waktu = t.timestamp;
    const items = t.items.map((i) => `${i.product.name} (${i.quantity}x)`).join('; ');
    const payment = paymentLabel(t.paymentMethod);
    const total = t.total;
    const note = t.customerNote || '-';

    return [no, orderNo, orderType, waktu, items, payment, total, note]
      .map(escapeCSV)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.map(escapeCSV).join(','), ...rows].join('\r\n');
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
