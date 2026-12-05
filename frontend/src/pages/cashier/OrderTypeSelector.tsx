import React from 'react';
import { usePos } from '../../context/PosContext';
import { ORDER_TYPES, orderTypeLabel } from '../../utils/channels';

/** Sales channel of the order being built. `idPrefix` keeps ids unique between cart layouts. */
export const OrderTypeSelector: React.FC<{ idPrefix?: string }> = ({ idPrefix = '' }) => {
  const { orderType, setOrderType } = usePos();

  return (
    <div className="p-2.5 border-b border-border bg-surface">
      <div className="grid grid-cols-3 gap-1.5 text-xs font-semibold">
        {ORDER_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            id={`${idPrefix}order-type-${type === 'dine_in' ? 'dinein' : type}`}
            aria-pressed={orderType === type}
            onClick={() => setOrderType(type)}
            className={`btn-touch py-1.5 rounded-md border text-center transition cursor-pointer ${
              orderType === type
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-border bg-surface text-ink-secondary hover:text-ink'
            }`}
          >
            {orderTypeLabel(type)}
          </button>
        ))}
      </div>
    </div>
  );
};
