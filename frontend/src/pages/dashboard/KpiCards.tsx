import React, { useMemo } from 'react';
import { DollarSign, CheckCircle2, Utensils, Clock3 } from 'lucide-react';
import { Timeframe, timeframeChartData, isTxInTimeframe } from './SalesOverviewChart';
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
  const baseline = timeframeChartData[timeframe] || timeframeChartData['30d'];

  const validTransactions = useMemo(() => {
    return (transactions || []).filter(
      (t) => !t.isVoided && isTxInTimeframe(t.timestamp, timeframe)
    );
  }, [transactions, timeframe]);

  const hasRealTransactions = validTransactions.length > 0;

  const totalSales = useMemo(() => {
    return validTransactions.reduce((acc, t) => acc + (t.total || 0), 0);
  }, [validTransactions]);

  const orderCount = validTransactions.length;

  const totalPortions = useMemo(() => {
    return validTransactions.reduce((acc, t) => {
      const portions = (t.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0);
      return acc + portions;
    }, 0);
  }, [validTransactions]);

  const avgOrder = orderCount > 0 ? Math.round(totalSales / orderCount) : 0;

  const displaySales = hasRealTransactions
    ? `Rp ${totalSales.toLocaleString('id-ID')}`
    : baseline.sales;

  const displayOrders = hasRealTransactions
    ? `${orderCount.toLocaleString('id-ID')} Order`
    : baseline.orders;

  const displayPortions = hasRealTransactions
    ? `${totalPortions.toLocaleString('id-ID')} Porsi`
    : baseline.portions;

  const displayAvg = hasRealTransactions
    ? `Rp ${avgOrder.toLocaleString('id-ID')}`
    : baseline.avg;

  const ordersSubtitle = hasRealTransactions
    ? `Dari ${orderCount} pesanan`
    : `Dari ${baseline.orders.toLowerCase()}`;

  const avgSubtitle = hasRealTransactions && orderCount > 0
    ? `~${(totalPortions / orderCount).toFixed(1)} menu / order`
    : '~2.9 menu / order';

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
          <div className="text-[11px] text-accent-text mt-1 flex items-center gap-1">
            <span>&uarr; 14%</span>
            <span className="text-ink-tertiary">vs hari lalu</span>
          </div>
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
            Status: <span className="font-bold text-accent-text font-mono">100% Selesai</span>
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
