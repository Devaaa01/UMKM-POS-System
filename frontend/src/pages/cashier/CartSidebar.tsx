import React from 'react';
import { usePos } from '../../context/PosContext';

export interface CartSidebarProps {
  onProcessOrder: () => void;
  isProcessing?: boolean;
}

export const CartSidebar: React.FC<CartSidebarProps> = ({ onProcessOrder, isProcessing = false }) => {
  const {
    cart,
    orderType,
    setOrderType,
    customerNote,
    setCustomerNote,
    updateCartQty,
    updateCartItemNote,
    clearCart,
    cartSubtotal,
    cartTotalItems,
    getProductStock,
  } = usePos();

  return (
    <aside className="w-80 flex-shrink-0 bg-surface border border-border rounded-xl sticky top-20 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="p-3.5 border-b border-border flex items-center justify-between bg-subtle">
        <div>
          <h3 className="text-xs font-bold text-ink uppercase tracking-wider">
            Pesanan Kasir
          </h3>
          <span className="text-[11px] text-ink-secondary" id="desktop-cart-count-label">
            {cartTotalItems} item dipilih
          </span>
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="text-[11px] text-ink-secondary hover:text-ink btn-touch cursor-pointer"
        >
          Kosongkan
        </button>
      </div>

      {/* Order Type Selector */}
      <div className="p-2.5 border-b border-border bg-surface">
        <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold">
          <button
            type="button"
            id="order-type-dinein"
            onClick={() => setOrderType('dine_in')}
            className={`btn-touch py-1.5 rounded-md border text-center transition cursor-pointer ${
              orderType === 'dine_in'
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-border bg-surface text-ink-secondary hover:text-ink'
            }`}
          >
            Makan Sini
          </button>

          <button
            type="button"
            id="order-type-takeaway"
            onClick={() => setOrderType('takeaway')}
            className={`btn-touch py-1.5 rounded-md border text-center transition cursor-pointer ${
              orderType === 'takeaway'
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-border bg-surface text-ink-secondary hover:text-ink'
            }`}
          >
            Bungkus
          </button>
        </div>
      </div>

      {/* Scrollable Cart Items List */}
      <div
        className="p-3 space-y-2 max-h-[340px] overflow-y-auto divide-y divide-border"
        id="desktop-cart-items-container"
      >
        {cart.length === 0 ? (
          <div className="py-12 text-center text-ink-tertiary text-xs">
            Keranjang kosong.
            <br />
            Pilih menu di sebelah kiri.
          </div>
        ) : (
          cart.map((item) => {
            const maxStock = getProductStock(item.product.id);
            const isMax = maxStock !== null && item.quantity >= maxStock;

            return (
              <div key={item.product.id} className="py-2.5 space-y-1.5 text-xs first:pt-0">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-ink">{item.product.name}</div>
                    <div className="font-mono text-[11px] text-ink-secondary">
                      Rp {(item.product.price * item.quantity).toLocaleString('id-ID')}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.product.id, -1)}
                      className="btn-touch w-5 h-5 rounded bg-subtle hover:bg-border text-ink flex items-center justify-center font-mono cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-4 text-center font-mono font-semibold text-ink">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.product.id, 1)}
                      disabled={isMax}
                      className={`btn-touch w-5 h-5 rounded flex items-center justify-center font-mono ${
                        isMax
                          ? 'bg-zinc-200 text-zinc-400 cursor-not-allowed'
                          : 'bg-accent text-white cursor-pointer'
                      }`}
                    >
                      +
                    </button>
                  </div>
                </div>
                <div>
                  <input
                    type="text"
                    placeholder="Catatan item (e.g. Sambal pisah / paha atas)..."
                    value={item.note || ''}
                    onChange={(e) => updateCartItemNote(item.product.id, e.target.value)}
                    className="w-full text-[11px] px-2 py-0.5 bg-subtle border border-border rounded text-ink placeholder:text-ink-tertiary focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="p-3 border-t border-border bg-subtle space-y-2">
        <div>
          <input
            type="text"
            id="order-customer-note"
            placeholder="Catatan pesanan customer (opsional)..."
            value={customerNote}
            onChange={(e) => setCustomerNote(e.target.value)}
            className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border rounded text-ink placeholder:text-ink-tertiary focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex justify-between items-baseline pt-1">
          <span className="text-xs text-ink-secondary">Total Tagihan</span>
          <span className="font-mono font-bold text-base text-ink" id="desktop-cart-total">
            Rp {cartSubtotal.toLocaleString('id-ID')}
          </span>
        </div>
        <button
          type="button"
          disabled={cart.length === 0 || isProcessing}
          onClick={onProcessOrder}
          className="btn-touch w-full py-2.5 px-3 rounded-lg bg-accent text-white hover:bg-accent-hover text-xs font-semibold text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProcessing ? 'Memproses...' : 'Proses Pesanan'}
        </button>
      </div>
    </aside>
  );
};
