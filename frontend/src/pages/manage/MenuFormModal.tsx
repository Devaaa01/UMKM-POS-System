import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { Product, RecipeItem } from '../../types';
import { compressImage } from '../../utils/imageCompressor';
import { productIngredientMap as initialProductIngredientMap } from '../../data/seedData';

interface MenuFormState {
  name: string;
  category: string;
  isNewCategory: boolean;
  newCategoryName: string;
  price: number;
  description: string;
  isAvailable: boolean;
  image: string;
  error: string;
}

const initialFormState: MenuFormState = {
  name: '', category: 'ayam', isNewCategory: false, newCategoryName: '',
  price: 20000, description: '', isAvailable: true, image: '', error: '',
};

export const MenuFormModal: React.FC = () => {
  const {
    isAddMenuModalOpen, setIsAddMenuModalOpen, editingProduct, setEditingProduct,
    addProduct, updateProduct, categories, addCategory, showToast,
    ingredients, productIngredientMap, setProductRecipe,
  } = usePos();

  const [form, setForm] = useState<MenuFormState>(initialFormState);
  const [selectedIngredients, setSelectedIngredients] = useState<Record<number, number>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingProduct) {
      setForm({
        name: editingProduct.name, category: editingProduct.category, isNewCategory: false,
        newCategoryName: '', price: editingProduct.price, description: editingProduct.description || '',
        isAvailable: editingProduct.isAvailable, image: editingProduct.image || '', error: '',
      });

      const currentRecipe =
        productIngredientMap[editingProduct.id] ||
        initialProductIngredientMap[editingProduct.id] ||
        [];

      if (currentRecipe.length > 0) {
        const initialMap: Record<number, number> = {};
        currentRecipe.forEach((r) => {
          initialMap[r.ingredientId] = r.amount;
        });
        setSelectedIngredients(initialMap);
      } else {
        const cat = editingProduct.category.toLowerCase();
        const matchingIng = ingredients.find(
          (i) => i.category && i.category.toLowerCase() === cat
        );
        if (matchingIng) {
          setSelectedIngredients({ [matchingIng.id]: 1 });
        } else {
          setSelectedIngredients({});
        }
      }
    } else {
      const defaultCat = categories.find((c) => c.id !== 'semua')?.id || 'ayam';
      setForm({ ...initialFormState, category: defaultCat });

      const matchingIng = ingredients.find(
        (i) => i.category && i.category.toLowerCase() === defaultCat.toLowerCase()
      );
      if (matchingIng) {
        setSelectedIngredients({ [matchingIng.id]: 1 });
      } else {
        setSelectedIngredients({});
      }
    }
  }, [editingProduct, isAddMenuModalOpen, categories, productIngredientMap, ingredients]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isAddMenuModalOpen) handleClose();
    };
    if (isAddMenuModalOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAddMenuModalOpen]);

  const handleClose = () => {
    setIsAddMenuModalOpen(false);
    setEditingProduct(null);
    setForm((prev) => ({ ...prev, error: '' }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setForm((prev) => ({ ...prev, category: val, isNewCategory: val === '__new__' }));
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setForm((prev) => ({ ...prev, error: 'File harus berupa format gambar' }));
      return;
    }
    try {
      const compressed = await compressImage(file);
      setForm((prev) => ({ ...prev, image: compressed, error: '' }));
    } catch {
      setForm((prev) => ({ ...prev, error: 'Gagal mengompres gambar' }));
      showToast('Gagal mengompres gambar');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setForm((prev) => ({ ...prev, error: 'Nama menu wajib diisi' }));
      return;
    }

    let resolvedCategory = form.category;
    if (form.isNewCategory) {
      const trimmedCat = form.newCategoryName.trim();
      if (!trimmedCat) {
        setForm((prev) => ({ ...prev, error: 'Nama kategori baru wajib diisi' }));
        return;
      }
      const catId = trimmedCat.toLowerCase().replace(/\s+/g, '-');
      addCategory({ id: catId, name: trimmedCat });
      resolvedCategory = catId;
    }

    const tag = resolvedCategory.toUpperCase();
    const parsedPrice = Math.max(0, Number(form.price) || 0);

    const recipeItems: RecipeItem[] = Object.entries(selectedIngredients).map(
      ([ingId, amt]) => ({
        ingredientId: Number(ingId),
        amount: Number(amt),
      })
    );

    let productId: number;
    if (editingProduct) {
      productId = editingProduct.id;
      updateProduct({
        ...editingProduct,
        name: trimmedName,
        category: resolvedCategory,
        price: parsedPrice,
        description: form.description.trim(),
        image: form.image || '',
        isAvailable: form.isAvailable,
        tag: editingProduct.tag || tag,
      });
    } else {
      productId = Date.now();
      addProduct({
        id: productId,
        name: trimmedName,
        category: resolvedCategory,
        price: parsedPrice,
        description: form.description.trim(),
        image: form.image || '',
        isAvailable: form.isAvailable,
        tag,
      });
    }

    setProductRecipe(productId, recipeItems);

    showToast(`Menu "${trimmedName}" berhasil disimpan.`);
    handleClose();
  };

  if (!isAddMenuModalOpen) return null;

  const availableCategories = categories.filter((c) => c.id !== 'semua');
  const hasCurrentCat = availableCategories.some((c) => c.id === form.category);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-surface w-full max-w-sm rounded-xl p-5 space-y-3.5 border border-border shadow-lg max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2 border-b border-border flex-shrink-0">
          <h3 className="text-sm font-bold text-ink">{editingProduct ? 'Edit Menu' : 'Tambah Menu'}</h3>
          <button type="button" onClick={handleClose} className="text-ink-secondary hover:text-ink btn-touch cursor-pointer" aria-label="Tutup">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3 text-xs overflow-y-auto flex-1 pr-1">
          <div>
            <label className="block font-medium text-ink-secondary mb-1">Nama Menu</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value, error: '' }))}
              required
              placeholder="Nama makanan/minuman"
              className="w-full px-3 py-1.5 bg-subtle border border-border rounded-lg text-xs text-ink focus:bg-surface focus:outline-accent"
              autoFocus
            />
            {form.error && <p className="mt-1 text-[11px] text-rose-600 font-medium">{form.error}</p>}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-ink-secondary mb-1">Kategori</label>
              <select
                value={form.category}
                onChange={handleCategoryChange}
                className="w-full px-2.5 py-1.5 bg-subtle border border-border rounded-lg text-xs text-ink focus:bg-surface focus:outline-accent cursor-pointer"
              >
                {!hasCurrentCat && form.category && form.category !== '__new__' && (
                  <option value={form.category} className="capitalize">{form.category}</option>
                )}
                {availableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
                <option value="__new__">+ Tambah Kategori Baru...</option>
              </select>
              {form.isNewCategory && (
                <div className="mt-1.5">
                  <input
                    type="text"
                    value={form.newCategoryName}
                    onChange={(e) => setForm((prev) => ({ ...prev, newCategoryName: e.target.value }))}
                    placeholder="Ketik nama kategori baru (e.g. Bebek)"
                    className="w-full px-2.5 py-1.5 bg-surface border border-accent rounded-lg text-xs text-ink focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block font-medium text-ink-secondary mb-1">Harga (Rp)</label>
              <input
                type="number"
                min="0"
                step="500"
                value={form.price}
                onChange={(e) => setForm((prev) => ({ ...prev, price: Math.max(0, parseInt(e.target.value, 10) || 0) }))}
                required
                placeholder="25000"
                className="w-full px-3 py-1.5 bg-subtle border border-border rounded-lg text-xs font-mono text-ink focus:bg-surface focus:outline-accent"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-ink-secondary mb-1">Keterangan Singkat</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Sambal ijo ulek dan lalap"
              className="w-full px-3 py-1.5 bg-subtle border border-border rounded-lg text-xs text-ink focus:bg-surface focus:outline-accent"
            />
          </div>

          <div className="pt-1">
            <div className="flex items-center justify-between mb-1">
              <label className="block font-medium text-ink-secondary">
                Bahan Baku Resep
              </label>
              <span className="text-[10px] text-ink-tertiary">
                {Object.keys(selectedIngredients).length} bahan dipilih
              </span>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto p-2 bg-subtle rounded-lg border border-border">
              {ingredients.map((ing) => {
                const isChecked = selectedIngredients[ing.id] !== undefined;
                const amount = selectedIngredients[ing.id] || 1;
                return (
                  <div
                    key={ing.id}
                    className={`flex items-center justify-between p-1.5 rounded border text-xs transition ${
                      isChecked
                        ? 'bg-surface border-accent/40 shadow-2xs'
                        : 'bg-surface/50 border-border/60 hover:bg-surface'
                    }`}
                  >
                    <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0 select-none">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIngredients((prev) => ({ ...prev, [ing.id]: 1 }));
                          } else {
                            setSelectedIngredients((prev) => {
                              const next = { ...prev };
                              delete next[ing.id];
                              return next;
                            });
                          }
                        }}
                        className="rounded text-accent focus:ring-accent cursor-pointer"
                      />
                      <span className="font-semibold text-ink truncate text-[11px]">
                        {ing.name}
                      </span>
                    </label>

                    {isChecked && (
                      <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                        <span className="text-[10px] text-ink-secondary">Jml:</span>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={amount}
                          onChange={(e) => {
                            const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                            setSelectedIngredients((prev) => ({ ...prev, [ing.id]: val }));
                          }}
                          className="w-10 py-0.5 text-center font-mono font-bold text-xs bg-subtle border border-border rounded text-ink focus:outline-accent"
                        />
                        <span className="text-[10px] text-ink-secondary font-mono">
                          {ing.unit}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block font-medium text-ink-secondary mb-1">Foto Menu (Upload Gambar)</label>
            <div className="flex items-center gap-2.5">
              <div className="w-12 h-12 rounded-lg bg-subtle border border-border flex items-center justify-center overflow-hidden flex-shrink-0">
                {form.image ? <img src={form.image} alt="Preview" className="w-full h-full object-cover" /> : <span className="text-[9px] font-mono text-ink-tertiary">Foto</span>}
              </div>
              <div className="flex-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="w-full text-xs text-ink-secondary file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border file:border-border file:text-xs file:font-medium file:bg-surface file:text-ink hover:file:bg-subtle cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="font-medium text-ink-secondary">Ketersediaan</span>
            <div className="flex gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="menu-stock" value="ready" checked={form.isAvailable} onChange={() => setForm((prev) => ({ ...prev, isAvailable: true }))} className="text-accent" />
                <span>Ready</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="menu-stock" value="empty" checked={!form.isAvailable} onChange={() => setForm((prev) => ({ ...prev, isAvailable: false }))} className="text-accent" />
                <span>Habis</span>
              </label>
            </div>
          </div>

          <div className="pt-2 flex gap-2">
            <button type="button" onClick={handleClose} className="btn-touch flex-1 py-2 bg-subtle text-ink font-medium rounded-lg hover:bg-border/60 transition cursor-pointer">
              Batal
            </button>
            <button type="submit" className="btn-touch flex-1 py-2 bg-accent text-white font-medium rounded-lg hover:bg-accent-hover transition cursor-pointer">
              Simpan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
