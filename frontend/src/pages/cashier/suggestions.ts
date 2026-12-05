import type { MenuSuggestionResponse } from '../../services/api';
import type { Product } from '../../types';

export const suggestionTitle = (strategy: MenuSuggestionResponse['strategy']): string =>
  strategy === 'co_occurrence' ? 'Sering dipesan bersama' : 'Menu terlaris';

/** The menus to offer: known here, on sale, in stock and not already in the cart. At most 3. */
export function pickSuggestions(
  items: MenuSuggestionResponse['items'],
  products: Product[],
  cartIds: number[],
  stockOf: (productId: number) => number | null
): Product[] {
  const picked: Product[] = [];
  for (const item of items) {
    const product = products.find((p) => p.id === item.product_id);
    if (!product || !product.isAvailable || cartIds.includes(product.id) || stockOf(product.id) === 0) continue;
    picked.push(product);
    if (picked.length === 3) break;
  }
  return picked;
}
