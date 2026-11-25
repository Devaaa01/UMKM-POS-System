import React, { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { Ingredient } from '../../types';
import { ConfirmModal } from '../../components/ui/ConfirmModal';

export const StockList: React.FC = () => {
  const {
    ingredients,
    adjustStock,
    setExactStock,
    deleteIngredient,
    setIsAddIngredientModalOpen,
    setEditingIngredient,
    showToast,
  } = usePos();

  const [deletingIngredient, setDeletingIngredient] = useState<Ingredient | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('semua');

  const stockCategories = useMemo(() => {
    const cats = [{ id: 'semua', name: 'Semua' }];
    const seen = new Set<string>();
    ingredients.forEach((ing) => {
      const c = (ing.category || 'ekstra').toLowerCase();
      if (!seen.has(c)) {
        seen.add(c);
        cats.push({ id: c, name: c.charAt(0).toUpperCase() + c.slice(1) });
      }
    });
    return cats;
  }, [ingredients]);

  const filteredIngredients = useMemo(() => {
    if (selectedCategory === 'semua') return ingredients;
    return ingredients.filter(
      (ing) => (ing.category || '').toLowerCase() === selectedCategory.toLowerCase()
    );
  }, [ingredients, selectedCategory]);

  const handleAddNew = () => {
    setEditingIngredient(null);
    setIsAddIngredientModalOpen(true);
  };

  const handleEdit = (item: Ingredient) => {
    setEditingIngredient(item);
    setIsAddIngredientModalOpen(true);
  };

  const confirmDelete = () => {
    if (!deletingIngredient) return;
    deleteIngredient(deletingIngredient.id);
    showToast(`Bahan baku "${deletingIngredient.name}" berhasil dihapus.`);
    setDeletingIngredient(null);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-surface border border-border p-3.5 rounded-xl flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-ink">Kelola Stok Toko</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Pantau dan atur sisa bahan baku warung. Berkurang otomatis saat pesanan kasir diproses.
          </p>
        </div>

        {/* Desktop Add Button */}
        <button
          type="button"
          onClick={handleAddNew}
          className="hidden md:flex btn-touch bg-accent hover:bg-accent-hover text-white text-xs font-semibold px-3 py-1.5 rounded-lg items-center gap-1.5 flex-shrink-0 cursor-pointer"
          title="Tambah Bahan Baku"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tambah Bahan</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 text-xs">
        {stockCategories.map((cat) => {
          const isActive = selectedCategory.toLowerCase() === cat.id.toLowerCase();
          const count =
            cat.id === 'semua'
              ? ingredients.length
              : ingredients.filter(
                  (i) => (i.category || '').toLowerCase() === cat.id.toLowerCase()
                ).length;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`btn-touch px-3 py-1.5 rounded-lg whitespace-nowrap transition cursor-pointer text-xs flex items-center gap-1.5 ${
                isActive
                  ? 'bg-accent text-white font-semibold shadow-2xs'
                  : 'bg-surface text-ink-secondary border border-border hover:bg-subtle font-medium'
              }`}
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
          );
        })}
      </div>

      {/* Stock List Container */}
      <div className="bg-surface border border-border rounded-xl divide-y divide-border overflow-hidden">
        {filteredIngredients.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-xs text-ink-secondary">
              Tidak ada bahan baku pada kategori ini.
            </p>
          </div>
        ) : (
          filteredIngredients.map((item) => {
            const isHabis = item.stock <= 0;
            const isMenipis = item.stock > 0 && item.stock <= 5;
            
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

            return (
              <div
                key={item.id}
                className="p-2.5 sm:p-3.5 flex items-center justify-between text-xs hover:bg-subtle transition-colors gap-1.5 sm:gap-2"
              >
                {/* Left Info */}
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-lg bg-subtle border border-border flex-shrink-0 flex items-center justify-center font-mono font-bold text-[9px] sm:text-[10px] text-ink-secondary uppercase tracking-tight">
                    {item.tag || String(item.id).slice(0, 4).toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-xs text-ink truncate">
                        {item.name}
                      </span>
                      {/* Mobile indicator dot: Green (Ready), Yellow (Menipis), Red (Habis) */}
                      <span
                        className={`sm:hidden w-2 h-2 rounded-full flex-shrink-0 ${dotColor}`}
                        title={badgeText}
                      />
                      {/* Desktop text badge */}
                      <span
                        className={`hidden sm:inline-flex text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold flex-shrink-0 ${badgeClass}`}
                      >
                        {badgeText}
                      </span>
                    </div>

                    <p className="font-mono text-[11px] text-ink-secondary mt-0.5 truncate">
                      Sisa: <span className="font-bold">{item.stock} {item.unit}</span>
                    </p>
                  </div>
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => adjustStock(item.id, -1)}
                    disabled={item.stock <= 0}
                    title="Kurangi 1"
                    className="btn-touch w-6 h-6 sm:w-7 sm:h-7 rounded border border-border hover:bg-border text-ink font-mono font-bold text-xs flex items-center justify-center cursor-pointer disabled:opacity-40"
                  >
                    -
                  </button>

                  <input
                    type="number"
                    min="0"
                    value={item.stock}
                    onChange={(e) =>
                      setExactStock(item.id, parseInt(e.target.value, 10) || 0)
                    }
                    className="w-8 sm:w-12 py-0.5 sm:py-1 text-center font-mono font-bold text-xs bg-subtle border border-border rounded text-ink focus:bg-white focus:border-accent"
                  />

                  <button
                    type="button"
                    onClick={() => adjustStock(item.id, 1)}
                    title="Tambah 1"
                    className="btn-touch w-6 h-6 sm:w-7 sm:h-7 rounded border border-border hover:bg-border text-ink font-mono font-bold text-xs flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEdit(item)}
                    title="Edit Bahan"
                    className="btn-touch p-1 sm:p-1.5 text-ink-secondary hover:text-ink hover:bg-subtle rounded cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingIngredient(item)}
                    title="Hapus Bahan"
                    className="btn-touch p-1 sm:p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded cursor-pointer"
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
        isOpen={deletingIngredient !== null}
        onClose={() => setDeletingIngredient(null)}
        onConfirm={confirmDelete}
        title="Hapus Bahan Baku"
        message={`Apakah Anda yakin ingin menghapus bahan baku "${deletingIngredient?.name}"? Menu yang terhubung dengan bahan ini akan otomatis disesuaikan.`}
        confirmLabel="Hapus Bahan"
        cancelLabel="Batal"
        variant="danger"
      />
    </div>
  );
};
