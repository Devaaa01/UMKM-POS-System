import React, { useState, useMemo } from 'react';
import { usePos } from '../../context/PosContext';

export type Timeframe = '24h' | '7d' | '30d' | '12m';

export interface ChartBar {
  label: string;
  salesH: number;
  portionH: number;
  porsi?: number;
}

export interface TimeframeData {
  omset: string;
  sales: string;
  orders: string;
  portions: string;
  avg: string;
  note: string;
  bars: ChartBar[];
}

export const timeframeChartData: Record<Timeframe, TimeframeData> = {
  '24h': {
    omset: 'Rp 788.000',
    sales: 'Rp 788.000',
    orders: '22 Order',
    portions: '77 Porsi',
    avg: 'Rp 35.818',
    note: 'Hari Ini (24 Jam)',
    bars: [
      { label: '08:00', salesH: 15, portionH: 12, porsi: 4 },
      { label: '10:00', salesH: 35, portionH: 30, porsi: 12 },
      { label: '12:00', salesH: 95, portionH: 90, porsi: 28 },
      { label: '14:00', salesH: 50, portionH: 45, porsi: 14 },
      { label: '16:00', salesH: 25, portionH: 20, porsi: 6 },
      { label: '18:00', salesH: 90, portionH: 85, porsi: 24 },
      { label: '20:00', salesH: 60, portionH: 55, porsi: 16 },
      { label: '22:00', salesH: 20, portionH: 15, porsi: 4 },
    ],
  },
  '7d': {
    omset: 'Rp 5.060.000',
    sales: 'Rp 5.060.000',
    orders: '141 Order',
    portions: '503 Porsi',
    avg: 'Rp 35.887',
    note: '7 Hari Terakhir',
    bars: [
      { label: 'Sen', salesH: 70, portionH: 65, porsi: 72 },
      { label: 'Sel', salesH: 75, portionH: 70, porsi: 76 },
      { label: 'Rab', salesH: 68, portionH: 64, porsi: 69 },
      { label: 'Kam', salesH: 82, portionH: 78, porsi: 84 },
      { label: 'Jum', salesH: 92, portionH: 88, porsi: 94 },
      { label: 'Sab', salesH: 100, portionH: 95, porsi: 102 },
      { label: 'Min', salesH: 90, portionH: 85, porsi: 91 },
    ],
  },
  '30d': {
    omset: 'Rp 21.700.000',
    sales: 'Rp 21.700.000',
    orders: '604 Order',
    portions: '2.150 Porsi',
    avg: 'Rp 35.927',
    note: '30 Hari Terakhir',
    bars: [
      { label: 'Mgg 1', salesH: 78, portionH: 74, porsi: 410 },
      { label: 'Mgg 2', salesH: 85, portionH: 80, porsi: 445 },
      { label: 'Mgg 3', salesH: 82, portionH: 78, porsi: 430 },
      { label: 'Mgg 4', salesH: 96, portionH: 92, porsi: 505 },
      { label: 'Mgg 5', salesH: 88, portionH: 84, porsi: 460 },
    ],
  },
  '12m': {
    omset: 'Rp 260.400.000',
    sales: 'Rp 260.400.000',
    orders: '7.250 Order',
    portions: '25.800 Porsi',
    avg: 'Rp 35.917',
    note: '12 Bulan (Tahun 2026)',
    bars: [
      { label: 'Jan', salesH: 65, portionH: 62, porsi: 1950 },
      { label: 'Feb', salesH: 70, portionH: 68, porsi: 2100 },
      { label: 'Mar', salesH: 78, portionH: 75, porsi: 2340 },
      { label: 'Apr', salesH: 82, portionH: 80, porsi: 2460 },
      { label: 'Mei', salesH: 95, portionH: 92, porsi: 2850 },
      { label: 'Jun', salesH: 88, portionH: 85, porsi: 2640 },
      { label: 'Jul', salesH: 72, portionH: 68, porsi: 2160 },
      { label: 'Agu', salesH: 80, portionH: 78, porsi: 2400 },
      { label: 'Sep', salesH: 85, portionH: 82, porsi: 2550 },
      { label: 'Okt', salesH: 92, portionH: 88, porsi: 2760 },
      { label: 'Nov', salesH: 78, portionH: 75, porsi: 2340 },
      { label: 'Des', salesH: 100, portionH: 96, porsi: 3000 },
    ],
  },
};

