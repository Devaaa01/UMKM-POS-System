import React from 'react';
import { Inbox, Trash2, Receipt } from 'lucide-react';
import { Transaction } from '../../types';

interface ReportsTableProps {
  transactions: Transaction[];
  onVoid: (t: Transaction) => void;
  onViewInvoice?: (t: Transaction) => void;
  formatTxDate: (ts: string) => string;
  formatItemSummary: (t: Transaction) => string;
}

export const ReportsTable: React.FC<ReportsTableProps> = ({
  transactions,
  onVoid,
  onViewInvoice,
  formatTxDate,
  formatItemSummary,
}) => {
  if (transactions.length === 0) {
    return (
      <div className="py-12 px-4 flex flex-col items-center justify-center text-center text-ink-secondary">
        <div className="w-12 h-12 rounded-full bg-subtle border border-border flex items-center justify-center mb-3">
          <Inbox className="w-6 h-6 text-ink-tertiary" />
        </div>
        <h3 className="text-sm font-semibold text-ink">Belum Ada Transaksi</h3>
        <p className="text-xs text-ink-secondary mt-1 max-w-sm">
          Tidak ada catatan transaksi untuk periode ini. Transaksi kasir yang selesai akan muncul di sini.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-subtle text-ink-secondary font-medium text-[11px] border-b border-border">
            <tr>
              <th className="py-2.5 px-4">Tipe Pesanan</th>
              <th className="py-2.5 px-4">Waktu</th>
              <th className="py-2.5 px-4">Item Dipesan</th>
              <th className="py-2.5 px-4">Metode Bayar</th>
              <th className="py-2.5 px-4 text-right font-mono">Total</th>
              <th className="py-2.5 px-4 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border" id="desktop-tx-tbody">
            {transactions.map((tx) => {
              const isDineIn = tx.orderType === 'dine_in';
              const paymentLabel = tx.paymentMethod === 'cash' ? 'Tunai' : 'QRIS';

              return (
                <tr key={tx.id} className="hover:bg-subtle transition-colors">
                  <td className="py-2.5 px-4 font-semibold text-ink">
                    {isDineIn ? 'Makan Sini' : 'Bungkus'}
                  </td>
                  <td className="py-2.5 px-4 text-ink-secondary font-mono">
                    {formatTxDate(tx.timestamp)}
                  </td>
                  <td className="py-2.5 px-4 text-ink max-w-xs truncate">
                    {formatItemSummary(tx)}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        tx.paymentMethod === 'cash'
                          ? 'bg-subtle text-ink'
                          : 'bg-accent-soft text-accent-text'
                      }`}
                    >
                      {paymentLabel}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-mono font-bold text-right">
                    <span className={tx.isVoided ? 'line-through text-ink-tertiary' : 'text-ink'}>
                      Rp {(tx.total ?? 0).toLocaleString('id-ID')}
                    </span>
                    {tx.isVoided && (
                      <span className="ml-2 inline-block text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-sans font-medium">
                        Dibatalkan
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <div className="flex items-center justify-center gap-1">
                      {onViewInvoice && (
                        <button
                          type="button"
                          onClick={() => onViewInvoice(tx)}
                          className="btn-touch p-1 text-ink-secondary hover:text-accent hover:bg-subtle rounded transition-colors inline-flex items-center gap-1 text-xs"
                          title="Lihat & Kirim Nota"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span className="hidden lg:inline text-[11px]">Nota</span>
                        </button>
                      )}
                      {tx.isVoided ? (
                        <span className="text-[11px] text-ink-tertiary">-</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onVoid(tx)}
                          className="btn-touch p-1 text-red-600 hover:bg-red-50 rounded transition-colors inline-flex items-center gap-1 text-xs"
                          title="Batalkan transaksi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span className="hidden lg:inline text-[11px]">Batalkan</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="md:hidden divide-y divide-border" id="transactions-list">
        {transactions.map((tx) => {
          const isDineIn = tx.orderType === 'dine_in';
          const paymentLabel = tx.paymentMethod === 'cash' ? 'Tunai' : 'QRIS';

          return (
            <div key={tx.id} className="p-3 text-xs flex justify-between items-center">
              <div>
                <div className="font-bold text-ink flex items-center gap-2">
                  <span className="text-[10px] text-accent-text bg-accent-soft px-1.5 py-0.5 rounded">
                    {isDineIn ? 'Makan Sini' : 'Bungkus'}
                  </span>
                  <span className="text-[11px] text-ink-secondary font-mono">
                    {formatTxDate(tx.timestamp)}
                  </span>
                  <span
                    className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                      tx.paymentMethod === 'cash'
                        ? 'bg-subtle text-ink'
                        : 'bg-accent-soft text-accent-text'
                    }`}
                  >
                    {paymentLabel}
                  </span>
                  {tx.isVoided && (
                    <span className="text-[9px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-medium">
                      Dibatalkan
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-ink-secondary mt-1">
                  {formatItemSummary(tx)}
                </div>
              </div>
              <div className="text-right flex flex-col items-end gap-1">
                <div className={`font-mono font-bold ${tx.isVoided ? 'line-through text-ink-tertiary' : 'text-ink'}`}>
                  Rp {(tx.total ?? 0).toLocaleString('id-ID')}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {onViewInvoice && (
                    <button
                      type="button"
                      onClick={() => onViewInvoice(tx)}
                      className="btn-touch text-[11px] text-ink-secondary hover:text-accent hover:bg-subtle px-2 py-0.5 rounded border border-border flex items-center gap-1"
                      title="Lihat Nota"
                    >
                      <Receipt className="w-3 h-3" />
                      <span>Nota</span>
                    </button>
                  )}
                  {!tx.isVoided && (
                    <button
                      type="button"
                      onClick={() => onVoid(tx)}
                      className="btn-touch text-[11px] text-red-600 hover:bg-red-50 px-2 py-0.5 rounded border border-red-200 flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Batalkan</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};
