import React, { useEffect } from 'react';
import { Award, Check, Flame, Shield, Sparkles, X } from 'lucide-react';
import { RankCode, UserProfile } from '../types';
import { getRankTierByCode } from '../engine/trainingEngine';
import { AthleteAvatar } from './AthleteAvatar';
import { RankBadgeSvg } from './RankBadgeSvg';
import { playRankUpFanfare } from '../utils/audio';

interface RankUpCelebrationModalProps {
  promotion: {
    fromCode: RankCode;
    toCode: RankCode;
    streakDays: number;
  } | null;
  profile: UserProfile;
  onClose: () => void;
  onViewDashboard: () => void;
}

export const RankUpCelebrationModal: React.FC<RankUpCelebrationModalProps> = ({
  promotion,
  profile,
  onClose,
  onViewDashboard,
}) => {
  useEffect(() => {
    if (promotion) {
      playRankUpFanfare();
    }
  }, [promotion]);

  if (!promotion) return null;

  const fromTier = getRankTierByCode(promotion.fromCode);
  const toTier = getRankTierByCode(promotion.toCode);
  const isMajorRankJump = fromTier.letter !== toTier.letter;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
      <div className="w-full max-w-sm rounded-3xl bg-[#111116] border border-amber-500/45 p-6 text-center space-y-5 animate-pop-in relative overflow-hidden shadow-2xl">
        {/* Dramatic Radial Glow */}
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-60 rounded-full blur-3xl opacity-40 pointer-events-none"
          style={{ backgroundColor: toTier.color }}
        />

        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-zinc-900/90 border border-zinc-800 flex items-center justify-center text-zinc-400"
          aria-label="Fermer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative space-y-1 pt-1">
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border bg-zinc-950/90"
            style={{ color: toTier.color, borderColor: `${toTier.color}66` }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isMajorRankJump ? 'Nouveau Rang Débloqué !' : 'Montée d’Aura !'}
          </span>
          <h2 className="font-display text-4xl font-extrabold uppercase text-white leading-none pt-1">
            Rang {toTier.code}
          </h2>
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: toTier.color }}>
            {toTier.title} • {toTier.stageLabel} • {promotion.streakDays}j
          </p>
        </div>

        {/* Glowing User Avatar + New Rank Emblem */}
        <div className="relative flex items-center justify-center gap-4 py-2">
          <AthleteAvatar
            name={profile.name}
            avatarUrl={profile.avatarUrl}
            avatarPreset={profile.avatarPreset}
            rankCode={toTier.code}
            size="xl"
            pulseRing
          />
          <RankBadgeSvg code={toTier.code} size="xl" />
        </div>

        {/* Transition & Rewards */}
        <div className="relative rounded-2xl bg-zinc-950/90 border border-zinc-800 p-3.5 space-y-2 text-left">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400 font-semibold">Évolution</span>
            <span className="font-extrabold">
              <span className="text-zinc-400">{fromTier.code}</span>
              <span className="text-amber-400 mx-1.5">→</span>
              <span style={{ color: toTier.color }}>{toTier.code}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-200">
            <Award className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Ta photo défile sur le tableau de bord pendant 24h !</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <Shield className="w-4 h-4 shrink-0" />
            <span>Bonus débloqué : {toTier.perk}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-rose-300">
            <Flame className="w-4 h-4 fill-rose-500 shrink-0" />
            <span>Série active : {promotion.streakDays}j sans excuse</span>
          </div>
        </div>

        <button
          onClick={onViewDashboard}
          className="relative w-full py-3.5 rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-xl shadow-amber-500/20"
        >
          <Check className="w-4 h-4 stroke-[3]" /> Voir mon défilé 24h
        </button>
      </div>
    </div>
  );
};

