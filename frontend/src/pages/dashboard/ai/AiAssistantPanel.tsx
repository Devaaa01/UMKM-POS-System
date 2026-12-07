import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import type { AiPeriod } from '../../../services/api';
import { AiChat } from './AiChat';
import { AiInsightView } from './AiInsightView';
import { isOfflineToken } from './aiView';

const PERIODS: { id: AiPeriod; label: string }[] = [
  { id: 'today', label: 'Hari ini' },
  { id: '7days', label: '7 hari' },
  { id: 'month', label: 'Bulan ini' },
];

export const AiAssistantPanel: React.FC = () => {
  const { user, token } = useAuth();
  const [period, setPeriod] = useState<AiPeriod>('today');
  // Set after "quota used up": both sides wait a minute
  const [limited, setLimited] = useState(false);

  useEffect(() => {
    if (!limited) return;
    const timer = setTimeout(() => setLimited(false), 60_000);
    return () => clearTimeout(timer);
  }, [limited]);

  if (user?.role !== 'owner') return null;

  return (
    <section id="ai-panel" className="bg-surface border border-border rounded-2xl p-4 shadow-2xs space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-accent" />
            Asisten AI
          </h3>
          <p className="text-xs text-ink-secondary">Dari data penjualan di server</p>
        </div>
        <div className="flex items-center gap-1 self-start sm:self-auto" role="group" aria-label="Periode Asisten AI">
          {PERIODS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setPeriod(option.id)}
              aria-pressed={period === option.id}
              className={`ai-period btn-touch text-xs px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                period === option.id
                  ? 'border-accent bg-accent-soft text-accent-text font-semibold'
                  : 'border-border text-ink-secondary'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {isOfflineToken(token) ? (
        <p className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 text-xs">
          Asisten AI butuh koneksi server. Keluar lalu masuk lagi saat online.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* A new period starts with an empty summary */}
          <AiInsightView key={period} period={period} limited={limited} onLimited={() => setLimited(true)} />
          <AiChat period={period} limited={limited} onLimited={() => setLimited(true)} />
        </div>
      )}

      <p className="text-xs text-ink-secondary border-t border-border pt-2">
        Jawaban AI bisa keliru. Cek angka di Rekap Penjualan.
      </p>
    </section>
  );
};
