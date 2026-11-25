import React, { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { usePos } from '../../context/PosContext';
import { StockList } from './StockList';
import { MenuList } from './MenuList';
import { IngredientFormModal } from './IngredientFormModal';
import { MenuFormModal } from './MenuFormModal';
import { exportDatabaseBackup, importDatabaseBackup } from '../../utils/dbBackup';
import { ConfirmModal } from '../../components/ui/ConfirmModal';

export const ManagePage: React.FC = () => {
  const {
    manageSubTab,
    setManageSubTab,
    ingredients,
    products,
    categories,
    productIngredientMap,
    transactions,
    queueOrders,
    restoreDatabaseState,
    showToast,
  } = usePos();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingRestoreData, setPendingRestoreData] = useState<any | null>(null);

  const handleBackup = () => {
    exportDatabaseBackup({
      ingredients,
      products,
      categories,
      productIngredientMap,
      transactions,
      queueOrders,
    });
    showToast('Database berhasil dicadangkan (downloaded).');
  };

  const handleRestoreClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const data = await importDatabaseBackup(file);
      setPendingRestoreData(data);
    } catch (err: any) {
      showToast(`Gagal membaca backup: ${err.message || 'Format tidak valid'}`);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const confirmRestore = () => {
    if (!pendingRestoreData) return;
    restoreDatabaseState(pendingRestoreData);
    showToast('Data toko dan transaksi berhasil dipulihkan dari backup.');
    setPendingRestoreData(null);
  };

  return (
    <div className="space-y-4 pb-24 md:pb-8">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-surface border border-border p-3.5 rounded-xl">
        <div className="inline-flex bg-subtle p-1 rounded-xl border border-border w-full sm:w-auto min-w-[280px]">
          <button
            type="button"
            onClick={() => setManageSubTab('stock')}
            className={`btn-touch flex-1 py-1.5 px-6 text-xs rounded-lg transition-all text-center select-none cursor-pointer ${
              manageSubTab === 'stock'
                ? 'bg-surface text-ink font-semibold shadow-2xs border border-border'
                : 'text-ink-secondary hover:text-ink font-medium'
            }`}
            aria-pressed={manageSubTab === 'stock'}
          >
            Kelola Stok
          </button>
          <button
            type="button"
            onClick={() => setManageSubTab('menu')}
            className={`btn-touch flex-1 py-1.5 px-6 text-xs rounded-lg transition-all text-center select-none cursor-pointer ${
              manageSubTab === 'menu'
                ? 'bg-surface text-ink font-semibold shadow-2xs border border-border'
                : 'text-ink-secondary hover:text-ink font-medium'
            }`}
            aria-pressed={manageSubTab === 'menu'}
          >
            Kelola Menu
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json,application/json"
            className="hidden"
          />
          <button
            type="button"
            onClick={handleBackup}
            className="btn-touch text-xs font-medium bg-subtle hover:bg-border text-ink px-3 py-1.5 rounded-lg border border-border flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Unduh backup database JSON"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup Data</span>
          </button>
          <button
            type="button"
            onClick={handleRestoreClick}
            className="btn-touch text-xs font-medium bg-subtle hover:bg-border text-ink px-3 py-1.5 rounded-lg border border-border flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Pulihkan database dari file JSON"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Restore Data</span>
          </button>
        </div>
      </div>

      <div>
        {manageSubTab === 'stock' ? <StockList /> : <MenuList />}
      </div>

      <IngredientFormModal />
      <MenuFormModal />

      <ConfirmModal
        isOpen={pendingRestoreData !== null}
        onClose={() => setPendingRestoreData(null)}
        onConfirm={confirmRestore}
        title="Pulihkan Database"
        message="Apakah Anda yakin ingin memulihkan database dari file backup ini? Data menu, stok bahan baku, dan transaksi saat ini akan digantikan dengan data dari backup."
        confirmLabel="Pulihkan Data"
        cancelLabel="Batal"
        variant="warning"
      />
    </div>
  );
};
