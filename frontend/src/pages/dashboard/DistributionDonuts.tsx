import React, { useMemo } from 'react';
import { usePos } from '../../context/PosContext';
import { timeframeRange, wibParts } from './dashboardMetrics';
import type { Timeframe } from './SalesOverviewChart';

interface DistributionDonutsProps {
  timeframe?: Timeframe;
}

const periodLabels: Record<Timeframe, string> = {
  '24h': 'Hari Ini',
  '7d': '7 Hari',
  '30d': '30 Hari',
  '12m': '12 Bulan',
};

export const DistributionDonuts: React.FC<DistributionDonutsProps> = ({ timeframe = '30d' }) => {
  const { transactions } = usePos();

  const validTransactions = useMemo(() => {
    const { start, end } = timeframeRange(timeframe);
    return (transactions || []).filter((t) => {
      const day = wibParts(t.timestamp)?.date;
      return !t.isVoided && day !== undefined && day >= start && day <= end;
    });
  }, [transactions, timeframe]);

  const dineInCount = useMemo(() => {
    return validTransactions.filter((t) => t.orderType === 'dine_in').length;
  }, [validTransactions]);

  // Takeaway, WhatsApp and the delivery apps all leave the shop
  const takeawayCount = validTransactions.length - dineInCount;
  const dineInPercent = validTransactions.length
    ? Math.round((dineInCount / validTransactions.length) * 100)
    : 0;

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 shadow-2xs space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <h4 className="text-xs font-bold text-ink uppercase tracking-wider">
          Komposisi Tipe Pesanan
        </h4>
        <span className="text-[10px] font-mono text-ink-secondary bg-subtle px-1.5 py-0.5 rounded">
          {periodLabels[timeframe]}
        </span>
      </div>

      {/* Donut Chart & Legend */}
      <div className="flex items-center justify-around gap-4 pt-1">
        {/* SVG Donut */}
        <div className="relative w-24 h-24 flex-shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
            {/* Takeaway and online slice (background or amber track) */}
            <path
              className="text-amber-100"
              strokeWidth="4.5"
              stroke="currentColor"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
            {/* Dine In / Makan Sini slice */}
            <path
              className="text-accent"
              strokeDasharray={`${dineInPercent}, 100`}
              strokeWidth="4.5"
              stroke="currentColor"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-xs font-extrabold font-mono text-ink">
              {dineInPercent}%
            </span>
            <span className="text-[9px] text-ink-secondary">Makan Sini</span>
          </div>
        </div>

        {/* Legend */}
        <div className="space-y-2 text-xs flex-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-accent flex-shrink-0" />
              <span className="font-medium text-ink">Makan Sini</span>
            </div>
            <span className="font-mono font-bold text-ink">
              {dineInCount} pesanan
            </span>
          </div>
          <div className="flex items-center justify-between text-ink-secondary">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 flex-shrink-0" />
              <span>Bungkus & Online</span>
            </div>
            <span className="font-mono font-medium">
              {takeawayCount} pesanan
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
