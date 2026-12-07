import React from 'react';
import { QueueOrder } from '../../types';
import { formatOrderNumber } from '../../utils/orderNumber';
import { orderTypeLabel } from '../../utils/channels';

/** The queue tab a card is shown in: it decides which buttons the card offers. */
export type QueueCardView = 'active' | 'delivered' | 'payment';

interface QueueCardProps {
  order: QueueOrder;
  queuePosition?: number;
  /** Defaults from the order status: cooking, waiting at the cashier, or delivered. */
  view?: QueueCardView;
  onDeliver?: (id: string) => void;
  onContinueToPayment?: (id: string) => void;
  onPay?: (id: string) => void;
  onCancel?: (id: string) => void;
}

export const QueueCard: React.FC<QueueCardProps> = ({
  order,
  queuePosition,
  view,
  onDeliver,
  onContinueToPayment,
  onPay,
  onCancel,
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
  const isUnpaid = order.paymentStatus === 'unpaid';
  const cardView: QueueCardView =
    view ??
    (order.status === 'active' ? 'active' : order.status === 'billing' ? 'payment' : 'delivered');
  // Delivered orders can no longer be undone; unpaid ones continue to payment
  const hasActions = cardView !== 'delivered' || isUnpaid;
  const displayPosition = queuePosition !== undefined ? queuePosition : order.orderNumber;

  return (
    <div className="bg-surface border border-border rounded-xl p-4 flex flex-col justify-between shadow-2xs space-y-3">
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <div className="flex items-center gap-1.5">
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                isDineIn
                  ? 'text-accent-text bg-accent-soft'
                  : 'text-amber-800 bg-amber-50'
              }`}
            >
              {orderTypeLabel(order.orderType)}
            </span>
            {isUnpaid && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded text-rose-700 bg-rose-50 border border-rose-200">
                Belum Bayar
              </span>
            )}
            {order.paymentStatus === 'paid' && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded text-accent-text bg-accent-soft border border-accent-border">
                Lunas
              </span>
            )}
          </div>
          <span
            className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
              cardView === 'active'
                ? 'bg-accent-soft text-accent-text border border-accent-border'
                : 'bg-subtle text-ink-secondary border border-border'
            }`}
          >
            #{displayPosition}
          </span>
        </div>

        <div className="flex items-baseline justify-between text-xs text-ink-secondary pt-2">
          <span className="font-mono font-bold text-sm text-ink">
            Pesanan {formatOrderNumber(order.orderNumber)}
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

      {hasActions && (
        <div className="pt-2 border-t border-border">
          {cardView === 'active' && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onDeliver?.(order.id)}
                className="btn-touch flex-1 py-2 bg-accent hover:bg-accent-hover text-white rounded-lg font-medium text-xs transition cursor-pointer"
              >
                Sudah Diantarkan ✓
              </button>
              {isUnpaid && (
                <button
                  type="button"
                  onClick={() => onCancel?.(order.id)}
                  className="btn-touch py-2 px-3 border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg font-medium text-xs transition cursor-pointer"
                >
                  Batalkan
                </button>
              )}
            </div>
          )}
          {cardView === 'delivered' && isUnpaid && (
            <button
              type="button"
              onClick={() => onContinueToPayment?.(order.id)}
              className="btn-touch w-full py-2 bg-accent hover:bg-accent-hover text-white rounded-lg font-medium text-xs transition cursor-pointer"
            >
              Lanjut Pembayaran →
            </button>
          )}
          {cardView === 'payment' && (
            <button
              type="button"
              onClick={() => onPay?.(order.id)}
              className="btn-touch w-full py-2 bg-ink hover:bg-zinc-800 text-white rounded-lg font-medium text-xs transition cursor-pointer"
            >
              Bayar Rp {order.total.toLocaleString('id-ID')}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
