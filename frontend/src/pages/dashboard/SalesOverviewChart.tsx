import React, { useState, useMemo } from 'react';
import { usePos } from '../../context/PosContext';
import { dashboardMetrics, timeframeRange } from './dashboardMetrics';
import { trendBars } from './trendBars';

export type Timeframe = '24h' | '7d' | '30d' | '12m';

const periodNotes: Record<Timeframe, string> = {
  '24h': 'Hari Ini',
  '7d': '7 Hari Terakhir',
  '30d': '30 Hari Terakhir',
  '12m': '12 Bulan Terakhir',
};

const timeframeOptions: { id: Timeframe; label: string }[] = [
  { id: '24h', label: 'Hari Ini' },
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

  const handleTfClick = (tf: Timeframe) => {
    if (onTimeframeChange) {
      onTimeframeChange(tf);
    } else {
      setInternalTf(tf);
    }
  };

  const totalOmset = dashboardMetrics(transactions, timeframeRange(activeTf)).totalOmset;
  const bars = useMemo(() => trendBars(transactions, activeTf), [transactions, activeTf]);
  // Rupiah and portions have different units, so each series is scaled to its own highest bar
  const maxOmset = Math.max(1, ...bars.map((b) => b.omset));
  const maxPortions = Math.max(1, ...bars.map((b) => b.portions));

  return (
    <div className={className}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs text-ink-secondary font-medium">Tren Penjualan (Sales Overview)</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-ink font-mono tracking-tight mt-0.5">
            Rp {totalOmset.toLocaleString('id-ID')}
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
        {/* Columns and bars shrink so that even 24 hours stay inside the card */}
        <div
          className={`h-44 flex items-end justify-between border-b border-border pb-2 ${
            bars.length > 12 ? 'gap-0.5 sm:gap-1' : 'gap-2 sm:gap-3'
          }`}
        >
          {bars.map((bar, idx) => (
            <div key={idx} className="flex-1 min-w-0 flex flex-col items-center h-full justify-end group">
              <div className="w-full flex items-end justify-center gap-px sm:gap-1 h-36">
                <div
                  className="flex-1 max-w-[8px] sm:max-w-[14px] bg-accent rounded-t-sm transition-all duration-300"
                  style={{ height: `${(100 * bar.omset) / maxOmset}%` }}
                  title={`${bar.label}: Rp ${bar.omset.toLocaleString('id-ID')}`}
                />
                <div
                  className="flex-1 max-w-[8px] sm:max-w-[14px] bg-amber-400 rounded-t-sm transition-all duration-300"
                  style={{ height: `${(100 * bar.portions) / maxPortions}%` }}
                  title={`${bar.label}: ${bar.portions} porsi`}
                />
              </div>
              <span
                className={`text-[10px] sm:text-[11px] font-mono text-ink-secondary mt-1.5 whitespace-nowrap ${
                  bars.length > 12 && idx % 2 ? 'invisible sm:visible' : ''
                }`}
              >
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
            Periode: {periodNotes[activeTf]}
          </span>
        </div>
      </div>
    </div>
  );
};
