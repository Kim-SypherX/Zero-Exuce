import React from 'react';
import { RankCode } from '../types';
import { getRankTierByCode } from '../engine/trainingEngine';

interface AvatarStyle {
  bgFrom: string;
  bgTo: string;
  skin: string;
  skinShade: string;
  hair: string;
  shirt: string;
  accent: string;
  hairStyle: 'fade' | 'locs' | 'bun' | 'short' | 'braids';
}

export const AVATAR_PRESETS: Record<string, AvatarStyle> = {
  alex: {
    bgFrom: '#27272F',
    bgTo: '#141418',
    skin: '#8C5438',
    skinShade: '#693A23',
    hair: '#141212',
    shirt: '#F4F4F5',
    accent: '#F59E0B',
    hairStyle: 'fade',
  },
  coach: {
    bgFrom: '#3A2812',
    bgTo: '#141418',
    skin: '#754126',
    skinShade: '#542B16',
    hair: '#141212',
    shirt: '#FAFAFA',
    accent: '#F59E0B',
    hairStyle: 'fade',
  },
  kader: {
    bgFrom: '#3B1520',
    bgTo: '#141418',
    skin: '#6F3C22',
    skinShade: '#4E2614',
    hair: '#141212',
    shirt: '#18181F',
    accent: '#FB7185',
    hairStyle: 'locs',
  },
  amina: {
    bgFrom: '#122E40',
    bgTo: '#141418',
    skin: '#844A2D',
    skinShade: '#5F321C',
    hair: '#141212',
    shirt: '#1E293B',
    accent: '#38BDF8',
    hairStyle: 'bun',
  },
  moussa: {
    bgFrom: '#3B2A0C',
    bgTo: '#141418',
    skin: '#5C301B',
    skinShade: '#3E1E0F',
    hair: '#141212',
    shirt: '#18181B',
    accent: '#FBBF24',
    hairStyle: 'fade',
  },
  yanis: {
    bgFrom: '#3A1822',
    bgTo: '#141418',
    skin: '#C48A64',
    skinShade: '#9B6544',
    hair: '#1B1716',
    shirt: '#27272F',
    accent: '#FB7185',
    hairStyle: 'short',
  },
  sarah: {
    bgFrom: '#14303F',
    bgTo: '#141418',
    skin: '#B47954',
    skinShade: '#8B583A',
    hair: '#1C1614',
    shirt: '#F4F4F5',
    accent: '#38BDF8',
    hairStyle: 'bun',
  },
  nadia: {
    bgFrom: '#163242',
    bgTo: '#141418',
    skin: '#7C4529',
    skinShade: '#592E19',
    hair: '#141212',
    shirt: '#27272F',
    accent: '#38BDF8',
    hairStyle: 'braids',
  },
  tarek: {
    bgFrom: '#24242C',
    bgTo: '#141418',
    skin: '#B97F59',
    skinShade: '#915C3C',
    hair: '#1B1817',
    shirt: '#18181B',
    accent: '#A1A1AA',
    hairStyle: 'short',
  },
};

interface AthleteAvatarProps {
  name: string;
  avatarUrl?: string;
  avatarPreset?: string;
  rankCode?: RankCode;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showRankTag?: boolean;
  pulseRing?: boolean;
}

const DIM = {
  xs: 'w-8 h-8',
  sm: 'w-10 h-10',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
  xl: 'w-20 h-20',
};

