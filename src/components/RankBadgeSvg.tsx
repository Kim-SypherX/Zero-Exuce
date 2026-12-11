import React, { useId } from 'react';
import { RankCode, RankLetter, RankLevel } from '../types';
import { getRankTierByCode } from '../engine/trainingEngine';

interface RankBadgeSvgProps {
  code: RankCode;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showLevelDots?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
  xl: 'w-28 h-28',
};

function renderLevelPips(level: RankLevel, letter: RankLetter, color: string) {
  const positions =
    level === 1 ? [32] : level === 2 ? [27, 37] : [24.2, 32, 39.8];
  const cy = level === 3 ? 46.5 : 45.2;

  return (
    <g>
      {positions.map((cx, idx) =>
        letter === 'S' ? (
          // 4-point golden star pip for S Rank
          <polygon
            key={idx}
            points={`${cx},${cy - 3.6} ${cx + 1.2},${cy - 1.1} ${cx + 3.6},${cy} ${cx + 1.2},${cy + 1.1} ${cx},${cy + 3.6} ${cx - 1.2},${cy + 1.1} ${cx - 3.6},${cy} ${cx - 1.2},${cy - 1.1}`}
            fill="#FEF08A"
          />
        ) : letter === 'A' ? (
          // Crimson ruby diamond pip for A Rank
          <polygon
            key={idx}
            points={`${cx},${cy - 3.0} ${cx + 2.6},${cy} ${cx},${cy + 3.0} ${cx - 2.6},${cy}`}
            fill={color}
          />
        ) : letter === 'B' ? (
          // Cobalt energy shard pip for B Rank
          <rect
            key={idx}
            x={cx - 2.7}
            y={cy - 1.6}
            width="5.4"
            height="3.2"
            rx="1.1"
            fill={color}
          />
        ) : (
          // Steel chevron pip for E Rank
          <path
            key={idx}
            d={`M ${cx - 2.7} ${cy + 1.2} L ${cx} ${cy - 1.6} L ${cx + 2.7} ${cy + 1.2}`}
            fill="none"
            stroke={color}
            strokeWidth="2.0"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )
      )}
    </g>
  );
}

/**
 * Distinct, prestige-tiered SVG emblem for ZERO EXCUSE Aura ranks:
 * - E (Éveil): Tactical steel shield + E / E+ / E PRIME
 * - B (Chasseur): Aero-winged cobalt diamond + B / B+ / B PRIME
 * - A (Prédateur): Double-blade crimson crest + A / A+ / A PRIME
 * - S (Monarque): Imperial crowned gold winged crest + S / S+ / S PRIME
 */
