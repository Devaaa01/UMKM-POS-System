import React from 'react';
import { Utensils } from 'lucide-react';
import { Product } from '../../types';
import { usePos } from '../../context/PosContext';

export interface MenuCardProps {
  product: Product;
  inCartQty: number;
  onAdd: () => void;
  onMinus: () => void;
}

export const MenuCard: React.FC<MenuCardProps> = ({
  product,
  inCartQty,
  onAdd,
  onMinus,
}) => {
  const { getProductStock } = usePos();
  const stock = getProductStock(product.id);
  const isAvailable = product.isAvailable && (stock === null || stock > 0);
  const isMaxInCart = stock !== null && inCartQty >= stock;

  return (
    <div
      className={`bg-surface border ${
        inCartQty > 0 ? 'border-accent bg-accent-soft/20' : 'border-border'
      } rounded-xl p-3 flex flex-col justify-between relative shadow-2xs`}
    >
      <div>
        {/* Photo frame */}
        <div className="w-full h-28 sm:h-32 rounded-lg overflow-hidden bg-subtle mb-2.5 relative flex items-center justify-center border border-border/50">
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-ink-tertiary bg-subtle select-none">
              <Utensils className="w-5 h-5 text-ink-tertiary/60" />
              <span className="text-[10px] font-mono mt-1.5 text-ink-tertiary">
                Belum ada foto
              </span>
            </div>
          )}

          {/* Category tag pill */}
          <span className="absolute top-2 left-2 text-[10px] font-mono font-medium text-ink bg-white/95 px-1.5 py-0.5 rounded border border-black/5 shadow-2xs">
            {product.tag || product.category.toUpperCase()}
          </span>

          {/* Cart quantity badge */}
          {inCartQty > 0 && (
            <span className="absolute top-2 right-2 font-mono text-[10px] font-bold text-accent-text bg-white px-2 py-0.5 rounded-full border border-accent shadow-2xs">
              {inCartQty}x
            </span>
          )}
        </div>

        {/* Product Info */}
        <h4 className="font-bold text-xs text-ink line-clamp-1">{product.name}</h4>
        {product.description && (
          <p className="text-[11px] text-ink-secondary line-clamp-1 mt-0.5">
            {product.description}
          </p>
        )}

        {/* Stock info badge */}
        {stock !== null && (
          <span
            className={`inline-flex mt-2 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${
              stock > 0
                ? stock <= 5
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-accent-soft text-accent-text'
                : 'bg-rose-50 text-rose-600'
            }`}
          >
            {stock > 0 ? `Sisa ${stock} porsi` : 'Habis'}
          </span>
        )}
      </div>

      {/* Bottom Bar: Price & Stepper */}
      <div className="mt-2.5 pt-2 border-t border-border flex items-center justify-between gap-1">
        <span className="font-mono font-bold text-xs text-ink">
          Rp {product.price.toLocaleString('id-ID')}
        </span>

        {isAvailable ? (
          <div className="flex items-center gap-1">
            {inCartQty > 0 ? (
              <>
                <button
                  type="button"
                  onClick={onMinus}
                  title="Kurangi"
                  aria-label="Kurangi"
                  className="btn-touch w-6 h-6 rounded bg-subtle hover:bg-border text-ink flex items-center justify-center font-mono font-bold text-xs border border-border cursor-pointer"
                >
                  -
                </button>
                <span className="w-4 text-center font-mono font-bold text-xs text-ink">
                  {inCartQty}
                </span>
              </>
            ) : (
              <button
                type="button"
                disabled
                aria-label="Kurangi"
                className="w-6 h-6 rounded bg-subtle/50 text-ink-tertiary flex items-center justify-center font-mono font-bold text-xs border border-border/40 opacity-30 cursor-not-allowed"
              >
                -
              </button>
            )}

            <button
              type="button"
              onClick={onAdd}
              disabled={isMaxInCart}
              title="Tambah"
              aria-label="Tambah"
              className={`btn-touch w-6 h-6 rounded flex items-center justify-center font-mono font-bold text-xs ${
                isMaxInCart
                  ? 'bg-zinc-200 text-zinc-400 cursor-not-allowed'
                  : 'bg-accent hover:bg-accent-hover text-white cursor-pointer'
              }`}
            >
              +
            </button>
          </div>
        ) : (
          <span className="text-[10px] font-mono text-rose-600 bg-rose-50 px-1 rounded">
            Habis
          </span>
        )}
      </div>
    </div>
  );
};
