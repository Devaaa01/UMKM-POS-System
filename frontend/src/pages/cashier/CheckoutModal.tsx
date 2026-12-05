import React, { useState, useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { PaymentMethod, QueueOrder, Transaction } from '../../types';
import { getQuickCashOptions } from '../../utils/quickCash';
import { formatOrderNumber } from '../../utils/orderNumber';
import { isAppOrder, orderTypeLabel } from '../../utils/channels';

export interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The unpaid queue order being paid. */
  order?: QueueOrder | null;
  onSuccess?: (transaction: Transaction) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  order = null,
  onSuccess,
}) => {
  const { payQueueOrder, showToast } = usePos();

  const total = order?.total ?? 0;
  const [chosenMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const isApp = order ? isAppOrder(order.orderType) : false;
  const paymentMethod: PaymentMethod = isApp ? 'platform' : chosenMethod;
  const [cashReceived, setCashReceived] = useState<number | ''>(total);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const quickCashOptions = useMemo(() => getQuickCashOptions(total), [total]);

  useEffect(() => {
    if (isOpen) {
      setCashReceived(total);
      setPaymentMethod('cash');
      setIsSubmitting(false);
    }
  }, [isOpen, total, order?.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const receivedAmount = typeof cashReceived === 'number' ? cashReceived : 0;
  const changeAmount = receivedAmount - total;
  const isCashShort = paymentMethod === 'cash' && receivedAmount < total;
  const isSubmitDisabled = !order || isCashShort || isSubmitting;

  const handleQuickCash = (val: 'exact' | number) => {
    if (val === 'exact') {
      setCashReceived(total);
    } else {
      setCashReceived(val);
    }
  };

  const handleCompleteTransaction = async () => {
    if (!order || isSubmitting) return;

    if (isCashShort) {
      showToast('Nominal uang tunai yang diterima kurang!');
      return;
    }

    setIsSubmitting(true);
    const tx = await payQueueOrder(order.id, {
      paymentMethod,
      cashReceived: paymentMethod === 'cash' ? receivedAmount : total,
    });
    setIsSubmitting(false);
    if (!tx) return;

    onClose();
    if (onSuccess) {
      onSuccess(tx);
    }
  };

  return (
    <div
      id="checkout-modal"
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface w-full max-w-sm rounded-xl p-5 space-y-4 border border-border shadow-md"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <div>
            <h3 className="text-sm font-bold text-ink">Konfirmasi Pembayaran</h3>
            {order && (
              <p className="text-[11px] text-ink-secondary mt-0.5" id="checkout-order-label">
                Pesanan {formatOrderNumber(order.orderNumber)} ·{' '}
                {orderTypeLabel(order.orderType)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-secondary hover:text-ink btn-touch cursor-pointer"
            aria-label="Tutup"
          >
            <X size={16} />
          </button>
        </div>

        {order && order.items.length > 0 && (
          <ul className="text-xs text-ink space-y-0.5" id="checkout-order-items">
            {order.items.map((item, idx) => (
              <li key={`${item.product.id}-${idx}`} className="flex justify-between gap-2">
                <span className="truncate">
                  {item.quantity}x {item.product.name}
                </span>
                <span className="font-mono text-ink-secondary flex-shrink-0">
                  Rp {(item.product.price * item.quantity).toLocaleString('id-ID')}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="bg-subtle p-3 rounded-lg text-center border border-border">
          <span className="text-xs text-ink-secondary block">Total Tagihan</span>
          <span
            className="text-2xl font-bold font-mono text-ink mt-0.5 block"
            id="checkout-amount-display"
          >
            Rp {total.toLocaleString('id-ID')}
          </span>
        </div>

        {order && isApp ? (
          <p
            id="platform-payment-info"
            className="bg-accent-soft text-accent-text border border-accent rounded-lg p-2.5 text-xs text-center"
          >
            Dibayar lewat aplikasi {orderTypeLabel(order.orderType)}. Uang tidak masuk laci kas.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
            <button
              type="button"
              id="pay-method-cash"
              onClick={() => setPaymentMethod('cash')}
              className={`btn-touch py-2 rounded-lg border cursor-pointer transition ${
                paymentMethod === 'cash'
                  ? 'border-accent bg-accent-soft text-accent-text'
                  : 'border-border bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              Uang Tunai
            </button>
            <button
              type="button"
              id="pay-method-qris"
              onClick={() => setPaymentMethod('qris')}
              className={`btn-touch py-2 rounded-lg border cursor-pointer transition ${
                paymentMethod === 'qris'
                  ? 'border-accent bg-accent-soft text-accent-text'
                  : 'border-border bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              QRIS Statis
            </button>
          </div>
        )}

        {paymentMethod === 'cash' && (
          <div id="cash-payment-form" className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-ink-secondary mb-1">
                Nominal Diterima (Rp)
              </label>
              <input
                type="number"
                id="cash-received-input"
                value={cashReceived === '' ? '' : cashReceived}
                onChange={(e) => {
                  const val = e.target.value;
                  setCashReceived(val === '' ? '' : Number(val));
                }}
                placeholder="0"
                className="w-full text-lg font-mono font-bold px-3 py-2 bg-subtle border border-border rounded-lg text-ink focus:bg-surface focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-xs font-mono font-medium">
              {quickCashOptions.map((opt, idx) => (
                <button
                  key={`${opt.label}-${idx}`}
                  type="button"
                  onClick={() => handleQuickCash(opt.value)}
                  className="btn-touch py-1.5 bg-subtle hover:bg-border rounded border border-border cursor-pointer transition text-center"
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div
              className={`p-2.5 rounded-lg border flex justify-between items-center text-xs transition-colors ${
                isCashShort
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-subtle border border-border text-ink'
              }`}
            >
              <span className={isCashShort ? 'font-medium text-rose-700' : 'text-ink-secondary'}>
                Kembalian:
              </span>
              <span
                id="cash-change-display"
                className={`font-mono font-bold ${isCashShort ? 'text-rose-600' : 'text-ink'}`}
              >
                {isCashShort
                  ? `Kurang Rp ${(total - receivedAmount).toLocaleString('id-ID')}`
                  : `Rp ${changeAmount.toLocaleString('id-ID')}`}
              </span>
            </div>

            {isCashShort && (
              <div className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200 rounded-md p-1.5 text-center font-medium">
                Nominal uang tunai kurang Rp {(total - receivedAmount).toLocaleString('id-ID')}
              </div>
            )}
          </div>
        )}

        {paymentMethod === 'qris' && (
          <div id="qris-payment-form" className="text-center space-y-2 py-2">
            <div className="w-36 h-36 mx-auto p-2 bg-surface border border-border rounded-lg flex items-center justify-center">
              <svg
                className="text-ink w-full h-full"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect width="6" height="6" x="2" y="2" rx="1" />
                <rect width="6" height="6" x="16" y="2" rx="1" />
                <rect width="6" height="6" x="2" y="16" rx="1" />
                <path d="M22 16h-4a2 2 0 0 0-2 2v4m6 0v.01M12 7v3a2 2 0 0 1-2 2H7m-5 0h.01M12 2h.01M12 16v.01M16 12h1m5 0v.01M12 22v-2" />
              </svg>
            </div>
            <p className="text-xs text-ink-secondary">Scan QRIS Toko Ayam Cabe Ijo</p>
          </div>
        )}

        <button
          type="button"
          onClick={handleCompleteTransaction}
          disabled={isSubmitDisabled}
          className="btn-touch w-full py-2.5 bg-accent text-white hover:bg-accent-hover text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
        >
          {isSubmitting ? 'Memproses...' : 'Selesaikan Transaksi'}
        </button>
      </div>
    </div>
  );
};
