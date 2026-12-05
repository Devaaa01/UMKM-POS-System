import React, { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePos } from '../../context/PosContext';
import { api, type MenuSuggestionResponse } from '../../services/api';
import { isOfflineToken } from '../dashboard/ai/aiView';
import { pickSuggestions, suggestionTitle } from './suggestions';

const PAUSE_AFTER_FAILURE_MS = 60_000;

/** Asks again when the set of menus in the cart changes, not their quantity. Failures stay silent. */
export function useMenuSuggestions(): MenuSuggestionResponse | null {
  const { cart } = usePos();
  const { user, token } = useAuth();
  const cartKey = cart.map((item) => item.product.id).sort((a, b) => a - b).join(',');
  const allowed = !!token && !isOfflineToken(token) && (user?.role === 'owner' || user?.role === 'kasir');
  const [result, setResult] = useState<MenuSuggestionResponse | null>(null);
  const pausedUntil = useRef(0);

  useEffect(() => {
    if (!allowed || !cartKey) {
      setResult(null);
      return;
    }
    if (Date.now() < pausedUntil.current) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api
        .aiRecommendations(cartKey.split(',').map(Number), controller.signal)
        .then((response) => {
          if (!controller.signal.aborted) setResult(response);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          // Asking on every tap while the AI is down would slow the server for the cashier
          pausedUntil.current = Date.now() + PAUSE_AFTER_FAILURE_MS;
          setResult(null);
        });
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [cartKey, allowed]);

  return result;
}

export const MenuSuggestions: React.FC<{ data: MenuSuggestionResponse | null }> = ({ data }) => {
  const { cart, products, addToCart, getProductStock } = usePos();
  if (!data || cart.length === 0) return null;

  const picked = pickSuggestions(data.items, products, cart.map((item) => item.product.id), getProductStock);
  if (picked.length === 0) return null;

  return (
    <div className="menu-suggestions px-3 py-2 border-t border-border space-y-1.5">
      <p className="text-xs text-ink-secondary">{suggestionTitle(data.strategy)}</p>
      <div className="flex gap-2 overflow-x-auto no-scrollbar lg:flex-wrap">
        {picked.map((product) => (
          <button
            key={product.id}
            type="button"
            onClick={() => addToCart(product)}
            className="btn-touch flex-shrink-0 min-h-[44px] lg:min-h-0 px-3 py-1.5 rounded-lg border border-accent-border bg-accent-soft text-accent-text text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {product.name} · Rp {product.price.toLocaleString('id-ID')}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
