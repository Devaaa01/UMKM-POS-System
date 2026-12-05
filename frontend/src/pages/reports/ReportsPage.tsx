import React, { useState, useMemo } from 'react';
import { Download } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { exportTransactionsToCSV, reportFileName } from '../../utils/csvExporter';
import { Transaction } from '../../types';
import { ReportsTable } from './ReportsTable';
import { ChannelRecap } from './ChannelRecap';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { InvoiceModal } from '../../components/invoice/InvoiceModal';

export type ReportPeriod = 'today' | '7days' | 'month';

export const ReportsPage: React.FC = () => {
  const { transactions, voidTransaction, showToast } = usePos();
  const [period, setPeriod] = useState<ReportPeriod>('today');
  const [voidingTx, setVoidingTx] = useState<Transaction | null>(null);
  const [selectedInvoiceTx, setSelectedInvoiceTx] = useState<Transaction | null>(null);

  const parseTxDate = (timestamp: string): Date => {
    return new Date(
      timestamp.includes('/')
        ? timestamp.replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1')
        : timestamp
    );
  };

  const formatTxDate = (timestamp: string): string => {
    const txDate = parseTxDate(timestamp);
    if (isNaN(txDate.getTime())) return timestamp;
    return `${txDate.toLocaleDateString('id-ID')} ${txDate.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  };

  const filteredTransactions = useMemo(() => {
    if (!transactions || transactions.length === 0) return [];

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    // Today and the 6 days before it, the same range as the server
    const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    return transactions.filter((t) => {
      const txDate = parseTxDate(t.timestamp);
      if (isNaN(txDate.getTime())) return false;

      if (period === 'today') return txDate >= startOfToday;
      if (period === '7days') return txDate >= sevenDaysAgo;
      if (period === 'month') return txDate >= startOfMonth;
      return true;
    });
  }, [transactions, period]);

  const validTransactions = useMemo(() => {
    return filteredTransactions.filter((t) => !t.isVoided);
  }, [filteredTransactions]);

  const totalOmset = useMemo(() => {
    return validTransactions.reduce((acc, t) => acc + (t.total || 0), 0);
  }, [validTransactions]);

  const totalCount = validTransactions.length;

  const totalPortions = useMemo(() => {
    return validTransactions.reduce((acc, t) => {
      const p = (t.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0);
      return acc + p;
    }, 0);
  }, [validTransactions]);

  const avgPerOrder = totalCount > 0 ? Math.round(totalOmset / totalCount) : 0;

  const dineInCount = useMemo(() => {
    return validTransactions.filter((t) => t.orderType === 'dine_in').length;
  }, [validTransactions]);

  const takeawayCount = useMemo(() => {
    return validTransactions.filter((t) => t.orderType === 'takeaway').length;
  }, [validTransactions]);

  const onlineCount = totalCount - dineInCount - takeawayCount;

  const peakHourInfo = useMemo(() => {
    if (validTransactions.length === 0) {
      return { timeSlot: '-', orderCount: 0 };
    }

    const hourCounts: Record<number, number> = {};
    for (const t of validTransactions) {
      const d = parseTxDate(t.timestamp);
      if (!isNaN(d.getTime())) {
        const h = d.getHours();
        hourCounts[h] = (hourCounts[h] || 0) + 1;
      }
    }

    let maxHour = -1;
    let maxCount = 0;
    for (const [hStr, count] of Object.entries(hourCounts)) {
      const h = Number(hStr);
      if (count > maxCount) {
        maxCount = count;
        maxHour = h;
      }
    }

    if (maxHour === -1) {
      return { timeSlot: '-', orderCount: 0 };
    }

    const startH = String(maxHour).padStart(2, '0') + ':00';
    const endH = String((maxHour + 1) % 24).padStart(2, '0') + ':00';
    return {
      timeSlot: `${startH} - ${endH}`,
      orderCount: maxCount,
    };
  }, [validTransactions]);

  const handleExportCSV = () => {
    if (filteredTransactions.length === 0) {
      showToast('Tidak ada transaksi pada periode ini');
      return;
    }
    exportTransactionsToCSV(filteredTransactions, reportFileName(period));
  };

  const handleVoid = (t: Transaction) => {
    setVoidingTx(t);
  };

  const confirmVoid = () => {
    if (!voidingTx) return;
    voidTransaction(voidingTx.id);
    setVoidingTx(null);
  };

  const formatItemSummary = (t: Transaction): string => {
    if (!t.items || t.items.length === 0) return '-';
    return t.items
      .map((item) => `${item.product.name} (${item.quantity}x)`)
      .join(', ');
  };

  return (
    <div className="space-y-4 pb-24 md:pb-8">
      {/* Header & Filter Controls */}
      <div className="bg-surface border border-border p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-ink">
            Rekap Riwayat Transaksi
          </h2>
          <p className="text-xs text-ink-secondary">
            Laporan pembukuan omset kasir
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Period Filter */}
          <div className="flex items-center gap-1 bg-subtle p-1 rounded-lg border border-border text-xs">
            <button
              type="button"
              onClick={() => setPeriod('today')}
              className={`rekap-filter btn-touch px-2.5 py-1 rounded text-xs transition-colors ${
                period === 'today'
                  ? 'bg-surface text-ink font-semibold border border-border'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => setPeriod('7days')}
              className={`rekap-filter btn-touch px-2.5 py-1 rounded text-xs transition-colors ${
                period === '7days'
                  ? 'bg-surface text-ink font-semibold border border-border'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={() => setPeriod('month')}
              className={`rekap-filter btn-touch px-2.5 py-1 rounded text-xs transition-colors ${
                period === 'month'
                  ? 'bg-surface text-ink font-semibold border border-border'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Bulan Ini
            </button>
          </div>

          {/* Export CSV Button */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="btn-touch text-xs font-medium bg-surface hover:bg-subtle border border-border text-ink px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border p-3 rounded-xl flex flex-col justify-between shadow-2xs">
          <div>
            <span className="text-[11px] text-ink-secondary block">Total Omset</span>
            <span className="text-base sm:text-lg font-mono font-bold text-ink" id="rekap-omset">
              Rp {totalOmset.toLocaleString('id-ID')}
            </span>
          </div>
          <span className="text-[10px] text-ink-tertiary block mt-1">
            Rata-rata: Rp {avgPerOrder.toLocaleString('id-ID')} / order
          </span>
        </div>

        <div className="bg-surface border border-border p-3 rounded-xl flex flex-col justify-between shadow-2xs">
          <div>
            <span className="text-[11px] text-ink-secondary block">Total Transaksi</span>
            <span className="text-base sm:text-lg font-mono font-bold text-ink" id="rekap-count">
              {totalCount} Order
            </span>
          </div>
          <span className="text-[10px] text-ink-tertiary block mt-1">
            {dineInCount} Makan Sini • {takeawayCount} Bungkus • {onlineCount} Online
          </span>
        </div>

        <div className="bg-surface border border-border p-3 rounded-xl flex flex-col justify-between shadow-2xs">
          <div>
            <span className="text-[11px] text-ink-secondary block">Porsi Terjual</span>
            <span className="text-base sm:text-lg font-mono font-bold text-ink" id="rekap-portions">
              {totalPortions} Porsi
            </span>
          </div>
          <span className="text-[10px] text-ink-tertiary block mt-1">
            ~{(totalPortions / (totalCount || 1)).toFixed(1)} menu / pesanan
          </span>
        </div>

        <div className="bg-surface border border-border p-3 rounded-xl flex flex-col justify-between shadow-2xs">
          <div>
            <span className="text-[11px] text-ink-secondary block">Jam Teramai (Peak Hours)</span>
            <span className="text-base sm:text-lg font-mono font-bold text-ink block truncate" id="rekap-peak-time">
              {peakHourInfo.timeSlot}
            </span>
          </div>
          <span className="text-[10px] text-ink-tertiary block truncate mt-1" id="rekap-peak-orders">
            {peakHourInfo.orderCount > 0 ? `${peakHourInfo.orderCount} pesanan di jam ini` : 'Belum ada data'}
          </span>
        </div>
      </div>

      <ChannelRecap transactions={validTransactions} />

      {/* Data Table / Card Container */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <ReportsTable
          transactions={filteredTransactions}
          onVoid={handleVoid}
          onViewInvoice={setSelectedInvoiceTx}
          formatTxDate={formatTxDate}
          formatItemSummary={formatItemSummary}
        />
      </div>

      <ConfirmModal
        isOpen={voidingTx !== null}
        onClose={() => setVoidingTx(null)}
        onConfirm={confirmVoid}
        title={`Batalkan Transaksi #${voidingTx?.orderNumber}`}
        message={`Apakah Anda yakin ingin membatalkan transaksi #${voidingTx?.orderNumber}? Stok bahan baku yang telah terpotong akan dikembalikan otomatis ke inventaris.`}
        confirmLabel="Batalkan Transaksi"
        cancelLabel="Batal"
        variant="danger"
      />

      <InvoiceModal
        isOpen={selectedInvoiceTx !== null}
        onClose={() => setSelectedInvoiceTx(null)}
        transaction={selectedInvoiceTx}
      />
    </div>
  );
};
