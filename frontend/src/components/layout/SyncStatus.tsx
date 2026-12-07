import React from 'react';
import { usePos } from '../../context/PosContext';

/** Shown only while some order actions have not reached the server yet. */
export const SyncStatus: React.FC = () => {
  const { unsentCount, syncError, discardUnsent } = usePos();

  if (unsentCount === 0) return null;

  const handleDiscard = () => {
    const question =
      'Buang perubahan yang ditolak server? Catatannya di perangkat ini akan hilang. ' +
      'Jika uang pelanggan sudah diterima, catat dulu secara manual.';
    if (window.confirm(question)) discardUnsent();
  };

  return (
    <div
      role="status"
      id="sync-status"
      className="mb-3 bg-surface border border-border rounded-xl px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
    >
      <div>
        <p className="font-semibold text-ink">{unsentCount} perubahan belum terkirim ke server</p>
        <p className={syncError ? 'text-rose-700' : 'text-ink-secondary'}>
          {syncError
            ? `Ditolak server: ${syncError}`
            : 'Tersimpan di perangkat ini dan dikirim otomatis saat koneksi kembali.'}
        </p>
      </div>
      {syncError && (
        <button
          type="button"
          onClick={handleDiscard}
          className="text-rose-700 font-medium underline underline-offset-2 cursor-pointer"
        >
          Buang
        </button>
      )}
    </div>
  );
};
