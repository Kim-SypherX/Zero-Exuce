import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', showTagline = false }) => {
  const iconSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-3xl' : 'text-xl';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className={`${iconSize} rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-rose-600 p-[1.5px] shadow-lg shadow-amber-500/20 shrink-0`}>
        <div className="w-full h-full rounded-[10px] bg-zinc-950 flex items-center justify-center">
          <svg viewBox="0 0 64 64" className="w-4/5 h-4/5" aria-hidden="true">
            <rect x="13" y="8" width="38" height="8" rx="3.5" fill="#F59E0B" />
            <rect x="6" y="10" width="6" height="4" rx="1.5" fill="#FAFAFA" />
            <rect x="52" y="10" width="6" height="4" rx="1.5" fill="#FAFAFA" />
            <circle cx="32" cy="24" r="5" fill="#FAFAFA" />
            <path
              d="M18 16 C18 25, 21 30, 26 32 L24 52 L32 55 L40 52 L38 32 C43 30, 46 25, 46 16 L41 16 C41 23, 38 26, 35 28 L32 29 L29 28 C26 26, 23 23, 23 16 Z"
              fill="#FAFAFA"
            />
          </svg>
        </div>
      </div>
      <div className="leading-none">
        <div className={`font-display font-extrabold tracking-wider ${textSize} text-white flex items-baseline gap-1`}>
          <span>ZERO</span>
          <span className="bg-gradient-to-r from-amber-400 to-rose-500 bg-clip-text text-transparent">
            EXCUSE
          </span>
        </div>
        {showTagline && (
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400 mt-0.5">
            Hybride • Constance
          </p>
        )}
      </div>
    </div>
  );
};

