import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
  rounded?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 40,
  className = '',
  rounded = 'rounded-xl',
}) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`${rounded} shadow-xs shrink-0 ${className}`}
      fill="none"
      role="img"
      aria-label="Logo Ayam Cabe Ijo Semesta"
    >
      <defs>
        <linearGradient id="brandBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14532D" />
          <stop offset="100%" stopColor="#064E3B" />
        </linearGradient>
        <linearGradient id="brandChili" x1="20" y1="20" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22C55E" />
          <stop offset="100%" stopColor="#15803D" />
        </linearGradient>
        <linearGradient id="brandGold" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      <rect width="64" height="64" rx="16" fill="url(#brandBg)" />
      <rect x="1.5" y="1.5" width="61" height="61" rx="14.5" stroke="#22C55E" strokeOpacity="0.3" strokeWidth="1" />

      {/* Sun / Halo Flame Accent */}
      <circle cx="34" cy="30" r="16" fill="#F59E0B" fillOpacity="0.2" />

      {/* Rooster Comb */}
      <path
        d="M22 20C22 17 24 15 26 15C27 15 28 16 28 17C29 15 31 14 33 15C34 16 34 17 34 18C35 17 37 17 38 18C39 19 39 21 38 23L33 26L27 26C24 26 22 23 22 20Z"
        fill="url(#brandGold)"
      />
      {/* Beak */}
      <path d="M37 25L44 28L37 31Z" fill="#FBBF24" />
      {/* Rooster Head */}
      <path
        d="M26 23C29 23 35 24 37 27C37 30 35 34 32 37C29 40 24 43 20 44C21 39 22 35 23 31C24 28 24 25 26 23Z"
        fill="#FEF3C7"
      />
      {/* Eye */}
      <circle cx="33" cy="26" r="1.5" fill="#14532D" />
      {/* Wattle */}
      <path d="M36 31C37 33 36 36 34 36C33 36 32 34 33 32L36 31Z" fill="#EF4444" />

      {/* Curved Dynamic Cabe Ijo (Green Chili) */}
      <path
        d="M46 19C48 24 46 32 41 38C35 44 27 49 16 50C24 49 32 45 36 39C40 33 41 26 40 21C42 20 44 19 46 19Z"
        fill="url(#brandChili)"
      />
      {/* Chili Stem */}
      <path d="M46 19C48 16 51 15 54 16C53 18 50 19 47 20L46 19Z" fill="#84CC16" />
      {/* Leaf */}
      <path d="M45 17C43 14 40 14 39 16C41 17 43 18 45 17Z" fill="#4ADE80" />

      {/* Sparkle Star for "Semesta" */}
      <path d="M16 23L17.5 19L21.5 17.5L17.5 16L16 12L14.5 16L10.5 17.5L14.5 19L16 23Z" fill="#FDE047" opacity="0.9" />
    </svg>
  );
};
