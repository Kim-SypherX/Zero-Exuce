import React from 'react';
import {
  Swords,
  Check,
  Clock,
  ShieldCheck,
  Flame,
  Zap,
  ArrowRight,
  Lock,
  Trophy,
} from 'lucide-react';
import { AscensionTrialSpec } from '../types';
import { AscensionGateStatus } from '../engine/ascensionQuests';
import { formatRankDays } from '../engine/trainingEngine';
import { RankBadgeSvg } from './RankBadgeSvg';

interface AscensionTrialCardProps {
  gate: AscensionGateStatus;
  attemptsCount?: number;
  compact?: boolean;
  onStartTrial: (trial: AscensionTrialSpec) => void;
}

export const AscensionTrialCard: React.FC<AscensionTrialCardProps> = ({
  gate,
  attemptsCount = 0,
  compact = false,
  onStartTrial,
}) => {
  const { trial, nextTier } = gate;
  if (!trial || !nextTier) {
    return (
      <div className="rounded-3xl bg-gradient-to-br from-amber-500/20 via-[#17140E] to-[#111115] border border-amber-400/50 p-4 flex items-center gap-3.5">
        <RankBadgeSvg code="S PRIME" size="sm" />
        <div className="min-w-0">
          <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
            Sommet Atteint
          </span>
          <h3 className="font-display text-xl font-extrabold uppercase text-white">
            Monarque Absolu S PRIME
          </h3>
          <p className="text-xs text-zinc-300">
            Toutes les Épreuves d’Ascension ZERO EXCUSE ont été conquises.
          </p>
        </div>
      </div>
    );
  }

  const urgentGate = gate.awaitingTrialAtGate;
  const accentBorder = urgentGate
    ? 'border-amber-400/80 shadow-lg shadow-amber-500/15'
    : trial.isMajorGate
    ? 'border-rose-500/50'
    : 'border-zinc-800/90';

  const bgGradient = urgentGate
    ? 'from-amber-500/20 via-[#1A1510] to-[#111115]'
    : trial.isMajorGate
    ? 'from-rose-500/18 via-[#171116] to-[#111115]'
    : 'from-zinc-800/40 via-[#13131A] to-[#101014]';

  return (
    <section
      className={`rounded-3xl bg-gradient-to-br ${bgGradient} border ${accentBorder} p-4 space-y-3.5 relative overflow-hidden`}
    >
      {/* Subtle Cover Image Backdrop */}
      <img
        src={trial.coverImage}
        alt={trial.title}
        className="absolute right-0 top-0 h-full w-[42%] object-cover object-top opacity-25 pointer-events-none"
        style={{
          maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 25%, rgba(0,0,0,0) 100%)',
          WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 25%, rgba(0,0,0,0) 100%)',
        }}
      />

      <div className="relative z-10 space-y-3">
        {/* Top Row: Tag + Target Rank Badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase tracking-wider border ${
                  urgentGate
                    ? 'bg-amber-400 text-zinc-950 border-amber-300'
                    : trial.isMajorGate
                    ? 'bg-rose-500/20 text-rose-300 border-rose-400/45'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                }`}
              >
                <Swords className="w-3 h-3" />
                {urgentGate
                  ? `Portail ${nextTier.code} Prêt`
                  : `Quête de Rang • ${trial.fromCode} → ${trial.toCode}`}
              </span>
              <span className="text-[10px] font-bold text-zinc-400">
                +{trial.rewardXp} XP
              </span>
            </div>

            <h3 className="font-display text-2xl font-extrabold uppercase text-white leading-tight">
              {trial.title}
            </h3>
            <p className="text-[11px] font-bold text-amber-300/90">
              {trial.difficultyLabel}
            </p>
            {!compact && (
              <p className="text-xs text-zinc-300 leading-snug max-w-[92%]">
                {trial.briefing}
              </p>
            )}
          </div>

          <div className="shrink-0 flex flex-col items-center gap-1">
            <RankBadgeSvg code={nextTier.code} size="sm" />
            <span
              className="text-[9.5px] font-black uppercase tracking-wider"
              style={{ color: nextTier.color }}
            >
              Cible {nextTier.code}
            </span>
          </div>
        </div>

        {/* Objectives Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {/* Objective 1: Required Days */}
          <div
            className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
              gate.daysReady
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                : 'bg-zinc-950/80 border-zinc-800 text-zinc-300'
            }`}
          >
            <span className="flex items-center gap-1.5 font-bold truncate">
              <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              Constance ({nextTier.durationLabel})
            </span>
            <span className="font-extrabold shrink-0 flex items-center gap-1">
              {gate.daysReady ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[3]" /> OK
                </>
              ) : (
                `${formatRankDays(gate.daysCurrent)} / ${formatRankDays(gate.daysRequired)}`
              )}
            </span>
          </div>

          {/* Objective 2: Boss Workout Under Time Limit */}
          <div
            className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
              gate.bossCleared
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                : 'bg-zinc-950/80 border-zinc-800 text-zinc-300'
            }`}
          >
            <span className="flex items-center gap-1.5 font-bold truncate">
              <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              Boss &lt; {trial.timeLimitMin} min • ≥{trial.minIntegrityScore}%
            </span>
            <span className="font-extrabold shrink-0 flex items-center gap-1">
              {gate.bossCleared ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[3]" /> Vaincu
                </>
              ) : attemptsCount > 0 ? (
                `${attemptsCount} essai${attemptsCount > 1 ? 's' : ''}`
              ) : (
                'À battre'
              )}
            </span>
          </div>

          {/* Objective 3: Clean Verified Sessions (if required) */}
          {trial.requiredCleanSessions > 0 && (
            <div
              className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                gate.cleanReady
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                  : 'bg-zinc-950/80 border-zinc-800 text-zinc-300'
              }`}
            >
              <span className="flex items-center gap-1.5 font-bold truncate">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                Séances propres (0 skip)
              </span>
              <span className="font-extrabold shrink-0">
                {Math.min(gate.cleanSessionsDone, trial.requiredCleanSessions)} /{' '}
                {trial.requiredCleanSessions}
              </span>
            </div>
          )}

          {/* Objective 4: Fast Verified Sessions (higher ranks) */}
          {trial.requiredFastSessions > 0 && (
            <div
              className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                gate.fastReady
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                  : 'bg-zinc-950/80 border-zinc-800 text-zinc-300'
              }`}
            >
              <span className="flex items-center gap-1.5 font-bold truncate">
                <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                Séances Éclair vérifiées
              </span>
              <span className="font-extrabold shrink-0">
                {Math.min(gate.fastSessionsDone, trial.requiredFastSessions)} /{' '}
                {trial.requiredFastSessions}
              </span>
            </div>
          )}
        </div>

        {/* Primary CTA */}
        {!gate.bossCleared ? (
          <button
            onClick={() => onStartTrial(trial)}
            className={`w-full py-3 px-4 rounded-full font-extrabold text-xs uppercase tracking-wider flex items-center justify-between active:scale-[0.98] transition shadow-lg ${
              urgentGate || trial.isMajorGate
                ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 text-zinc-950 shadow-amber-500/25'
                : 'bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-amber-500/20'
            }`}
          >
            <span className="flex-1 text-center pl-4 flex items-center justify-center gap-1.5">
              <Swords className="w-4 h-4" />
              {urgentGate
                ? `Relever le Boss ${nextTier.code} (${trial.bossWorkout.exercises.length} exos)`
                : `Tenter l’Épreuve Boss ${nextTier.code} (${trial.timeLimitMin} min max)`}
            </span>
            <span className="w-6 h-6 rounded-full bg-zinc-950 text-amber-400 flex items-center justify-center shrink-0">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        ) : !gate.daysReady ? (
          <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-between gap-2 text-xs font-bold text-emerald-200">
            <span className="flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-emerald-400 shrink-0" />
              Boss {nextTier.code} déjà vaincu !
            </span>
            <span className="text-amber-300 shrink-0 flex items-center gap-1">
              <Lock className="w-3 h-3" /> Encore {formatRankDays(gate.daysRemaining)}
            </span>
          </div>
        ) : (
          <div className="px-3.5 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-200 text-center">
            Boss vaincu ! Complète les objectifs de séances ci-dessus pour débloquer {nextTier.code}.
          </div>
        )}
      </div>
    </section>
  );
};
