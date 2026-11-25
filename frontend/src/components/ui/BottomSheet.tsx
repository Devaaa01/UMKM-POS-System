import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxHeight?: string;
  className?: string;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  maxHeight = 'max-h-[85vh]',
  className = '',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Container */}
      <div
        className={`relative z-10 bg-surface rounded-t-3xl border-t border-border shadow-2xl ${maxHeight} flex flex-col overflow-hidden sheet-transition ${className}`}
        role="dialog"
        aria-modal="true"
      >
        {/* Drag handle bar pill */}
        <div className="pt-2.5 pb-1 flex justify-center cursor-pointer" onClick={onClose}>
          <div className="w-12 h-1.5 bg-zinc-300 rounded-full mx-auto my-1" />
        </div>

        {/* Header */}
        <div className="px-4 py-2.5 flex items-center justify-between border-b border-border">
          <div className="text-sm font-bold text-ink">{title}</div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-ink-secondary hover:text-ink hover:bg-subtle rounded-lg btn-touch transition cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-4">{children}</div>

        {/* Optional footer */}
        {footer && (
          <div className="p-4 border-t border-border bg-subtle/50">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
