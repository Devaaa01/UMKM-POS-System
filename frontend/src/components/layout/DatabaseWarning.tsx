import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';

/** Shown when the server saves to its SQLite backup instead of the configured database. */
export const DatabaseWarning: React.FC = () => {
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const check = () => {
      api
        .checkHealth()
        .then((health) => setFallback(Boolean(health.database_fallback)))
        .catch(() => {}); // Server unreachable: keep the last answer
    };
    check();
    const timer = window.setInterval(check, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!fallback) return null;

  return (
    <div
      role="alert"
      id="database-warning"
      className="mb-3 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 text-xs text-rose-700"
    >
      <p className="font-semibold">Database utama tidak tersambung</p>
      <p>
        Data sekarang disimpan di database cadangan (SQLite) dan tidak pindah otomatis ke database utama.
        Periksa koneksi database sebelum melanjutkan transaksi.
      </p>
    </div>
  );
};
