import React from 'react';
import { usePos } from '../../context/PosContext';

export interface CartDrawerProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onProcessOrder: () => void;
  isProcessing?: boolean;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onOpen,
  onClose,
  onProcessOrder,
  isProcessing = false,
}) => {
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

  const handleProcessOrder = () => {
    // The drawer is closed by the parent once the order is in the queue
    onProcessOrder();
  };

  return (
    <>
      {cart.length > 0 && !isOpen && (
        <div id="floating-cart-bar" className="lg:hidden fixed bottom-14 left-3 right-3 z-30 max-w-md mx-auto">
          <div
            onClick={onOpen}
            className="btn-touch cursor-pointer bg-ink text-white rounded-xl p-3 flex items-center justify-between shadow-xs border border-zinc-800"
          >
            <div className="flex items-center gap-2.5">
              <span id="cart-pill-count" className="bg-accent-soft text-accent-text text-xs px-2 py-0.5 rounded font-mono font-bold">
                {cartTotalItems}
              </span>
              <span className="text-xs text-zinc-300">Total:</span>
              <span id="cart-pill-total" className="text-xs font-mono font-bold text-white">
                Rp {cartSubtotal.toLocaleString('id-ID')}
              </span>
            </div>
            <span className="text-xs font-semibold text-accent-soft">
              Lihat Keranjang &rarr;
            </span>
          </div>
        </div>
      )}

      {isOpen && (
        <>
          <div
            id="cart-sheet-backdrop"
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs"
          />
          <div
            id="cart-sheet"
            className="sheet-transition fixed bottom-0 left-0 right-0 z-50 bg-surface rounded-t-2xl border-t border-border shadow-lg max-h-[80%] flex flex-col max-w-lg mx-auto"
          >
            <div
              className="w-full flex items-center justify-center pt-2.5 pb-1 cursor-grab"
              onClick={onClose}
            >
              <span className="w-10 h-1 bg-border rounded-full" />
            </div>

            <div className="px-4 py-2 flex items-center justify-between border-b border-border">
              <span className="text-xs font-bold text-ink" id="cart-item-count-label">
                {cartTotalItems} Menu Dipilih
              </span>
              <button
                type="button"
                onClick={clearCart}
                className="text-xs text-ink-secondary hover:text-ink btn-touch cursor-pointer"
              >
                Kosongkan
              </button>
            </div>

            <div className="p-2.5 border-b border-border bg-surface">
              <div className="grid grid-cols-2 gap-1.5 text-xs font-semibold">
                <button
                  type="button"
                  id="mobile-order-type-dinein"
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
                  id="mobile-order-type-takeaway"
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

            <div
              className="flex-1 overflow-y-auto p-4 space-y-2 divide-y divide-border"
              id="cart-items-container"
            >
              {cart.length === 0 ? (
                <div className="py-8 text-center text-ink-tertiary text-xs">
                  Keranjang belanja kosong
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
                            Rp {item.product.price.toLocaleString('id-ID')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.product.id, -1)}
                            className="btn-touch w-6 h-6 rounded bg-subtle text-ink font-mono cursor-pointer"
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
                            className={`btn-touch w-6 h-6 rounded font-mono ${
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
                          placeholder="Catatan item (e.g. Sambal pisah)..."
                          value={item.note || ''}
                          onChange={(e) => updateCartItemNote(item.product.id, e.target.value)}
                          className="w-full text-[11px] px-2 py-1 bg-subtle border border-border rounded text-ink placeholder:text-ink-tertiary focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 bg-subtle border-t border-border space-y-2">
              <div>
                <input
                  type="text"
                  id="mobile-order-customer-note"
                  placeholder="Catatan pesanan customer (opsional)..."
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border rounded text-ink placeholder:text-ink-tertiary focus:bg-white focus:outline-none"
                />
              </div>
              <div className="flex justify-between items-baseline text-xs pt-1">
                <span className="text-ink-secondary">Total Tagihan</span>
                <span className="font-mono font-bold text-base text-ink" id="cart-total-tagihan">
                  Rp {cartSubtotal.toLocaleString('id-ID')}
                </span>
              </div>
              <button
                type="button"
                disabled={cart.length === 0 || isProcessing}
                onClick={handleProcessOrder}
                className="btn-touch w-full py-2.5 bg-accent text-white hover:bg-accent-hover text-xs font-semibold rounded-lg text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? 'Memproses...' : 'Proses Pesanan'}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
};