export const AthleteAvatar: React.FC<AthleteAvatarProps> = ({
  name,
  avatarUrl,
  avatarPreset = 'alex',
  rankCode,
  size = 'md',
  showRankTag = false,
  pulseRing = false,
}) => {
  const tier = rankCode ? getRankTierByCode(rankCode) : null;
  const ringColor = tier?.color ?? '#F59E0B';
  const style = AVATAR_PRESETS[avatarPreset] ?? AVATAR_PRESETS.alex;

  return (
    <div className={`relative inline-flex shrink-0 ${DIM[size]}`}>
      {pulseRing && (
        <span
          className="absolute -inset-1 rounded-full animate-pulse-ring pointer-events-none"
          style={{ border: `2px solid ${ringColor}` }}
        />
      )}
      <div
        className="w-full h-full rounded-full overflow-hidden bg-zinc-900 p-[2px]"
        style={{
          boxShadow: `0 0 0 2px ${ringColor}, 0 0 14px ${tier?.glowColor ?? 'rgba(245,158,11,0.28)'}`,
        }}
      >
        <div className="w-full h-full rounded-full overflow-hidden bg-zinc-950">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={name}
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <svg viewBox="0 0 64 64" className="w-full h-full" aria-label={name}>
              <defs>
                <linearGradient id={`avbg-${avatarPreset}-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={style.bgFrom} />
                  <stop offset="100%" stopColor={style.bgTo} />
                </linearGradient>
              </defs>
              <rect width="64" height="64" fill={`url(#avbg-${avatarPreset}-${size})`} />
              {/* Athletic shoulders & tank */}
              <path
                d="M 8 64 C 11 49, 20 44, 32 44 C 44 44, 53 49, 56 64 Z"
                fill={style.skin}
              />
              <path
                d="M 18 47 L 25 45 C 27 51, 37 51, 39 45 L 46 47 L 48 64 L 16 64 Z"
                fill={style.shirt}
              />
              <rect x="27" y="55" width="10" height="2.4" rx="1.2" fill={style.accent} />

              {/* Neck */}
              <rect x="26.5" y="34" width="11" height="12" rx="4" fill={style.skinShade} />

              {/* Back hair for bun / braids / locs */}
              {style.hairStyle === 'bun' && (
                <circle cx="32" cy="11" r="7.5" fill={style.hair} />
              )}
              {style.hairStyle === 'braids' && (
                <path
                  d="M 18 24 C 17 34, 18 42, 22 45 L 42 45 C 46 42, 47 34, 46 24 Z"
                  fill={style.hair}
                />
              )}

              {/* Ears */}
              <ellipse cx="20.5" cy="27.5" rx="2.4" ry="4" fill={style.skin} />
              <ellipse cx="43.5" cy="27.5" rx="2.4" ry="4" fill={style.skinShade} />

              {/* Head silhouette */}
              <path
                d="M 21 21 C 21 13, 25.5 10, 32 10 C 38.5 10, 43 13, 43 21 C 43 29, 41.5 34.5, 38.5 37.5 C 36.2 39.8, 34 40.8, 32 40.8 C 30 40.8, 27.8 39.8, 25.5 37.5 C 22.5 34.5, 21 29, 21 21 Z"
                fill={style.skin}
              />

              {/* Hair styles */}
              {style.hairStyle === 'fade' && (
                <path
                  d="M 20.8 21.5 C 20.3 15.5, 22.2 10.2, 26.5 8.8 C 29.5 7.8, 34.5 7.8, 37.5 8.8 C 41.8 10.2, 43.7 15.5, 43.2 21.5 L 41.4 19.6 C 40.5 17.5, 39.2 16.8, 36.8 16.8 L 27.2 16.8 C 24.8 16.8, 23.5 17.5, 22.6 19.6 Z"
                  fill={style.hair}
                />
              )}
              {style.hairStyle === 'short' && (
                <path
                  d="M 20.6 22 C 20.2 14, 24.5 9.2, 32 9.2 C 39.5 9.2, 43.8 14, 43.4 22 C 41.2 17.5, 37.5 15.5, 32 16.2 C 26.5 15.5, 22.8 17.5, 20.6 22 Z"
                  fill={style.hair}
                />
              )}
              {style.hairStyle === 'locs' && (
                <path
                  d="M 19.5 23 C 18.8 14.5, 23 8.5, 32 8.5 C 41 8.5, 45.2 14.5, 44.5 23 L 41.5 19.5 L 38.5 21.5 L 35.5 18.5 L 32 20.8 L 28.5 18.5 L 25.5 21.5 L 22.5 19.5 Z"
                  fill={style.hair}
                />
              )}
              {(style.hairStyle === 'bun' || style.hairStyle === 'braids') && (
                <path
                  d="M 20.5 22.5 C 20.5 14, 25 9.8, 32 9.8 C 39 9.8, 43.5 14, 43.5 22.5 C 41.2 17.6, 36.8 16.2, 32 16.2 C 27.2 16.2, 22.8 17.6, 20.5 22.5 Z"
                  fill={style.hair}
                />
              )}

              {/* Subtle athletic facial features */}
              <path d="M 24.8 24.6 Q 27.2 23.8, 29.4 24.8" fill="none" stroke="#180E09" strokeWidth="1.35" strokeLinecap="round" />
              <path d="M 34.6 24.8 Q 36.8 23.8, 39.2 24.6" fill="none" stroke="#180E09" strokeWidth="1.35" strokeLinecap="round" />
              <ellipse cx="27.2" cy="27.2" rx="1.6" ry="0.9" fill="#180E09" />
              <ellipse cx="36.8" cy="27.2" rx="1.6" ry="0.9" fill="#180E09" />
              <path d="M 30.2 31.8 Q 32 32.8, 33.8 31.8" fill="none" stroke={style.skinShade} strokeWidth="1.2" strokeLinecap="round" />
              <path d="M 28.6 35.3 Q 32 36.7, 35.4 35.3" fill="none" stroke="#3B1B0F" strokeWidth="1.45" strokeLinecap="round" />
            </svg>
          )}
        </div>
      </div>

      {showRankTag && rankCode && tier && (
        <span
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-[1px] rounded-md text-[7.5px] font-black uppercase leading-tight bg-[#09090B] border shadow"
          style={{ color: tier.color, borderColor: tier.color }}
        >
          {tier.code}
        </span>
      )}
    </div>
  );
};

/**
 * Dramatic full-height right-side portrait for monumental Hero Tableau d'Honneur cards.
 * Uses the athlete's real uploaded photo if present, or a studio-lit athletic full-bust SVG portrait.
 */
export const AthleteHeroPortrait: React.FC<{
  name: string;
  avatarUrl?: string;
  avatarPreset?: string;
  accentColor: string;
}> = ({ name, avatarUrl, avatarPreset = 'alex', accentColor }) => {
  const style = AVATAR_PRESETS[avatarPreset] ?? AVATAR_PRESETS.alex;
  const maskStyle: React.CSSProperties = {
    maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 42%, rgba(0,0,0,0) 100%)',
    WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 42%, rgba(0,0,0,0) 100%)',
  };

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className="absolute right-0 top-0 h-full w-[56%] object-cover object-top opacity-70 pointer-events-none select-none"
        style={maskStyle}
      />
    );
  }

  return (
    <div
      className="absolute right-0 top-0 h-full w-[58%] pointer-events-none select-none overflow-hidden"
      style={maskStyle}
    >
      <svg
        viewBox="0 0 180 240"
        preserveAspectRatio="xMidYMin slice"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`hp-glow-${avatarPreset}`} cx="58%" cy="34%" r="58%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.45" />
            <stop offset="65%" stopColor={style.bgFrom} stopOpacity="0.22" />
            <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`hp-skin-${avatarPreset}`} x1="15%" y1="5%" x2="85%" y2="95%">
            <stop offset="0%" stopColor={style.skin} />
            <stop offset="100%" stopColor={style.skinShade} />
          </linearGradient>
        </defs>

        <rect width="180" height="240" fill={`url(#hp-glow-${avatarPreset})`} />

        {/* Muscular Broad Deltoids & Athletic Arms */}
        <path
          d="M 28 164 C 24 128, 36 106, 60 100 L 136 100 C 160 106, 172 128, 168 164 L 160 240 L 36 240 Z"
          fill={`url(#hp-skin-${avatarPreset})`}
        />
        {/* Soft natural skin highlight on shoulder */}
        <path
          d="M 38 158 C 36 132, 46 114, 62 108"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.12"
        />

        {/* Sleeveless Athletic ZERO EXCUSE Tank */}
        <path
          d="M 60 102 L 78 96 C 84 114, 112 114, 118 96 L 136 102 C 130 124, 130 144, 140 162 L 136 240 L 60 240 L 56 162 C 66 144, 66 124, 60 102 Z"
          fill={style.shirt}
          opacity="0.94"
        />
        {/* Clean ZERO EXCUSE chest bar accent */}
        <rect x="82" y="148" width="32" height="5" rx="2.5" fill={accentColor} opacity="0.92" />
        <rect x="88" y="158" width="20" height="3" rx="1.5" fill="#71717A" opacity="0.55" />

        {/* Sculpted Neck & Traps */}
        <path
          d="M 74 98 C 80 90, 84 82, 85 72 L 111 72 C 112 82, 116 90, 122 98 C 110 112, 86 112, 74 98 Z"
          fill={style.skinShade}
        />

        {/* Back Hair (bun / braids) */}
        {style.hairStyle === 'bun' && <circle cx="98" cy="24" r="16" fill={style.hair} />}
        {style.hairStyle === 'braids' && (
          <path d="M 66 48 C 62 72, 66 90, 76 96 L 120 96 C 130 90, 134 72, 130 48 Z" fill={style.hair} />
        )}

        {/* Ears */}
        <ellipse cx="73" cy="57" rx="4.6" ry="8.2" fill={style.skin} />
        <ellipse cx="123" cy="57" rx="4.6" ry="8.2" fill={style.skinShade} />

        {/* Jaw Cast Shadow */}
        <ellipse cx="98" cy="83" rx="12" ry="5" fill="#09090B" opacity="0.35" />

        {/* Sculpted Athletic Head */}
        <path
          d="M 74 44 C 74 26, 84 20, 98 20 C 112 20, 122 26, 122 44 C 122 61, 118 73, 112 79 C 107 84, 102 86, 98 86 C 94 86, 89 84, 84 79 C 78 73, 74 61, 74 44 Z"
          fill={`url(#hp-skin-${avatarPreset})`}
        />
        {/* Soft natural cheekbone & nose bridge studio highlight */}
        <ellipse cx="86" cy="61" rx="5.5" ry="3.2" fill="#FFFFFF" opacity="0.08" />
        <path d="M 97.5 49 L 98 63" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.12" />

        {/* Hair Silhouette */}
        {style.hairStyle === 'fade' && (
          <path
            d="M 73.5 46 C 72.5 32, 77 20, 87 17 C 93 15, 103 15, 109 17 C 119 20, 123.5 32, 122.5 46 L 118 41 C 116 36, 113 34, 107 34 L 89 34 C 83 34, 80 36, 78 41 Z"
            fill={style.hair}
          />
        )}
        {style.hairStyle === 'short' && (
          <path
            d="M 73 46 C 72 28, 82 17, 98 17 C 114 17, 124 28, 123 46 C 118 36, 110 32, 98 33 C 86 32, 78 36, 73 46 Z"
            fill={style.hair}
          />
        )}
        {style.hairStyle === 'locs' && (
          <path
            d="M 70 48 C 69 30, 78 16, 98 16 C 118 16, 127 30, 126 48 L 119 40 L 112 45 L 105 38 L 98 44 L 91 38 L 84 45 L 77 40 Z"
            fill={style.hair}
          />
        )}
        {(style.hairStyle === 'bun' || style.hairStyle === 'braids') && (
          <path
            d="M 73 47 C 73 29, 83 18, 98 18 C 113 18, 123 29, 123 47 C 118 36, 109 33, 98 33 C 87 33, 78 36, 73 47 Z"
            fill={style.hair}
          />
        )}

        {/* Confident Editorial Facial Features */}
        <path d="M 82 50 Q 87.5 48, 92.5 50.5" fill="none" stroke="#180E09" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M 103.5 50.5 Q 108.5 48, 114 50" fill="none" stroke="#180E09" strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="87.5" cy="55.5" rx="3.4" ry="1.7" fill="#D5C8BF" opacity="0.65" />
        <ellipse cx="108.5" cy="55.5" rx="3.4" ry="1.7" fill="#D5C8BF" opacity="0.65" />
        <circle cx="87.5" cy="55.5" r="1.75" fill="#170C07" />
        <circle cx="108.5" cy="55.5" r="1.75" fill="#170C07" />
        <path d="M 94 65 Q 98 67.5, 102 65" fill="none" stroke={style.skinShade} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M 90.5 72.5 Q 98 70.5, 105.5 72.5 Q 98 76.2, 90.5 72.5 Z" fill="#3B1B0F" opacity="0.82" />
      </svg>
    </div>
  );
};


