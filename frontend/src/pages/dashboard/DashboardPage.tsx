import React, { useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { timeframeRange } from './dashboardMetrics';
import { PeakHoursChart } from './PeakHoursChart';
import { AiAssistantPanel } from './ai/AiAssistantPanel';
import { SalesOverviewChart, Timeframe } from './SalesOverviewChart';
import { KpiCards } from './KpiCards';
import { TopSellingTable } from './TopSellingTable';
import { StockWidget } from './StockWidget';
import { DistributionDonuts } from './DistributionDonuts';

export const DashboardPage: React.FC = () => {
  const { setActiveTab, transactions } = usePos();
  const [timeframe, setTimeframe] = useState<Timeframe>('30d');

  // Format current date in Indonesian
  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="space-y-4 pb-24 md:pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-ink">
            Ringkasan Operasional
          </h2>
          <p className="text-xs text-ink-secondary">
            {todayFormatted}
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('cashier')}
            className="btn-touch px-3 py-1.5 bg-accent hover:bg-accent-hover text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shadow-2xs"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Buka Kasir POS</span>
          </button>
        </div>
      </div>

      {/* Top Section: Sales Chart & 4 KPI Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <SalesOverviewChart
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
        />
        <KpiCards timeframe={timeframe} />
      </div>

      <AiAssistantPanel />

      <PeakHoursChart transactions={transactions} range={timeframeRange(timeframe)} />

      {/* Bottom Section: Top Selling Table on left, Distribution & Stock on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <TopSellingTable />
        <div className="lg:col-span-5 space-y-4">
          <DistributionDonuts timeframe={timeframe} />
          <StockWidget />
        </div>
      </div>
    </div>
  );
};
