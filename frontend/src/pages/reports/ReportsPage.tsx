import React, { useState, useMemo } from 'react';
import { Calendar, Download } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { exportTransactionsToCSV, reportFileName } from '../../utils/csvExporter';
import { Transaction } from '../../types';
import { ReportsTable } from './ReportsTable';
import { ChannelRecap } from './ChannelRecap';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { InvoiceModal } from '../../components/invoice/InvoiceModal';
import {
  extractTxWibParts,
  filterTransactionsByDateRange,
  formatReportTxDate,
  presetDateRange,
  ReportPeriod,
} from './reportFilter';

export type { ReportPeriod };

export const ReportsPage: React.FC = () => {
  const { transactions, voidTransaction, showToast } = usePos();
  const initialRange = useMemo(() => presetDateRange('today'), []);
  const [period, setPeriod] = useState<ReportPeriod>('today');
  const [startDate, setStartDate] = useState<string>(initialRange.start);
  const [endDate, setEndDate] = useState<string>(initialRange.end);
  const [voidingTx, setVoidingTx] = useState<Transaction | null>(null);
  const [selectedInvoiceTx, setSelectedInvoiceTx] = useState<Transaction | null>(null);

  const handlePresetChange = (nextPeriod: Exclude<ReportPeriod, 'custom'>) => {
    const range = presetDateRange(nextPeriod);
    setPeriod(nextPeriod);
    setStartDate(range.start);
    setEndDate(range.end);
  };

  const handleStartDateChange = (value: string) => {
    setPeriod('custom');
    setStartDate(value);
    if (value && endDate && value > endDate) {
      setEndDate(value);
    }
  };

  const handleEndDateChange = (value: string) => {
    setPeriod('custom');
    setEndDate(value);
    if (value && startDate && value < startDate) {
      setStartDate(value);
    }
  };

  const filteredTransactions = useMemo(
    () => filterTransactionsByDateRange(transactions || [], { start: startDate, end: endDate }),
    [transactions, startDate, endDate]
  );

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
      const parts = extractTxWibParts(t.timestamp);
      if (parts) {
        hourCounts[parts.hour] = (hourCounts[parts.hour] || 0) + 1;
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
    exportTransactionsToCSV(
      filteredTransactions,
      reportFileName(period, new Date(), { start: startDate, end: endDate })
    );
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
      <div className="bg-surface border border-border p-3.5 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-ink">
            Rekap Riwayat Transaksi
          </h2>
          <p className="text-xs text-ink-secondary">
            Laporan pembukuan omset kasir
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Period Filter */}
          <div className="flex items-center gap-1 bg-subtle p-1 rounded-lg border border-border text-xs">
            <button
              type="button"
              onClick={() => handlePresetChange('today')}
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
              onClick={() => handlePresetChange('7days')}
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
              onClick={() => handlePresetChange('month')}
              className={`rekap-filter btn-touch px-2.5 py-1 rounded text-xs transition-colors ${
                period === 'month'
                  ? 'bg-surface text-ink font-semibold border border-border'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Bulan Ini
            </button>
          </div>

          {/* Custom Date Range Filter */}
          <div
            id="rekap-date-range"
            className={`flex flex-wrap items-center gap-1.5 px-2 py-1 rounded-lg border text-xs transition-colors ${
              period === 'custom'
                ? 'bg-accent-soft border-accent-border'
                : 'bg-subtle border-border'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-ink-secondary hidden sm:block" />
            <label className="flex items-center gap-1 text-[11px] text-ink-secondary">
              <span>Dari</span>
              <input
                id="rekap-date-start"
                type="date"
                aria-label="Tanggal mulai"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="bg-surface border border-border rounded px-1.5 py-0.5 text-xs text-ink font-mono"
              />
            </label>
            <span className="text-ink-tertiary text-[11px]">-</span>
            <label className="flex items-center gap-1 text-[11px] text-ink-secondary">
              <span>Sampai</span>
              <input
                id="rekap-date-end"
                type="date"
                aria-label="Tanggal akhir"
                value={endDate}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className="bg-surface border border-border rounded px-1.5 py-0.5 text-xs text-ink font-mono"
              />
            </label>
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
          formatTxDate={formatReportTxDate}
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
