import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { Ingredient } from '../../types';

export const IngredientFormModal: React.FC = () => {
  const {
    isAddIngredientModalOpen,
    setIsAddIngredientModalOpen,
    editingIngredient,
    setEditingIngredient,
    addIngredient,
    updateIngredient,
    categories,
    addCategory,
    showToast,
  } = usePos();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('ayam');
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [unit, setUnit] = useState('porsi');
  const [stock, setStock] = useState<number>(20);
  const [error, setError] = useState('');

  // Synchronize form when editingIngredient changes or modal opens
  useEffect(() => {
    if (editingIngredient) {
      setName(editingIngredient.name);
      setCategory(editingIngredient.category);
      setUnit(editingIngredient.unit);
      setStock(editingIngredient.stock);
      setIsNewCategory(false);
      setNewCategoryName('');
      setError('');
    } else {
      setName('');
      const defaultCat = categories.find((c) => c.id !== 'semua')?.id || 'ayam';
      setCategory(defaultCat);
      setIsNewCategory(false);
      setNewCategoryName('');
      setUnit('porsi');
      setStock(20);
      setError('');
    }
  }, [editingIngredient, isAddIngredientModalOpen, categories]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isAddIngredientModalOpen) {
        handleClose();
      }
    };
    if (isAddIngredientModalOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAddIngredientModalOpen]);

  const handleClose = () => {
    setIsAddIngredientModalOpen(false);
    setEditingIngredient(null);
    setError('');
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === '__new__') {
      setIsNewCategory(true);
      setCategory('__new__');
    } else {
      setIsNewCategory(false);
      setCategory(val);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Nama bahan baku wajib diisi');
      return;
    }

    let resolvedCategory = category;
    if (isNewCategory) {
      const trimmedCat = newCategoryName.trim();
      if (!trimmedCat) {
        setError('Nama kategori baru wajib diisi');
        return;
      }
      const catId = trimmedCat.toLowerCase().replace(/\s+/g, '-');
      addCategory({ id: catId, name: trimmedCat });
      resolvedCategory = catId;
    }

    const tag = resolvedCategory.toUpperCase();
    const parsedStock = Math.max(0, Number(stock) || 0);

    if (editingIngredient) {
      const updated: Ingredient = {
        ...editingIngredient,
        name: trimmedName,
        category: resolvedCategory,
        unit: unit.trim() || 'porsi',
        stock: parsedStock,
        tag,
      };
      updateIngredient(updated);
    } else {
      const newId = Date.now();
      const newIngredient: Ingredient = {
        id: newId,
        name: trimmedName,
        category: resolvedCategory,
        unit: unit.trim() || 'porsi',
        stock: parsedStock,
        tag,
        minStock: 5,
        initialStock: parsedStock,
      };
      addIngredient(newIngredient);
    }

    showToast(`Bahan baku "${trimmedName}" berhasil disimpan.`);
    handleClose();
  };

  if (!isAddIngredientModalOpen) return null;

  // Distinct category list excluding 'semua'
  const availableCategories = categories.filter((c) => c.id !== 'semua');
  const hasCurrentCat = availableCategories.some((c) => c.id === category);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-surface w-full max-w-sm rounded-xl p-5 space-y-3.5 border border-border shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <h3 className="text-sm font-bold text-ink">
            {editingIngredient ? 'Edit Bahan Baku' : 'Tambah Bahan Baku'}
          </h3>
          <button
            type="button"
            onClick={handleClose}
            className="text-ink-secondary hover:text-ink btn-touch cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-ink-secondary mb-1">Nama Bahan Baku</label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              required
              placeholder="e.g. Bebek Potong"
              className="w-full px-3 py-1.5 bg-subtle border border-border rounded-lg text-xs text-ink focus:bg-surface focus:outline-accent"
              autoFocus
            />
            {error && <p className="mt-1 text-[11px] text-rose-600 font-medium">{error}</p>}
          </div>

          <div>
            <label className="block font-medium text-ink-secondary mb-1">
              Kategori Menu Terkait
            </label>
            <select
              value={category}
              onChange={handleCategoryChange}
              className="w-full px-2.5 py-1.5 bg-subtle border border-border rounded-lg text-xs text-ink focus:bg-surface focus:outline-accent cursor-pointer"
            >
              {!hasCurrentCat && category && category !== '__new__' && (
                <option value={category} className="capitalize">
                  {category}
                </option>
              )}
              {availableCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
              <option value="__new__">+ Kategori Baru...</option>
            </select>
            {isNewCategory && (
              <div className="mt-1.5">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Ketik kategori baru (e.g. Bebek)"
                  className="w-full px-2.5 py-1.5 bg-surface border border-accent rounded-lg text-xs text-ink focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-ink-secondary mb-1">Satuan</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                required
                placeholder="e.g. ekor / porsi"
                className="w-full px-3 py-1.5 bg-subtle border border-border rounded-lg text-xs text-ink focus:bg-surface focus:outline-accent"
              />
            </div>

            <div>
              <label className="block font-medium text-ink-secondary mb-1">Jumlah Stok Awal</label>
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(Math.max(0, parseInt(e.target.value, 10) || 0))}
                required
                placeholder="10"
                className="w-full px-3 py-1.5 bg-subtle border border-border rounded-lg text-xs font-mono text-ink focus:bg-surface focus:outline-accent"
              />
            </div>
          </div>

          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="btn-touch flex-1 py-2 bg-subtle text-ink font-medium rounded-lg hover:bg-border/60 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn-touch flex-1 py-2 bg-accent text-white font-medium rounded-lg hover:bg-accent-hover transition cursor-pointer"
            >
              Simpan Bahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
