import React, { useState, useRef, useEffect, useMemo } from 'react';
import { usePos } from '../../context/PosContext';
import { QueueCard } from './QueueCard';
import { CheckoutModal } from '../cashier/CheckoutModal';
import { InvoiceModal } from '../../components/invoice/InvoiceModal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { QueueOrder, Transaction } from '../../types';
import { playKitchenChime } from '../../utils/audioAlert';
import { formatOrderNumber } from '../../utils/orderNumber';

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

type ViewMode = 'active' | 'delivered' | 'payment' | 'done';

// Handed to the customer. Data from before this change may still say 'completed'
// (the former "Selesai Disajikan" stage); it is treated the same way.
const isDelivered = (order: QueueOrder): boolean =>
  order.status === 'delivered' || order.status === 'completed';

// Older data has no paymentStatus and counts as paid.
const isUnpaid = (order: QueueOrder): boolean => order.paymentStatus === 'unpaid';

export const QueuePage: React.FC = () => {
  const { queueOrders, deliverQueueOrder, sendQueueOrderToPayment, cancelQueueOrder, showToast } =
    usePos();
  const [viewMode, setViewMode] = useState<ViewMode>('active');
  const [payingOrder, setPayingOrder] = useState<QueueOrder | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<QueueOrder | null>(null);
  const [paidTx, setPaidTx] = useState<Transaction | null>(null);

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

  // Delivered but not paid yet: they continue with "Lanjut Pembayaran"
  const deliveredOrders = useMemo(() => {
    return queueOrders
      .filter((o) => isDelivered(o) && isUnpaid(o))
      .sort((a, b) => parseOrderTime(b.createdAt) - parseOrderTime(a.createdAt));
  }, [queueOrders]);

  // Delivered and paid: nothing left to do
  const doneOrders = useMemo(() => {
    return queueOrders
      .filter((o) => isDelivered(o) && !isUnpaid(o))
      .sort((a, b) => parseOrderTime(b.createdAt) - parseOrderTime(a.createdAt));
  }, [queueOrders]);

  // Sent to the cashier with "Lanjut Pembayaran", waiting to be paid
  const paymentOrders = useMemo(() => {
    return queueOrders
      .filter((o) => o.status === 'billing')
      .sort((a, b) => parseOrderTime(a.createdAt) - parseOrderTime(b.createdAt));
  }, [queueOrders]);

  const activeCount = activeOrders.length;
  const deliveredCount = deliveredOrders.length;
  const paymentCount = paymentOrders.length;
  const doneCount = doneOrders.length;

  // Ring for any order that is new to the active queue, even if another one just left it
  const seenActiveRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    const seen = seenActiveRef.current;
    if (seen && activeOrders.some((o) => !seen.has(o.id))) {
      playKitchenChime();
    }
    seenActiveRef.current = new Set(activeOrders.map((o) => o.id));
  }, [activeOrders]);

  const handleDeliver = (order: QueueOrder) => {
    deliverQueueOrder(order.id);
    showToast(`Pesanan ${formatOrderNumber(order.orderNumber)} sudah diantarkan`);
  };

  const handleContinueToPayment = (order: QueueOrder) => {
    sendQueueOrderToPayment(order.id);
    setViewMode('payment');
    showToast(`Pesanan ${formatOrderNumber(order.orderNumber)} masuk Pembayaran`);
  };

  const displayedOrders =
    viewMode === 'active'
      ? activeOrders
      : viewMode === 'delivered'
        ? deliveredOrders
        : viewMode === 'payment'
          ? paymentOrders
          : doneOrders;

  const tabClass = (mode: ViewMode): string =>
    `flex-1 sm:flex-none px-2 sm:px-4 py-1.5 text-xs leading-tight ${
      viewMode === mode
        ? 'bg-surface text-ink font-semibold shadow-2xs border border-border rounded-lg'
        : 'text-ink-secondary'
    }`;

  return (
    <div className="space-y-4 pb-24 md:pb-8">
      <div className="bg-surface border border-border p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-bold text-ink">Antrean Pesanan Dapur</h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            Daftar pesanan aktif yang perlu disiapkan dapur (berurutan dari yang pertama masuk).
          </p>
          {paymentCount > 0 && viewMode !== 'payment' && (
            <button
              type="button"
              id="queue-payment-hint"
              onClick={() => setViewMode('payment')}
              className="text-[11px] text-rose-700 font-medium mt-1 underline underline-offset-2 cursor-pointer text-left"
            >
              {paymentCount} pesanan menunggu pembayaran. Buka tab Pembayaran
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto bg-subtle p-1 rounded-xl border border-border">
          <button type="button" onClick={() => setViewMode('active')} className={tabClass('active')}>
            Antrean Aktif ({activeCount})
          </button>
          <button type="button" onClick={() => setViewMode('delivered')} className={tabClass('delivered')}>
            Sudah Diantarkan ({deliveredCount})
          </button>
          <button type="button" onClick={() => setViewMode('payment')} className={tabClass('payment')}>
            Pembayaran ({paymentCount})
          </button>
          <button type="button" onClick={() => setViewMode('done')} className={tabClass('done')}>
            Selesai ({doneCount})
          </button>
        </div>
      </div>

      {displayedOrders.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {displayedOrders.map((order, idx) => (
            <QueueCard
              key={order.id}
              order={order}
              queuePosition={idx + 1}
              view={viewMode === 'done' ? 'delivered' : viewMode}
              onDeliver={() => handleDeliver(order)}
              onContinueToPayment={() => handleContinueToPayment(order)}
              onPay={() => setPayingOrder(order)}
              onCancel={() => setCancellingOrder(order)}
            />
          ))}
        </div>
      ) : (
        <div className="col-span-full py-16 text-center text-ink-tertiary text-xs bg-surface border border-border rounded-xl">
          {viewMode === 'active'
            ? 'Tidak ada antrean pesanan aktif saat ini'
            : viewMode === 'delivered'
              ? 'Tidak ada pesanan yang sudah diantarkan dan belum dibayar'
              : viewMode === 'payment'
                ? 'Tidak ada pesanan yang menunggu pembayaran'
                : 'Belum ada pesanan yang selesai'}
        </div>
      )}

      {/* Payment for an unpaid (open bill) order */}
      <CheckoutModal
        isOpen={payingOrder !== null}
        order={payingOrder}
        onClose={() => setPayingOrder(null)}
        onSuccess={(tx) => {
          setPayingOrder(null);
          setPaidTx(tx);
        }}
      />

      {/* Receipt after payment: print, WhatsApp, PNG */}
      <InvoiceModal
        isOpen={paidTx !== null}
        onClose={() => setPaidTx(null)}
        transaction={paidTx}
      />

      <ConfirmModal
        isOpen={cancellingOrder !== null}
        onClose={() => setCancellingOrder(null)}
        onConfirm={() => {
          if (cancellingOrder) {
            void cancelQueueOrder(cancellingOrder.id);
          }
        }}
        title={`Batalkan pesanan ${cancellingOrder ? formatOrderNumber(cancellingOrder.orderNumber) : ''}?`}
        message="Pesanan dihapus dari antrean dan stok bahan baku dikembalikan. Pesanan ini belum dibayar, jadi tidak ada transaksi yang tercatat di laporan."
        confirmLabel="Batalkan Pesanan"
        cancelLabel="Kembali"
        variant="danger"
      />
    </div>
  );
};
