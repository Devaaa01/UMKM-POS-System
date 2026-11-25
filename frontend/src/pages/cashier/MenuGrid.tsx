import React, { useState, useMemo } from 'react';
import { Search, X, UtensilsCrossed } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { MenuCard } from './MenuCard';

export const MenuGrid: React.FC = () => {
  const { products, categories, cart, addToCart, updateCartQty } = usePos();
  const [selectedCategory, setSelectedCategory] = useState<string>('semua');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const cartQtyMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of cart) {
      map.set(item.product.id, item.quantity);
    }
    return map;
  }, [cart]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const cat = selectedCategory.toLowerCase();

    return products.filter((product) => {
      const matchCat =
        cat === 'semua' ||
        cat === 'all' ||
        product.category.toLowerCase() === cat;

      const matchSearch =
        query === '' ||
        product.name.toLowerCase().includes(query) ||
        (product.description && product.description.toLowerCase().includes(query));

      return matchCat && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  return (
    <div className="space-y-3">
      {/* Search and Category Filter Bar */}
      <div className="bg-surface border border-border p-2.5 rounded-xl flex flex-col sm:flex-row gap-2">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 text-ink-tertiary" size={14} />
          <input
            type="text"
            id="menu-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari menu (e.g. Ayam, Bebek, Es Teh)..."
            className="w-full pl-8 pr-8 py-1.5 bg-subtle border border-border rounded-lg text-xs text-ink placeholder:text-ink-tertiary focus:bg-surface focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary hover:text-ink p-0.5 rounded cursor-pointer"
              aria-label="Bersihkan pencarian"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-xs" id="cashier-category-bar">
          {categories.map((cat) => {
            const isActive = selectedCategory.toLowerCase() === cat.id.toLowerCase();
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`category-pill btn-touch px-2.5 py-1.5 rounded-md whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-accent text-white font-medium'
                    : 'bg-surface text-ink-secondary border border-border hover:bg-subtle'
                }`}
                data-cat={cat.id}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid of Menu Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5" id="menu-grid">
        {filteredProducts.length === 0 ? (
          <div className="col-span-full py-12 text-center text-ink-tertiary text-xs">
            Tidak ada menu yang sesuai pencarian
          </div>
        ) : (
          filteredProducts.map((product) => {
            const inCartQty = cartQtyMap.get(product.id) || 0;
            return (
              <MenuCard
                key={product.id}
                product={product}
                inCartQty={inCartQty}
                onAdd={() => addToCart(product)}
                onMinus={() => updateCartQty(product.id, -1)}
              />
            );
          })
        )}
      </div>
    </div>
  );
};
