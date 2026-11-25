import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { usePos } from '../../context/PosContext';

export const ToastNotification: React.FC = () => {
  const { toast } = usePos();

  if (!toast.visible || !toast.message) return null;

  const isAlert =
    toast.message.toLowerCase().includes('habis') ||
    toast.message.toLowerCase().includes('gagal') ||
    toast.message.toLowerCase().includes('tercapai') ||
    toast.message.toLowerCase().includes('harus') ||
    toast.message.toLowerCase().includes('tidak');

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-ink text-white text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-xl border border-zinc-700 flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200 max-w-[90vw] pointer-events-none"
    >
      {isAlert ? (
        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
      ) : (
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      )}
      <span className="truncate">{toast.message}</span>
    </div>
  );
};
