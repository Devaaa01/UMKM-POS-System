import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, Utensils, X } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { Product, Category } from '../../types';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { productIngredientMap as initialProductIngredientMap } from '../../data/seedData';

export const MenuList: React.FC = () => {
  const {
    products,
    deleteProduct,
    toggleProductAvailability,
    setIsAddMenuModalOpen,
    setEditingProduct,
    getProductStock,
    ingredients,
    productIngredientMap,
    categories,
    deleteCategory,
    showToast,
  } = usePos();

  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('semua');

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'semua') return products;
    return products.filter(
      (p) => p.category && p.category.toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [products, selectedCategory]);

  const handleAddNew = () => {
    setEditingProduct(null);
    setIsAddMenuModalOpen(true);
  };

  const handleEdit = (item: Product) => {
    setEditingProduct(item);
    setIsAddMenuModalOpen(true);
  };

  const confirmDelete = () => {
    if (!deletingProduct) return;
    deleteProduct(deletingProduct.id);
    showToast(`Menu "${deletingProduct.name}" berhasil dihapus.`);
    setDeletingProduct(null);
  };

  const confirmDeleteCategory = () => {
    if (!deletingCategory) return;
    deleteCategory(deletingCategory.id);
    if (selectedCategory.toLowerCase() === deletingCategory.id.toLowerCase()) {
      setSelectedCategory('semua');
    }
    setDeletingCategory(null);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-surface border border-border p-3.5 rounded-xl flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-ink">Daftar Menu Warung</h2>
          <p className="text-xs text-ink-secondary">
            Atur nama, kategori, harga jual, dan ketersediaan stok
          </p>
        </div>

        {/* Desktop Add Button */}
        <button
          type="button"
          onClick={handleAddNew}
          className="hidden md:flex btn-touch bg-accent hover:bg-accent-hover text-white text-xs font-semibold px-3 py-1.5 rounded-lg items-center gap-1.5 flex-shrink-0 cursor-pointer"
          title="Tambah Menu"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tambah Menu</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 text-xs">
        {categories.map((cat) => {
          const isActive = selectedCategory.toLowerCase() === cat.id.toLowerCase();
          const isCoreCategory = ['semua', 'ayam', 'nila', 'lele', 'tambahan', 'minuman'].includes(
            cat.id.toLowerCase()
          );
          const count =
            cat.id === 'semua'
              ? products.length
              : products.filter(
                  (p) => p.category && p.category.toLowerCase() === cat.id.toLowerCase()
                ).length;

          return (
            <div
              key={cat.id}
              className={`inline-flex items-center rounded-lg border transition text-xs whitespace-nowrap ${
                isActive
                  ? 'bg-accent text-white font-semibold shadow-2xs border-accent'
                  : 'bg-surface text-ink-secondary border-border hover:bg-subtle font-medium'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className="btn-touch px-3 py-1.5 flex items-center gap-1.5 cursor-pointer"
              >
                <span>{cat.name}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActive
                      ? 'bg-white/20 text-white font-bold'
                      : 'bg-subtle text-ink-tertiary'
                  }`}
                >
                  {count}
                </span>
              </button>
              {!isCoreCategory && (
                <button
                  type="button"
                  title={`Hapus kategori ${cat.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeletingCategory(cat);
                  }}
                  className={`p-1 mr-1 rounded hover:bg-rose-500 hover:text-white transition cursor-pointer ${
                    isActive ? 'text-white/80' : 'text-ink-tertiary hover:bg-rose-50 hover:text-rose-600'
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Menu List Container */}
      <div className="bg-surface border border-border rounded-xl divide-y divide-border overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-xs text-ink-secondary">
              Tidak ada menu pada kategori ini.
            </p>
          </div>
        ) : (
          filteredProducts.map((item) => {
            const stock = getProductStock(item.id);
            const isHabis = !item.isAvailable || (stock !== null && stock === 0);
            const isMenipis = !isHabis && stock !== null && stock > 0 && stock <= 5;

            let dotColor = 'bg-emerald-500';
            let badgeClass = 'bg-accent-soft text-accent-text';
            let badgeText = 'Ready';

            if (isHabis) {
              dotColor = 'bg-rose-500';
              badgeClass = 'bg-rose-50 text-rose-700';
              badgeText = 'Habis';
            } else if (isMenipis) {
              dotColor = 'bg-amber-400';
              badgeClass = 'bg-amber-50 text-amber-700 border border-amber-200';
              badgeText = 'Menipis';
            }

            const rawRecipe =
              productIngredientMap[item.id] ||
              initialProductIngredientMap[item.id] ||
              [];

            const recipeItems =
              rawRecipe.length > 0
                ? rawRecipe
                : item.category &&
                  item.category.toLowerCase() !== 'minuman' &&
                  item.category.toLowerCase() !== 'tambahan'
                ? [{ ingredientId: 1, amount: 1 }]
                : [];

            return (
              <div
                key={item.id}
                className="p-2.5 sm:p-3.5 flex items-center justify-between text-xs hover:bg-subtle transition-colors gap-1.5 sm:gap-2"
              >
                {/* Left Info with Thumbnail */}
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-lg overflow-hidden bg-subtle border border-border flex-shrink-0 flex items-center justify-center">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <Utensils className="w-4 h-4 text-ink-tertiary" />
                    )}
                  </div>

                  {/* Menu Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-xs truncate text-ink">
                        {item.name}
                      </span>
                      {/* Mobile indicator dot: Green (Ready), Yellow (Menipis), Red (Habis) */}
                      <span
                        className={`sm:hidden w-2 h-2 rounded-full flex-shrink-0 ${dotColor}`}
                        title={badgeText}
                      />
                      {/* Desktop text badge */}
                      <span
                        className={`hidden sm:inline-flex text-[9px] sm:text-[10px] font-mono px-1.5 py-0.5 rounded flex-shrink-0 ${badgeClass}`}
                      >
                        {badgeText}
                      </span>
                    </div>

                    <p className="text-[11px] text-ink-secondary truncate line-clamp-1 mt-0.5">
                      Rp {item.price.toLocaleString('id-ID')}
                      {item.description ? ` • ${item.description}` : ''}
                    </p>

                    {/* Display connected recipe ingredients if any */}
                    {recipeItems.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap mt-1">
                        <span className="text-[10px] text-ink-tertiary">Bahan:</span>
                        {recipeItems.map((r, rIdx) => {
                          const ing =
                            ingredients.find(
                              (i) => String(i.id) === String(r.ingredientId)
                            ) ||
                            ingredients.find(
                              (i) =>
                                i.category &&
                                i.category.toLowerCase() ===
                                  item.category.toLowerCase()
                            );
                          if (!ing) return null;
                          return (
                            <span
                              key={rIdx}
                              className="text-[9px] font-mono px-1.5 py-0.2 bg-subtle text-ink-secondary border border-border/80 rounded"
                            >
                              {r.amount}x {ing.name}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-1 flex-shrink-0">
                  {/* Availability Toggle Button */}
                  <button
                    type="button"
                    onClick={() => toggleProductAvailability(item.id)}
                    className="btn-touch text-[10px] sm:text-xs px-2 py-1 rounded border border-border hover:bg-subtle cursor-pointer"
                  >
                    {item.isAvailable ? 'Set Habis' : 'Set Ready'}
                  </button>

                  {/* Action buttons: Edit and Delete */}
                  <button
                    type="button"
                    onClick={() => handleEdit(item)}
                    title="Edit Menu"
                    className="btn-touch p-1 text-ink-secondary hover:text-ink cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingProduct(item)}
                    title="Hapus Menu"
                    className="btn-touch p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <ConfirmModal
        isOpen={deletingProduct !== null}
        onClose={() => setDeletingProduct(null)}
        onConfirm={confirmDelete}
        title="Hapus Menu"
        message={`Apakah Anda yakin ingin menghapus menu "${deletingProduct?.name}" dari katalog kasir?`}
        confirmLabel="Hapus Menu"
        cancelLabel="Batal"
        variant="danger"
      />

      <ConfirmModal
        isOpen={deletingCategory !== null}
        onClose={() => setDeletingCategory(null)}
        onConfirm={confirmDeleteCategory}
        title="Hapus Kategori"
        message={`Apakah Anda yakin ingin menghapus kategori "${deletingCategory?.name}"? Menu pada kategori ini akan otomatis dipindahkan ke kategori Tambahan.`}
        confirmLabel="Hapus Kategori"
        cancelLabel="Batal"
        variant="danger"
      />
    </div>
  );
};
