import React from 'react';

export type VectorIconKey =
  | 'moto'
  | 'car'
  | 'suv'
  | 'elephant'
  | 'bus'
  | 'plane'
  | 'whale'
  | 'protein_egg'
  | 'protein_meat'
  | 'protein_fish'
  | 'protein_bowl'
  | 'protein_shake'
  | 'protein_dairy'
  | 'milestone_pull'
  | 'milestone_bench'
  | 'milestone_squat'
  | 'milestone_tonnage'
  | 'milestone_shield'
  | 'milestone_streak';

interface CustomSvgProps {
  name: VectorIconKey;
  className?: string;
}

export const VectorGlyph: React.FC<CustomSvgProps> = ({ name, className = 'w-5 h-5' }) => {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  };

  switch (name) {
    case 'moto':
      return (
        <svg {...common}>
          <circle cx="5.5" cy="17" r="3" />
          <circle cx="18.5" cy="17" r="3" />
          <path d="M5.5 17h6l3-6h3.5" />
          <path d="M12 11l-2-3H7" />
          <path d="M16 8l2.5 9" />
        </svg>
      );
    case 'car':
      return (
        <svg {...common}>
          <path d="M5 17H3v-4l2-5h10l3 5v4h-2" />
          <circle cx="7.5" cy="17" r="2" />
          <circle cx="16.5" cy="17" r="2" />
          <path d="M9.5 17h5" />
          <path d="M6 12h12" />
        </svg>
      );
    case 'suv':
      return (
        <svg {...common}>
          <path d="M3 16v-5l2-4h11l3 4 2 1v4h-2" />
          <circle cx="7" cy="17" r="2.2" />
          <circle cx="17" cy="17" r="2.2" />
          <path d="M9.2 17h5.6" />
          <path d="M5 11h13" />
        </svg>
      );
    case 'elephant':
      return (
        <svg {...common}>
          <path d="M4 13a6 6 0 0 1 12 0v6h-3v-3H9v3H6v-4" />
          <path d="M16 11h2.5a2.5 2.5 0 0 1 2.5 2.5V16a2 2 0 0 1-2 2h-1" />
          <path d="M13 10.5a2 2 0 0 1 0 3" />
        </svg>
      );
    case 'bus':
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="12" rx="2.5" />
          <path d="M3 12h18" />
          <circle cx="7.5" cy="18.5" r="1.5" />
          <circle cx="16.5" cy="18.5" r="1.5" />
          <path d="M8 5v7M16 5v7" />
        </svg>
      );
    case 'plane':
      return (
        <svg {...common}>
          <path d="M2 16l20-8-8 10-3-4-4 3 1-4-6 3z" />
        </svg>
      );
    case 'whale':
      return (
        <svg {...common}>
          <path d="M3 15c0-4 3.5-7 9-7 4 0 7 2 8 5-2 2-5 3-9 3H5c-1.1 0-2-.9-2-1z" />
          <path d="M19 11l3-3v5l-3-2z" />
          <circle cx="8" cy="12" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'protein_egg':
      return (
        <svg {...common}>
          <path d="M12 3c-4 0-7 6-7 11a7 7 0 0 0 14 0c0-5-3-11-7-11z" />
          <circle cx="12" cy="14" r="2.2" />
        </svg>
      );
    case 'protein_meat':
      return (
        <svg {...common}>
          <path d="M6 12c0-4 3-7 7-7s6 2.5 6 6-3 8-8 8-5-3-5-7z" />
          <circle cx="13" cy="10" r="1.8" />
        </svg>
      );
    case 'protein_fish':
      return (
        <svg {...common}>
          <path d="M3 12c3-4 8-5 13-2 1.5.9 2.5 2 2.5 2s-1 1.1-2.5 2c-5 3-10 2-13-2z" />
          <path d="M18.5 12L21 9v6l-2.5-3z" />
          <circle cx="8" cy="11.5" r="0.7" fill="currentColor" />
        </svg>
      );
    case 'protein_bowl':
      return (
        <svg {...common}>
          <path d="M4 11h16a8 8 0 0 1-16 0z" />
          <path d="M8 19h8" />
          <path d="M8 8c0-1.5 1.5-2 1.5-3.5M12 8c0-1.5 1.5-2 1.5-3.5M16 8c0-1.5 1.5-2 1.5-3.5" />
        </svg>
      );
    case 'protein_shake':
      return (
        <svg {...common}>
          <path d="M7 7h10l-1 13H8L7 7z" />
          <path d="M6 7h12" />
          <path d="M9 7V4h6v3" />
          <path d="M9 12h6" />
        </svg>
      );
    case 'protein_dairy':
      return (
        <svg {...common}>
          <path d="M8 4h8l1 4v12H7V8l1-4z" />
          <path d="M7 11h10" />
        </svg>
      );
    case 'milestone_pull':
      return (
        <svg {...common}>
          <path d="M3 6h18" />
          <circle cx="12" cy="10" r="2" />
          <path d="M7 6v4l3 2v6M17 6v4l-3 2v6" />
        </svg>
      );
    case 'milestone_bench':
      return (
        <svg {...common}>
          <path d="M3 12h18" />
          <rect x="5" y="8" width="2.5" height="8" rx="1" />
          <rect x="16.5" y="8" width="2.5" height="8" rx="1" />
        </svg>
      );
    case 'milestone_squat':
      return (
        <svg {...common}>
          <path d="M4 7h16" />
          <circle cx="12" cy="6" r="1.5" />
          <path d="M9 11l-2 5 2 4M15 11l2 5-2 4" />
        </svg>
      );
    case 'milestone_tonnage':
      return (
        <svg {...common}>
          <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" />
        </svg>
      );
    case 'milestone_shield':
      return (
        <svg {...common}>
          <path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
    case 'milestone_streak':
      return (
        <svg {...common}>
          <path d="M12 3c2 3 5 5.5 5 10a5 5 0 1 1-10 0c0-2.5 1.5-4.5 3-6 0 2 1 3 2 3 0-3-1-5 0-7z" />
        </svg>
      );
  }
};

export const RankCrestSvg: React.FC<{ color: string; short: string; size?: 'sm' | 'md' | 'lg' }> = ({
  color,
  short,
  size = 'md',
}) => {
  const dim = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-16 h-16' : 'w-12 h-12';
  const fontSize = size === 'sm' ? '15' : size === 'lg' ? '16' : '15';
  return (
    <svg viewBox="0 0 64 64" className={`${dim} shrink-0`} aria-hidden="true">
      <polygon
        points="32,3 58,17 58,47 32,61 6,47 6,17"
        fill="rgba(18,18,22,0.95)"
        stroke={color}
        strokeWidth="3"
      />
      <polygon
        points="32,10 51,21 51,43 32,54 13,43 13,21"
        fill={color}
        fillOpacity="0.14"
        stroke={color}
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      <text
        x="32"
        y="37"
        textAnchor="middle"
        fill={color}
        fontFamily="Barlow Condensed, Impact, sans-serif"
        fontWeight="800"
        fontSize={fontSize}
        letterSpacing="1"
      >
        {short}
      </text>
    </svg>
  );
};