const parseTxDate = (timestamp: string): Date => {
  return new Date(
    timestamp.includes('/')
      ? timestamp.replace(/(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1')
      : timestamp.includes(' ') && !timestamp.includes('T')
      ? timestamp.replace(' ', 'T')
      : timestamp
  );
};

export const isTxInTimeframe = (timestamp: string, tf: Timeframe): boolean => {
  const txDate = parseTxDate(timestamp);
  if (isNaN(txDate.getTime())) return false;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (tf === '24h') {
    return txDate >= startOfToday;
  }
  if (tf === '7d') {
    const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);
    return txDate >= sevenDaysAgo;
  }
  if (tf === '30d') {
    const thirtyDaysAgo = new Date(startOfToday.getTime() - 29 * 24 * 60 * 60 * 1000);
    return txDate >= thirtyDaysAgo;
  }
  if (tf === '12m') {
    const twelveMonthsAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    return txDate >= twelveMonthsAgo;
  }
  return true;
};

const timeframeOptions: { id: Timeframe; label: string }[] = [
  { id: '24h', label: '24 Jam' },
  { id: '7d', label: '7 Hari' },
  { id: '30d', label: '30 Hari' },
  { id: '12m', label: '12 Bulan' },
];

interface SalesOverviewChartProps {
  timeframe?: Timeframe;
  onTimeframeChange?: (tf: Timeframe) => void;
  className?: string;
}

export const SalesOverviewChart: React.FC<SalesOverviewChartProps> = ({
  timeframe: controlledTf,
  onTimeframeChange,
  className = 'lg:col-span-7 bg-surface border border-border rounded-2xl p-5 shadow-2xs flex flex-col justify-between space-y-4',
}) => {
  const { transactions } = usePos();
  const [internalTf, setInternalTf] = useState<Timeframe>('30d');
  const activeTf = controlledTf ?? internalTf;

  const validTransactions = useMemo(() => {
    return (transactions || []).filter(
      (t) => !t.isVoided && isTxInTimeframe(t.timestamp, activeTf)
    );
  }, [transactions, activeTf]);

  const liveOmset = useMemo(() => {
    return validTransactions.reduce((acc, t) => acc + (t.total || 0), 0);
  }, [validTransactions]);

  const handleTfClick = (tf: Timeframe) => {
    if (onTimeframeChange) {
      onTimeframeChange(tf);
    } else {
      setInternalTf(tf);
    }
  };

  const data = timeframeChartData[activeTf] || timeframeChartData['30d'];
  const displayedOmset = validTransactions.length > 0
    ? `Rp ${liveOmset.toLocaleString('id-ID')}`
    : data.omset;

  return (
    <div className={className}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs text-ink-secondary font-medium">Tren Penjualan (Sales Overview)</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-ink font-mono tracking-tight mt-0.5">
            {displayedOmset}
          </div>
        </div>

        {/* Timeframe Switcher Pills */}
        <div className="flex items-center gap-1 bg-subtle p-1 rounded-lg border border-border text-xs self-start sm:self-auto">
          {timeframeOptions.map((opt) => {
            const isActive = activeTf === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleTfClick(opt.id)}
                className={`dash-tf-btn btn-touch px-2.5 py-1 rounded text-[11px] transition-colors ${
                  isActive
                    ? 'bg-surface text-ink font-semibold border border-border'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bars Chart */}
      <div className="pt-2">
        <div className="h-44 flex items-end justify-between gap-2 sm:gap-3 border-b border-border pb-2">
          {data.bars.map((bar, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group">
              <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-36">
                <div
                  className="w-2 sm:w-3.5 bg-accent rounded-t-sm transition-all duration-300"
                  style={{ height: `${bar.salesH}%` }}
                  title={`Omset: ${bar.salesH}%`}
                />
                <div
                  className="w-2 sm:w-3.5 bg-amber-400 rounded-t-sm transition-all duration-300"
                  style={{ height: `${bar.portionH}%` }}
                  title={`Volume Porsi Terjual: ${bar.porsi ? `${bar.porsi} porsi` : `${bar.portionH}%`}`}
                />
              </div>
              <span className="text-[10px] sm:text-[11px] font-mono text-ink-secondary mt-1.5">
                {bar.label}
              </span>
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-between pt-3 text-[11px] text-ink-secondary">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-accent inline-block" />
              <span>Omset Penjualan</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" />
              <span>Volume Porsi Terjual</span>
            </span>
          </div>
          <span className="text-[10px] font-mono text-ink-tertiary">
            Periode: {data.note}
          </span>
        </div>
      </div>
    </div>
  );
};
