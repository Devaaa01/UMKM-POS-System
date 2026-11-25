import React from 'react';
import { usePos } from '../../context/PosContext';

export const StockWidget: React.FC = () => {
  const { ingredients, setActiveTab, setManageSubTab } = usePos();

  const handleKelolaStok = () => {
    setActiveTab('manage');
    setManageSubTab('stock');
  };

  // Take the first 9 ingredients for the 3x3 grid
  const displayIngredients = ingredients.slice(0, 9);

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 shadow-2xs space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <div>
          <h4 className="text-xs font-bold text-ink uppercase tracking-wider">
            Pantau Stok Bahan
          </h4>
          <p className="text-[11px] text-ink-secondary">
            Ketersediaan bahan baku utama warung
          </p>
        </div>
        <button
          type="button"
          onClick={handleKelolaStok}
          className="btn-touch text-xs font-semibold text-accent-text hover:underline flex items-center gap-0.5"
        >
          Kelola Stok &rarr;
        </button>
      </div>

      {/* 3x3 Chip Grid - NO vertical scrollbar */}
      <div className="grid grid-cols-3 gap-2 pt-1">
        {displayIngredients.map((ing) => {
          let dotClass = 'bg-accent';
          let textClass = 'text-accent-text';

          if (ing.stock <= 0) {
            dotClass = 'bg-rose-500';
            textClass = 'text-rose-600 font-bold';
          } else if (ing.stock <= (ing.minStock || 5)) {
            dotClass = 'bg-amber-500';
            textClass = 'text-amber-700 font-bold';
          }

          return (
            <div
              key={ing.id}
              className="p-2 rounded-xl bg-subtle border border-border flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] font-mono text-ink-secondary truncate uppercase font-semibold">
                  {ing.tag || ing.id}
                </span>
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotClass}`} />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-ink truncate leading-tight">
                  {ing.name}
                </div>
                <div className={`text-xs font-mono font-bold ${textClass} mt-0.5 truncate`}>
                  {ing.stock}{' '}
                  <span className="text-[9px] font-normal text-ink-secondary font-sans">
                    {ing.unit}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