export const RankBadgeSvg: React.FC<RankBadgeSvgProps> = ({
  code,
  size = 'md',
  showLevelDots = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const tier = getRankTierByCode(code);
  const { letter, level, color } = tier;
  const textFill = letter === 'S' ? '#FEF08A' : color;

  return (
    <svg
      viewBox="0 0 64 64"
      className={`${SIZE_MAP[size]} shrink-0 ${className}`}
      aria-label={`Rang ${code}`}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1B1B22" />
          <stop offset="100%" stopColor="#09090C" />
        </linearGradient>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity="0.42" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Ambient rank aura */}
      <circle cx="32" cy="31" r="29" fill={`url(#${uid}-glow)`} />

      {letter === 'E' && (
        <g>
          {/* Tactical Steel Shield */}
          <path
            d="M 14 11 L 32 6 L 50 11 L 50 32 C 50 44 41 53 32 58 C 23 53 14 44 14 32 Z"
            fill={`url(#${uid}-bg)`}
            stroke={color}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M 19 15 L 32 11.5 L 45 15 L 45 31.5 C 45 40.5 38.5 47.5 32 51.5 C 25.5 47.5 19 40.5 19 31.5 Z"
            fill={color}
            fillOpacity="0.1"
            stroke={color}
            strokeOpacity="0.4"
            strokeWidth="1"
          />
        </g>
      )}

      {letter === 'B' && (
        <g>
          {/* Side aero wings */}
          <path
            d="M 11 22 L 4 27 L 12 36 M 53 22 L 60 27 L 52 36"
            fill="none"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Angular Cobalt Hexagon Shield */}
          <polygon
            points="32,5 53,16 50,42 32,59 14,42 11,16"
            fill={`url(#${uid}-bg)`}
            stroke={color}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <polygon
            points="32,11 47,19 44.5,39.5 32,52.5 19.5,39.5 17,19"
            fill={color}
            fillOpacity="0.14"
            stroke={color}
            strokeOpacity="0.55"
            strokeWidth="1.1"
          />
        </g>
      )}

      {letter === 'A' && (
        <g>
          {/* Crimson double energy blades */}
          <path
            d="M 10 15 L 3 26 L 10 38 L 6 43 L 15 47 M 54 15 L 61 26 L 54 38 L 58 43 L 49 47"
            fill="none"
            stroke={color}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Crown spike top */}
          <path
            d="M 21 12 L 26 5 L 32 9 L 38 5 L 43 12"
            fill="none"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Fierce Crimson Crest */}
          <polygon
            points="32,8 53,18 49,44 32,60 15,44 11,18"
            fill={`url(#${uid}-bg)`}
            stroke={color}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <polygon
            points="32,14 47,21 44,41 32,53 20,41 17,21"
            fill={color}
            fillOpacity="0.18"
            stroke={color}
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
        </g>
      )}

      {letter === 'S' && (
        <g>
          {/* Imperial Radiant Gold Wings */}
          <path
            d="M 12 17 L 2 13 L 7 24 L 3 31 L 12 37 M 52 17 L 62 13 L 57 24 L 61 31 L 52 37"
            fill="none"
            stroke={`url(#${uid}-gold)`}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Imperial Crown Peak */}
          <path
            d="M 20 12 L 24 4 L 32 9 L 40 4 L 44 12"
            fill="#F59E0B"
            fillOpacity="0.25"
            stroke={`url(#${uid}-gold)`}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Sovereign Gold Crest */}
          <polygon
            points="32,9 53,19 49,45 32,61 15,45 11,19"
            fill={`url(#${uid}-bg)`}
            stroke={`url(#${uid}-gold)`}
            strokeWidth="3.1"
            strokeLinejoin="round"
          />
          <polygon
            points="32,15 47,22 44,42 32,54 20,42 17,22"
            fill="#F59E0B"
            fillOpacity="0.22"
            stroke="#FDE68A"
            strokeOpacity="0.7"
            strokeWidth="1.2"
          />
        </g>
      )}

      {/* Main Rank Letter + Aura Tier Signifier (Base / + / PRIME) */}
      <text
        x={level === 2 && showLevelDots ? '28.5' : '32'}
        y={showLevelDots ? (level === 3 ? '34' : '36') : '40.5'}
        textAnchor="middle"
        fill={textFill}
        fontFamily="Barlow Condensed, Impact, sans-serif"
        fontWeight="900"
        fontSize={showLevelDots ? (level === 3 ? '21' : '23') : '26'}
        letterSpacing="0.5"
      >
        {letter}
      </text>

      {/* Crisp '+' surge marker for Level 2 (E+, B+, A+, S+) */}
      {showLevelDots && level === 2 && (
        <text
          x="40.5"
          y="27"
          textAnchor="middle"
          fill={textFill}
          fontFamily="system-ui, sans-serif"
          fontWeight="900"
          fontSize="12.5"
        >
          +
        </text>
      )}

      {/* Sleek PRIME micro-label for Level 3 (E PRIME, B PRIME, A PRIME, S PRIME) */}
      {showLevelDots && level === 3 && (
        <text
          x="32"
          y="40.5"
          textAnchor="middle"
          fill={textFill}
          fontFamily="system-ui, sans-serif"
          fontWeight="900"
          fontSize="5.4"
          letterSpacing="1.1"
          opacity="0.95"
        >
          PRIME
        </text>
      )}

      {/* 1 / 2 / 3 Prestige Level Pips */}
      {showLevelDots && renderLevelPips(level, letter, color)}
    </svg>
  );
};

export const RankPill: React.FC<{
  code: RankCode;
  compact?: boolean;
}> = ({ code, compact = false }) => {
  const tier = getRankTierByCode(code);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-extrabold uppercase tracking-wider ${tier.bgClass} ${tier.borderClass} ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
      }`}
      style={{ color: tier.color }}
    >
      <span>{code}</span>
      {!compact && <span className="opacity-75 font-bold">{tier.title}</span>}
    </span>
  );
};
