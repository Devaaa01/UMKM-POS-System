import React, { useState, useRef, useEffect, useMemo } from 'react';
import { usePos } from '../../context/PosContext';
import { QueueCard } from './QueueCard';
import { playKitchenChime } from '../../utils/audioAlert';

const parseOrderTime = (timeStr: string): number => {
  if (!timeStr) return 0;
  if (/^\d{1,2}[:.]\d{2}$/.test(timeStr.trim())) {
    const [h, m] = timeStr.trim().split(/[:.]/).map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }
  const parsed = new Date(timeStr).getTime();
  return isNaN(parsed) ? 0 : parsed;
};

export const QueuePage: React.FC = () => {
  const { queueOrders, completeQueueOrder, reopenQueueOrder, showToast } = usePos();
  const [viewMode, setViewMode] = useState<'active' | 'completed'>('active');

  const activeOrders = useMemo(() => {
    return queueOrders
      .filter((o) => o.status === 'active')
      .sort((a, b) => {
        const timeA = parseOrderTime(a.createdAt);
        const timeB = parseOrderTime(b.createdAt);
        if (timeA !== timeB) return timeA - timeB;
        return a.orderNumber - b.orderNumber;
      });
  }, [queueOrders]);

  const completedOrders = useMemo(() => {
    return queueOrders
      .filter((o) => o.status === 'completed')
      .sort((a, b) => {
        const timeA = parseOrderTime(a.createdAt);
        const timeB = parseOrderTime(b.createdAt);
        return timeB - timeA;
      });
  }, [queueOrders]);

  const activeCount = activeOrders.length;
  const completedCount = completedOrders.length;

  const prevActiveCountRef = useRef(activeCount);
  useEffect(() => {
    if (activeCount > prevActiveCountRef.current) {
      playKitchenChime();
    }
    prevActiveCountRef.current = activeCount;
  }, [activeCount]);

  const handleComplete = (id: string, queuePosition: number) => {
    completeQueueOrder(id);
    showToast(`Pesanan #${queuePosition} selesai disajikan.`);
  };

  const displayedOrders = viewMode === 'active' ? activeOrders : completedOrders;

  return (
    <div className="space-y-4 pb-24 md:pb-8">
      <div className="bg-surface border border-border p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-bold text-ink">Antrean Pesanan Dapur</h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            Daftar pesanan aktif yang perlu disiapkan dapur (berurutan dari yang pertama masuk).
          </p>
        </div>
        <div className="inline-flex bg-subtle p-1 rounded-xl border border-border">
          <button
            type="button"
            onClick={() => setViewMode('active')}
            className={viewMode === 'active' ? 'bg-surface text-ink font-semibold shadow-2xs border border-border px-4 py-1.5 rounded-lg text-xs' : 'text-ink-secondary px-4 py-1.5 text-xs'}
          >
            Antrean Aktif ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('completed')}
            className={viewMode === 'completed' ? 'bg-surface text-ink font-semibold shadow-2xs border border-border px-4 py-1.5 rounded-lg text-xs' : 'text-ink-secondary px-4 py-1.5 text-xs'}
          >
            Selesai Disajikan ({completedCount})
          </button>
        </div>
      </div>

      {displayedOrders.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {displayedOrders.map((order, idx) => {
            const queuePosition = idx + 1;
            return (
              <QueueCard
                key={order.id}
                order={order}
                queuePosition={queuePosition}
                isCompleted={viewMode === 'completed'}
                onComplete={(id) => handleComplete(id, queuePosition)}
                onReopen={(id) => reopenQueueOrder(id)}
              />
            );
          })}
        </div>
      ) : (
        <div className="col-span-full py-16 text-center text-ink-tertiary text-xs bg-surface border border-border rounded-xl">
          {viewMode === 'active'
            ? 'Tidak ada antrean pesanan aktif saat ini'
            : 'Belum ada pesanan yang selesai disajikan'}
        </div>
      )}
    </div>
  );
};
