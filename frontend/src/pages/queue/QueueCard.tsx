import React from 'react';
import { QueueOrder } from '../../types';

interface QueueCardProps {
  order: QueueOrder;
  queuePosition?: number;
  onComplete?: (id: string) => void;
  onReopen?: (id: string) => void;
  isCompleted?: boolean;
}

export const QueueCard: React.FC<QueueCardProps> = ({
  order,
  queuePosition,
  onComplete,
  onReopen,
  isCompleted = false,
}) => {
  const formatTime = (time: string): string => {
    if (!time) return '';
    if (/^\d{1,2}[:.]\d{2}$/.test(time.trim())) {
      return time.trim();
    }
    const d = new Date(time);
    if (!isNaN(d.getTime())) {
      return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    }
    return time;
  };

  const isDineIn = order.orderType === 'dine_in';
  const displayPosition = queuePosition !== undefined ? queuePosition : order.orderNumber;

  return (
    <div className="bg-surface border border-border rounded-xl p-4 flex flex-col justify-between shadow-2xs space-y-3">
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
              isDineIn
                ? 'text-accent-text bg-accent-soft'
                : 'text-amber-800 bg-amber-50'
            }`}
          >
            {isDineIn ? 'Makan Sini' : 'Bungkus'}
          </span>
          <span
            className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
              isCompleted
                ? 'bg-subtle text-ink-secondary border border-border'
                : 'bg-accent-soft text-accent-text border border-accent-border'
            }`}
          >
            #{displayPosition}
          </span>
        </div>

        <div className="flex items-baseline justify-between text-xs text-ink-secondary pt-2">
          <span className="font-mono font-bold text-sm text-ink">
            #{displayPosition}
          </span>
          <span className="text-[11px] font-mono">{formatTime(order.createdAt)}</span>
        </div>

        <div className="mt-2.5 space-y-1.5 text-xs text-ink">
          {order.items.map((item, idx) => (
            <div key={idx} className="border-b border-border/40 pb-1">
              <div className="font-semibold flex justify-between">
                <span>
                  {item.quantity}x {item.product.name}
                </span>
              </div>
              {item.note && (
                <div className="text-[10px] text-accent-text font-medium bg-accent-soft/40 px-1.5 py-0.5 rounded mt-0.5">
                  {item.note}
                </div>
              )}
            </div>
          ))}
        </div>

        {order.customerNote && (
          <div className="mt-2 p-2 bg-subtle rounded border border-border text-[11px] text-ink">
            <span className="font-bold text-ink-secondary block text-[10px] uppercase">
              Catatan Pelanggan:
            </span>
            {order.customerNote}
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-border flex gap-2">
        {isCompleted ? (
          <button
            type="button"
            onClick={() => onReopen?.(order.id)}
            className="bg-subtle text-ink hover:bg-border text-xs py-2 rounded-lg font-medium w-full transition cursor-pointer"
          >
            Kembalikan ke Antrean ↺
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onComplete?.(order.id)}
            className="btn-touch flex-1 py-2 bg-accent hover:bg-accent-hover text-white rounded-lg font-medium text-xs transition cursor-pointer"
          >
            Selesaikan Pesanan ✓
          </button>
        )}
      </div>
    </div>
  );
};
