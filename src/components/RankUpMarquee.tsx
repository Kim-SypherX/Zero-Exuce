import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Heart,
  Swords,
  Clock,
  TrendingUp,
  Sparkles,
  Check,
  Award,
} from 'lucide-react';
import { RankLetter, RankUpBannerEvent } from '../types';
import { getRankTierByCode } from '../engine/trainingEngine';
import { AthleteHeroPortrait } from './AthleteAvatar';
import { RankBadgeSvg } from './RankBadgeSvg';
import { playSetCompleteCue, vibrate } from '../utils/audio';

interface RankUpMarqueeProps {
  events: RankUpBannerEvent[];
  onCheerEvent: (eventId: string) => void;
  onChallengeMember?: (
    memberName: string,
    rankCode: RankUpBannerEvent['toCode'],
    avatarPreset: string,
    avatarUrl?: string
  ) => void;
  onOpenRanks?: () => void;
}

const RANK_HERO_THEMES: Record<
  RankLetter,
  {
    cardBg: string;
    border: string;
    badgeBg: string;
    ctaBg: string;
    ctaText: string;
    iconBg: string;
    glow: string;
  }
> = {
  S: {
    cardBg: 'from-amber-500/30 via-[#1A1510] to-[#0E0E12]',
    border: 'border-amber-400/65',
    badgeBg: 'bg-amber-400 text-zinc-950',
    ctaBg: 'bg-amber-500 hover:bg-amber-400 shadow-amber-500/25',
    ctaText: 'text-zinc-950',
    iconBg: 'text-amber-400',
    glow: 'rgba(251,191,36,0.22)',
  },
  A: {
    cardBg: 'from-rose-600/30 via-[#1B1115] to-[#0E0E12]',
    border: 'border-rose-500/60',
    badgeBg: 'bg-rose-500 text-white',
    ctaBg: 'bg-rose-500 hover:bg-rose-400 shadow-rose-500/25',
    ctaText: 'text-white',
    iconBg: 'text-rose-400',
    glow: 'rgba(244,63,94,0.22)',
  },
  B: {
    cardBg: 'from-sky-500/28 via-[#10161D] to-[#0E0E12]',
    border: 'border-sky-400/60',
    badgeBg: 'bg-sky-400 text-zinc-950',
    ctaBg: 'bg-sky-400 hover:bg-sky-300 shadow-sky-400/25',
    ctaText: 'text-zinc-950',
    iconBg: 'text-sky-400',
    glow: 'rgba(56,189,248,0.22)',
  },
  E: {
    cardBg: 'from-zinc-500/25 via-[#151519] to-[#0E0E12]',
    border: 'border-zinc-400/50',
    badgeBg: 'bg-zinc-200 text-zinc-950',
    ctaBg: 'bg-zinc-100 hover:bg-white shadow-white/15',
    ctaText: 'text-zinc-950',
    iconBg: 'text-zinc-300',
    glow: 'rgba(212,212,216,0.16)',
  },
};

