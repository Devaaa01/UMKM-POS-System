import React from 'react';
import { DollarSign, CheckCircle2, Utensils, Clock3 } from 'lucide-react';
import { Timeframe } from './SalesOverviewChart';
import { dashboardMetrics, timeframeRange } from './dashboardMetrics';
import { usePos } from '../../context/PosContext';

interface KpiCardsProps {
  timeframe?: Timeframe;
  className?: string;
}

export const KpiCards: React.FC<KpiCardsProps> = ({
  timeframe = '30d',
  className = 'lg:col-span-5 grid grid-cols-2 gap-3',
}) => {
  const { transactions } = usePos();
  const range = timeframeRange(timeframe);
  const metrics = dashboardMetrics(transactions, range);
  // Counted with the same rules, so "dibatalkan" covers exactly the same period
  const voidCount = dashboardMetrics(
    transactions.filter((t) => t.isVoided).map((t) => ({ ...t, isVoided: false })),
    range
  ).orderCount;

  const displaySales = `Rp ${metrics.totalOmset.toLocaleString('id-ID')}`;
  const displayOrders = `${metrics.orderCount.toLocaleString('id-ID')} Order`;
  const displayPortions = `${metrics.portionsSold.toLocaleString('id-ID')} Porsi`;
  const displayAvg = `Rp ${metrics.avgOrder.toLocaleString('id-ID')}`;
  const ordersSubtitle = `Dari ${metrics.orderCount} pesanan`;
  const avgSubtitle = metrics.orderCount
    ? `~${(metrics.portionsSold / metrics.orderCount).toFixed(1)} menu / order`
    : 'Belum ada pesanan';

  return (
    <div className={className}>
      {/* 1) Total Penjualan */}
      <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col justify-between shadow-2xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-ink-secondary font-medium">Total Penjualan</span>
          <div className="w-8 h-8 rounded-full bg-emerald-50 text-accent flex items-center justify-center">
            <DollarSign className="w-4 h-4" />
          </div>
        </div>
        <div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-ink">
            {displaySales}
          </div>
          <div className="text-[11px] text-ink-secondary mt-1">Tidak termasuk yang dibatalkan</div>
        </div>
      </div>

      {/* 2) Pesanan Selesai */}
      <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col justify-between shadow-2xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-ink-secondary font-medium">Pesanan Selesai</span>
          <div className="w-8 h-8 rounded-full bg-emerald-50 text-accent flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-ink">
            {displayOrders}
          </div>
          <div className="text-[11px] text-ink-secondary mt-1">
            Dibatalkan: <span className="font-bold font-mono">{voidCount}</span>
          </div>
        </div>
      </div>

      {/* 3) Porsi Terjual */}
      <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col justify-between shadow-2xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-ink-secondary font-medium">Porsi Terjual</span>
          <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center">
            <Utensils className="w-4 h-4" />
          </div>
        </div>
        <div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-ink">
            {displayPortions}
          </div>
          <div className="text-[11px] text-ink-secondary mt-1">
            {ordersSubtitle}
          </div>
        </div>
      </div>

      {/* 4) Rata-rata Order */}
      <div className="bg-surface border border-border rounded-2xl p-4 flex flex-col justify-between shadow-2xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-ink-secondary font-medium">Rata-rata Order</span>
          <div className="w-8 h-8 rounded-full bg-purple-50 text-purple-700 flex items-center justify-center">
            <Clock3 className="w-4 h-4" />
          </div>
        </div>
        <div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-ink">
            {displayAvg}
          </div>
          <div className="text-[11px] text-ink-secondary mt-1">
            {avgSubtitle}
          </div>
        </div>
      </div>
    </div>
  );
};
