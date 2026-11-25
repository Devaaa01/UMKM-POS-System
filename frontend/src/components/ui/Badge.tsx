import React from 'react';

export type BadgeVariant = 'ready' | 'menipis' | 'habis' | 'accent' | 'neutral';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  children: React.ReactNode;
  className?: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  ready: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  menipis: 'bg-amber-50 text-amber-700 border border-amber-200',
  habis: 'bg-rose-50 text-rose-700 border border-rose-200',
  accent: 'bg-accent-soft text-accent-text border border-accent-border',
  neutral: 'bg-zinc-100 text-zinc-600 border border-zinc-200',
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: 'px-1.5 py-0.5 text-[10px] leading-tight font-semibold rounded-md',
  md: 'px-2 py-0.5 text-xs font-semibold rounded-md',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  size = 'md',
  children,
  className = '',
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold select-none ${
        variantStyles[variant]
      } ${sizeStyles[size]} ${className}`}
    >
      {children}
    </span>
  );
};