export const RankUpMarquee: React.FC<RankUpMarqueeProps> = ({
  events,
  onCheerEvent,
  onChallengeMember,
  onOpenRanks,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const activeEvents = useMemo(() => {
    const now = Date.now();
    return events.filter((e) => new Date(e.expiresAt).getTime() > now);
  }, [events]);

  const count = activeEvents.length;

  // Smooth auto-slide spotlight every 5.5s (pauses on hover/touch so user has total control)
  useEffect(() => {
    if (count <= 1 || paused) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => {
        const next = (prev + 1) % count;
        const container = scrollRef.current;
        if (container) {
          const child = container.children[next] as HTMLElement | undefined;
          if (child) {
            container.scrollTo({
              left: child.offsetLeft - 16,
              behavior: 'smooth',
            });
          }
        }
        return next;
      });
    }, 5500);
    return () => window.clearInterval(id);
  }, [count, paused]);

  // Jump cleanly to slide 0 when a brand-new promotion (like the user's!) arrives at index 0
  const firstEventId = activeEvents[0]?.id;
  useEffect(() => {
    if (!firstEventId) return;
    setActiveIdx(0);
    scrollRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  }, [firstEventId]);

  if (count === 0) return null;

  const hoursLeft = (expiresAt: string) =>
    Math.max(1, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 3600000));

  const scrollToIndex = (idx: number) => {
    setActiveIdx(idx);
    const container = scrollRef.current;
    const child = container?.children[idx] as HTMLElement | undefined;
    if (container && child) {
      container.scrollTo({ left: child.offsetLeft - 16, behavior: 'smooth' });
    }
  };

  const handleScroll = () => {
    const container = scrollRef.current;
    if (!container || count <= 1) return;
    const firstChild = container.children[0] as HTMLElement | undefined;
    const step = (firstChild?.offsetWidth ?? 320) + 14;
    const nextIdx = Math.max(0, Math.min(count - 1, Math.round(container.scrollLeft / step)));
    if (nextIdx !== activeIdx) setActiveIdx(nextIdx);
  };

  return (
    <section className="space-y-2.5" aria-label="Tableau d'honneur des promotions 24h">
      {/* Bold Section Header + Live Pagination Dots */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white leading-none">
            Tableau d’Honneur
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/45 text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5" /> 24H
          </span>
        </div>

        {/* Interactive Slide Dots */}
        {count > 1 && (
          <div className="flex items-center gap-1.5">
            {activeEvents.map((ev, idx) => {
              const t = getRankTierByCode(ev.toCode);
              const active = idx === activeIdx;
              return (
                <button
                  key={ev.id}
                  onClick={() => scrollToIndex(idx)}
                  aria-label={`Voir promotion de ${ev.name}`}
                  className="h-1.5 rounded-full transition-all duration-300"
                  style={{
                    width: active ? '20px' : '6px',
                    backgroundColor: active ? t.color : '#3F3F46',
                  }}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* MONUMENTAL HERO PROMOTION CAROUSEL (Matches the visual presence of ZERO EXCUSE HYBRIDE!) */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
        className="-mx-4 px-4 overflow-x-auto no-scrollbar snap-x snap-mandatory flex gap-3.5"
      >
        {activeEvents.map((ev) => {
          const tier = getRankTierByCode(ev.toCode);
          const fromTier = getRankTierByCode(ev.fromCode);
          const theme = RANK_HERO_THEMES[tier.letter];
          const remainingH = hoursLeft(ev.expiresAt);

          return (
            <div
              key={ev.id}
              className={`relative snap-start shrink-0 w-[88%] sm:w-[388px] rounded-3xl overflow-hidden bg-gradient-to-br ${theme.cardBg} border ${theme.border} p-5 flex flex-col justify-between min-h-[264px]`}
              style={{ boxShadow: `0 16px 36px -16px ${theme.glow}` }}
            >
              {/* Dramatic Full-Height Portrait on Right Half (Real photo or Studio Vector Portrait!) */}
              <AthleteHeroPortrait
                name={ev.name}
                avatarUrl={ev.avatarUrl}
                avatarPreset={ev.avatarPreset}
                accentColor={tier.color}
              />

              {/* Bottom legibility vignette */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#09090C] via-transparent to-transparent pointer-events-none" />

              {/* Floating New Rank Emblem Top-Right */}
              <div className="absolute top-4 right-4 z-10 drop-shadow-[0_6px_16px_rgba(0,0,0,0.8)]">
                <RankBadgeSvg code={ev.toCode} size="md" />
              </div>

              {/* Left Editorial Info & 2x2 Stats Grid */}
              <div className="relative z-10 space-y-4">
                <div className="max-w-[74%]">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${theme.badgeBg}`}
                  >
                    <Award className="w-3 h-3" />
                    {ev.isUser ? 'TOI • À L’HONNEUR 24H' : `AURA ${tier.title.toUpperCase()}`}
                  </span>

                  <h3 className="font-display text-3xl font-extrabold uppercase text-white leading-[0.94] mt-2 truncate">
                    {ev.name}
                  </h3>
                  <p
                    className="font-display text-xl font-extrabold uppercase leading-tight tracking-wide mt-0.5"
                    style={{ color: tier.color }}
                  >
                    Passe {tier.code} • {tier.stageLabel}
                  </p>
                </div>

                {/* Crisp 2x2 Prestige Stat Grid */}
                <div className="grid grid-cols-2 gap-y-2.5 gap-x-2 max-w-[80%]">
                  <div className="flex items-center gap-2">
                    <div className={`w-7 h-7 rounded-lg bg-white/10 backdrop-blur flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                      <Flame className="w-3.5 h-3.5 fill-current" />
                    </div>
                    <div className="leading-tight">
                      <div className="text-xs font-extrabold text-white">{ev.streakDays} Jours</div>
                      <div className="text-[10px] text-zinc-400">D’affilée</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className={`w-7 h-7 rounded-lg bg-white/10 backdrop-blur flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                      <TrendingUp className="w-3.5 h-3.5" />
                    </div>
                    <div className="leading-tight">
                      <div className="text-xs font-extrabold text-white">
                        {fromTier.code} → {tier.code}
                      </div>
                      <div className="text-[10px] text-zinc-400">Ascension</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className={`w-7 h-7 rounded-lg bg-white/10 backdrop-blur flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                      <Heart className="w-3.5 h-3.5" />
                    </div>
                    <div className="leading-tight">
                      <div className="text-xs font-extrabold text-white">{ev.cheers} Bravos</div>
                      <div className="text-[10px] text-zinc-400">Mérite salué</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className={`w-7 h-7 rounded-lg bg-white/10 backdrop-blur flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                      <Clock className="w-3.5 h-3.5" />
                    </div>
                    <div className="leading-tight">
                      <div className="text-xs font-extrabold text-white">Encore {remainingH}h</div>
                      <div className="text-[10px] text-zinc-400">À l’affiche</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bold Full-Width Pill CTA Row */}
              <div className="relative z-10 mt-5 flex items-center gap-2">
                {ev.isUser ? (
                  <button
                    onClick={() => {
                      vibrate(15);
                      onOpenRanks?.();
                    }}
                    className={`flex-1 py-3 px-4 rounded-full ${theme.ctaBg} ${theme.ctaText} active:scale-[0.98] transition font-extrabold text-xs uppercase tracking-wider flex items-center justify-between shadow-lg`}
                  >
                    <span className="flex-1 text-center pl-5">
                      Félicitations ! Voir mon rang
                    </span>
                    <span className="w-6 h-6 rounded-full bg-zinc-950/90 flex items-center justify-center shrink-0" style={{ color: tier.color }}>
                      <Award className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        if (!ev.cheeredByUser) {
                          playSetCompleteCue();
                          onCheerEvent(ev.id);
                        } else {
                          vibrate(10);
                        }
                      }}
                      className={`flex-1 py-3 px-4 rounded-full active:scale-[0.98] transition font-extrabold text-xs uppercase tracking-wider flex items-center justify-between shadow-lg ${
                        ev.cheeredByUser
                          ? 'bg-zinc-900/95 border border-zinc-700 text-white'
                          : `${theme.ctaBg} ${theme.ctaText}`
                      }`}
                    >
                      <span className="flex-1 text-center pl-4">
                        {ev.cheeredByUser
                          ? `Félicité • ${ev.cheers} Bravos`
                          : `Féliciter ${ev.name}`}
                      </span>
                      <span
                        className="w-6 h-6 rounded-full bg-zinc-950/90 flex items-center justify-center shrink-0"
                        style={{ color: ev.cheeredByUser ? '#34D399' : tier.color }}
                      >
                        {ev.cheeredByUser ? (
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        ) : (
                          <Heart className="w-3.5 h-3.5 fill-current" />
                        )}
                      </span>
                    </button>

                    {onChallengeMember && (
                      <button
                        onClick={() => {
                          vibrate(14);
                          onChallengeMember(ev.name, ev.toCode, ev.avatarPreset, ev.avatarUrl);
                        }}
                        className="w-11 h-11 rounded-full bg-zinc-950/90 border border-zinc-700/90 hover:border-amber-400 text-amber-400 flex items-center justify-center shrink-0 active:scale-95 transition"
                        title={`Défier ${ev.name}`}
                        aria-label={`Défier ${ev.name}`}
                      >
                        <Swords className="w-4 h-4" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
