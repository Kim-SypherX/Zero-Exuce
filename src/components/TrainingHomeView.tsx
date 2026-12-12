import React, { useMemo, useState } from 'react';
import {
  Calendar,
  BarChart3,
  Target,
  CheckCircle2,
  ArrowRight,
  Zap,
  Clock,
  Flame,
  Dumbbell,
  ShieldAlert,
  Play,
  Shield,
  ChevronRight,
} from 'lucide-react';
import { AppState, AscensionTrialSpec, RankCode, WorkoutTemplate } from '../types';
import {
  BODY_FOCUS_TABS,
  BodyFocusKey,
  FocusWorkoutCard,
  HERO_PLANS,
} from '../data/bodyFocusWorkouts';
import {
  formatRankDays,
  getEffectiveRankDays,
} from '../engine/trainingEngine';
import { mergeRankRulesConfig } from '../engine/rankMechanics';
import { computeAscensionGateStatus } from '../engine/ascensionQuests';
import { RankUpMarquee } from './RankUpMarquee';
import { RankBadgeSvg } from './RankBadgeSvg';
import { AscensionTrialCard } from './AscensionTrialCard';

interface TrainingHomeViewProps {
  state: AppState;
  onSelectWorkout: (workout: WorkoutTemplate, coverImage?: string) => void;
  onStartAscensionTrial?: (trial: AscensionTrialSpec) => void;
  onOpenAntiExcuse: () => void;
  onResumeActive: () => void;
  onCheerRankUp: (eventId: string) => void;
  onOpenRanks: () => void;
  onQuickChallenge: (
    memberName: string,
    rankCode: RankCode,
    avatarPreset: string,
    avatarUrl?: string
  ) => void;
}

type QuickFilter = 'none' | 'recent' | 'short' | 'no_gear' | 'gear' | 'burn';

export const TrainingHomeView: React.FC<TrainingHomeViewProps> = ({
  state,
  onSelectWorkout,
  onStartAscensionTrial,
  onOpenAntiExcuse,
  onResumeActive,
  onCheerRankUp,
  onOpenRanks,
  onQuickChallenge,
}) => {
  const [activeFocus, setActiveFocus] = useState<BodyFocusKey>('chest');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('none');

  const consecutiveDays = useMemo(
    () => getEffectiveRankDays(state.profile, state.workouts, state.restDays),
    [state.profile, state.workouts, state.restDays]
  );

  const rules = useMemo(
    () => mergeRankRulesConfig(state.rankRulesConfig),
    [state.rankRulesConfig]
  );
  const speedDaysLabel = String(rules.speedBonusDaysReduction).replace('.', ',');

  const ascensionGate = useMemo(
    () => computeAscensionGateStatus(consecutiveDays, state.rankDiscipline, state.ascensionTrials),
    [consecutiveDays, state.rankDiscipline, state.ascensionTrials]
  );
  const rankInfo = useMemo(
    () => ({
      current: ascensionGate.effectiveTier,
      next: ascensionGate.nextTier,
      daysToNext: ascensionGate.daysRemaining,
      progressPct: ascensionGate.progressPct,
    }),
    [ascensionGate]
  );
  const discipline = state.rankDiscipline;
  const activeRedemption =
    discipline?.activeRedemptionQuest &&
    !discipline.activeRedemptionQuest.completed &&
    !discipline.activeRedemptionQuest.failed
      ? discipline.activeRedemptionQuest
      : null;
  const missedThisWeek = discipline?.missedConsecutiveThisWeek ?? 0;
  const fastCountThisWeek = discipline?.fastVerifiedDatesThisWeek?.length ?? 0;

  const lastDateByTemplate = useMemo(() => {
    const map: Record<string, string> = {};
    for (const w of state.workouts) {
      if (w.templateId) {
        map[w.templateId] = w.finishedAt;
      }
    }
    return map;
  }, [state.workouts]);

  const visibleWorkouts = useMemo<FocusWorkoutCard[]>(() => {
    const allFocus = state.focusWorkouts;
    if (quickFilter === 'short') {
      return allFocus.filter((w) => w.estimatedMin <= 16).slice(0, 6);
    }
    if (quickFilter === 'no_gear') {
      return allFocus.filter((w) => w.environment === 'home' || w.environment === 'street').slice(0, 6);
    }
    if (quickFilter === 'gear') {
      return allFocus.filter((w) => w.environment === 'gym').slice(0, 6);
    }
    if (quickFilter === 'burn') {
      return [...allFocus].sort((a, b) => b.kcalEstimate - a.kcalEstimate).slice(0, 5);
    }
    if (quickFilter === 'recent') {
      const doneIds = new Set(state.workouts.map((w) => w.templateId).filter(Boolean));
      const matched = allFocus.filter((w) => doneIds.has(w.id));
      return matched.length > 0 ? matched : allFocus.slice(0, 4);
    }
    return allFocus
      .filter((w) => w.focusKey === activeFocus)
      .sort((a, b) => a.level - b.level);
  }, [activeFocus, quickFilter, state.workouts, state.focusWorkouts]);

  const handleHeroClick = (plan: (typeof HERO_PLANS)[number]) => {
    if (plan.action === 'anti_excuse') {
      onOpenAntiExcuse();
      return;
    }
    const target =
      (plan.templateId && state.focusWorkouts.find((w) => w.id === plan.templateId)) ||
      state.focusWorkouts[0];
    if (target) onSelectWorkout(target, plan.image);
  };

  const visibleRankUpFeed = useMemo(() => {
    const bannedIds = new Set(state.squad.filter((m) => m.isBanned).map((m) => m.id));
    if (state.profile.isBanned) bannedIds.add('user-self');
    return state.rankUpFeed.filter((ev) => !bannedIds.has(ev.memberId));
  }, [state.rankUpFeed, state.squad, state.profile.isBanned]);

  return (
    <div className="space-y-5 pb-6">
      {/* 0. MONUMENTAL 24H TABLEAU D'HONNEUR HERO CAROUSEL */}
      <RankUpMarquee
        events={visibleRankUpFeed}
        onCheerEvent={onCheerRankUp}
        onChallengeMember={onQuickChallenge}
        onOpenRanks={onOpenRanks}
      />

      {/* COMPACT PERSONAL RANK & STREAK BAR (E -> B -> A -> S with 3 Level Pips) */}
      <button
        onClick={onOpenRanks}
        className="w-full rounded-2xl bg-[#111115] border border-zinc-800/90 hover:border-amber-500/40 px-3.5 py-2.5 flex items-center gap-3 text-left transition active:scale-[0.99]"
      >
        <RankBadgeSvg code={rankInfo.current.code} size="sm" />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="font-display text-lg font-extrabold uppercase leading-none"
                style={{ color: rankInfo.current.color }}
              >
                Rang {rankInfo.current.code}
              </span>
              {/* 3-Level Pips inside current Rank */}
              <div className="flex items-center gap-1" aria-label={`Niveau ${rankInfo.current.level} sur 3`}>
                {([1, 2, 3] as const).map((lvl) => (
                  <span
                    key={lvl}
                    className="h-1.5 w-3.5 rounded-full transition"
                    style={{
                      backgroundColor:
                        lvl <= rankInfo.current.level ? rankInfo.current.color : '#27272A',
                    }}
                  />
                ))}
              </div>
            </div>
            <span className="text-[11px] font-extrabold text-rose-400 flex items-center gap-1 shrink-0">
              <Flame className="w-3.5 h-3.5 fill-rose-500" /> {formatRankDays(consecutiveDays)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-zinc-900 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${rankInfo.progressPct}%`,
                  backgroundColor: rankInfo.next ? rankInfo.next.color : rankInfo.current.color,
                }}
              />
            </div>
            <span className="text-[10px] font-bold text-zinc-400 shrink-0">
              {ascensionGate.awaitingTrialAtGate && rankInfo.next
                ? `Boss ${rankInfo.next.code} requis !`
                : rankInfo.next
                ? `${formatRankDays(rankInfo.daysToNext)} -> ${rankInfo.next.code}`
                : 'Aura Maximale S PRIME'}
            </span>
          </div>

          {(missedThisWeek > 0 || fastCountThisWeek > 0 || discipline?.speedBonusClaimedThisWeek) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {missedThisWeek > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold border ${
                    missedThisWeek >= Math.max(1, rules.missedSessionsDemotionThreshold - 1)
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  }`}
                >
                  Absences sem. {missedThisWeek}/{rules.missedSessionsDemotionThreshold}
                </span>
              )}
              {(fastCountThisWeek > 0 || discipline?.speedBonusClaimedThisWeek) && (
                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[9.5px] font-extrabold">
                  {discipline?.speedBonusClaimedThisWeek
                    ? `Bonus -${speedDaysLabel}j acquis cette semaine`
                    : `Éclair ${fastCountThisWeek}/${rules.speedBonusSessionsPerWeek} -> -${speedDaysLabel}j`}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 text-zinc-500 shrink-0">
          {state.profile.streakShields > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-emerald-400 flex items-center gap-0.5">
              <Shield className="w-2.5 h-2.5" /> {state.profile.streakShields}
            </span>
          )}
          <ChevronRight className="w-4 h-4" />
        </div>
      </button>

      {/* ACTIVE REDEMPTION QUEST BANNER (When athlete lost a rank after 3 consecutive missed sessions) */}
      {activeRedemption && (
        <div className="rounded-2xl bg-gradient-to-br from-rose-500/20 via-[#181115] to-[#111115] border border-rose-500/50 p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[9.5px] font-black uppercase tracking-wider text-rose-300">
                <ShieldAlert className="w-3 h-3" /> Quête de Reconquête ({activeRedemption.durationDays}j)
              </span>
              <h3 className="font-display text-xl font-extrabold uppercase text-white">
                {activeRedemption.title}
              </h3>
              <p className="text-[11px] text-zinc-300 leading-snug">
                {activeRedemption.description}
              </p>
            </div>
            <RankBadgeSvg code={activeRedemption.lostRankCode} size="sm" />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 rounded-full bg-zinc-950 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                style={{
                  width: `${Math.round(
                    (activeRedemption.completedSessions / Math.max(1, activeRedemption.targetSessions)) * 100
                  )}%`,
                }}
              />
            </div>
            <span className="text-[11px] font-extrabold text-amber-300 shrink-0">
              {activeRedemption.completedSessions}/{activeRedemption.targetSessions} séances
            </span>
          </div>
        </div>
      )}

      {/* ASCENSION TRIAL CARD (Quête Boss pour passer au rang supérieur) */}
      {onStartAscensionTrial && ascensionGate.trial && (
        <AscensionTrialCard
          gate={ascensionGate}
          attemptsCount={
            discipline?.trialAttemptsByTarget?.[ascensionGate.trial.toCode] ?? 0
          }
          compact
          onStartTrial={onStartAscensionTrial}
        />
      )}

      {/* Resume Active Workout Banner if minimized */}
      {state.activeWorkout && (
        <button
          onClick={onResumeActive}
          className="w-full px-4 py-3 rounded-2xl bg-amber-500 text-zinc-950 flex items-center justify-between shadow-lg shadow-amber-500/20"
        >
          <div className="text-left min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">Séance en cours</p>
            <p className="font-display text-lg font-extrabold uppercase truncate">{state.activeWorkout.name}</p>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-zinc-950 text-white text-xs font-bold flex items-center gap-1.5 shrink-0">
            <Play className="w-3.5 h-3.5 fill-current" /> Reprendre
          </span>
        </button>
      )}

      {/* 1. PLANS DU COACH — STREAMLINED HORIZONTAL CARDS */}
      <section className="space-y-2.5">
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
          Programmes du Coach
        </h2>
        <div className="-mx-4 px-4 overflow-x-auto no-scrollbar snap-x snap-mandatory flex gap-3">
          {HERO_PLANS.map((plan) => {
            const cardBg =
              plan.accent === 'gold'
                ? 'from-amber-500/20 via-[#161412] to-[#101014] border-amber-500/40'
                : plan.accent === 'crimson'
                ? 'from-rose-600/20 via-[#171114] to-[#101014] border-rose-500/40'
                : 'from-zinc-800/55 via-[#141418] to-[#0E0E12] border-zinc-700/65';

            const badgeBg =
              plan.accent === 'gold'
                ? 'bg-amber-400 text-zinc-950'
                : plan.accent === 'crimson'
                ? 'bg-rose-500 text-white'
                : 'bg-zinc-200 text-zinc-950';

            return (
              <div
                key={plan.id}
                className={`relative snap-start shrink-0 w-[80%] sm:w-[320px] rounded-3xl overflow-hidden bg-gradient-to-br ${cardBg} border p-4 flex flex-col justify-between min-h-[172px]`}
              >
                <img
                  src={plan.image}
                  alt={plan.title}
                  className="absolute right-0 top-0 h-full w-[50%] object-cover object-top opacity-55 pointer-events-none"
                  style={{
                    maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 35%, rgba(0,0,0,0) 100%)',
                    WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 35%, rgba(0,0,0,0) 100%)',
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0F] via-transparent to-transparent pointer-events-none" />

                <div className="relative z-10 space-y-2">
                  <span className={`inline-block px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wider ${badgeBg}`}>
                    {plan.badge}
                  </span>
                  <h3 className="font-display text-2xl font-extrabold uppercase text-white leading-[0.95] max-w-[66%]">
                    {plan.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-zinc-300 max-w-[75%]">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-amber-400" /> {plan.dailyTime}
                    </span>
                    <span className="flex items-center gap-1">
                      <BarChart3 className="w-3 h-3 text-amber-400" /> {plan.level}
                    </span>
                    <span className="flex items-center gap-1">
                      <Target className="w-3 h-3 text-amber-400" /> {plan.targetArea}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleHeroClick(plan)}
                  className="relative z-10 mt-3.5 w-full py-2.5 px-3.5 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-[0.98] transition text-zinc-950 font-extrabold text-[11px] uppercase tracking-wider flex items-center justify-between shadow-lg shadow-amber-500/20"
                >
                  <span className="flex-1 text-center pl-4">{plan.ctaLabel}</span>
                  <span className="w-5 h-5 rounded-full bg-zinc-950 text-amber-400 flex items-center justify-center shrink-0">
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 1B. SÉANCES PERSONNALISÉES DU COACH (créées / modifiées dans Studio Coach) */}
      {state.coachWorkouts.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
              Séances du Coach
            </h2>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
              {state.coachWorkouts.length} officielles
            </span>
          </div>

          <div className="space-y-2">
            {state.coachWorkouts.map((cw) => (
              <button
                key={cw.id}
                onClick={() => onSelectWorkout(cw, cw.coverImage)}
                className="w-full p-2.5 rounded-2xl bg-[#111115] border border-amber-500/30 hover:border-amber-400/70 flex items-center gap-3.5 text-left transition active:scale-[0.99]"
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-zinc-900 shrink-0 relative">
                  <img
                    src={cw.coverImage}
                    alt={cw.name}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="inline-block px-1.5 py-[1px] rounded bg-amber-500/15 text-amber-300 text-[9px] font-black uppercase tracking-wider">
                    Spécial Coach • {cw.focus}
                  </span>
                  <p className="text-sm font-extrabold text-white truncate mt-0.5">{cw.name}</p>
                  <p className="text-[11px] text-zinc-400">
                    {cw.estimatedMin} min • {cw.exercises.length} exercices
                  </p>
                  <div className="flex items-center gap-0.5 mt-1">
                    {[1, 2, 3].map((lvl) => (
                      <Zap
                        key={lvl}
                        className={`w-3 h-3 ${
                          lvl <= cw.level ? 'text-amber-400 fill-amber-400' : 'text-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-400 shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 2. BODY FOCUS SECTION */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
            Focus Corps
          </h2>
          {quickFilter !== 'none' && (
            <button
              onClick={() => setQuickFilter('none')}
              className="text-xs font-bold text-amber-400"
            >
              Tout voir
            </button>
          )}
        </div>

        <div className="-mx-4 px-4 overflow-x-auto no-scrollbar flex gap-2">
          {BODY_FOCUS_TABS.map((t) => {
            const active = quickFilter === 'none' && activeFocus === t.key;
            return (
              <button
                key={t.key}
                onClick={() => {
                  setQuickFilter('none');
                  setActiveFocus(t.key);
                }}
                className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 border transition ${
                  active
                    ? 'bg-amber-500/15 border-amber-400 text-amber-300'
                    : 'bg-[#141418] border-zinc-800/90 text-zinc-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-zinc-800/60">
          {visibleWorkouts.map((wk) => {
            const lastDate = lastDateByTemplate[wk.id];
            return (
              <button
                key={wk.id}
                onClick={() => onSelectWorkout(wk, wk.thumbnail)}
                className="w-full py-3.5 flex items-center gap-4 text-left hover:bg-white/[0.02] active:scale-[0.99] transition rounded-2xl px-1"
              >
                <div className="w-[74px] h-[74px] rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 shrink-0 relative">
                  <img
                    src={wk.thumbnail}
                    alt={wk.name}
                    className={`w-full h-full object-cover ${wk.thumbnail.includes('coach-') ? 'object-top' : 'object-center'}`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <h3 className="text-[15px] font-bold text-white truncate">{wk.name}</h3>
                  <p className="text-xs text-zinc-400">
                    {wk.estimatedMin} min • {wk.exercises.length} exercices
                  </p>

                  <div className="flex items-center gap-2.5 pt-0.5">
                    <div className="flex items-center gap-0.5" aria-label={`Niveau ${wk.levelLabel}`}>
                      {[1, 2, 3].map((bolt) => (
                        <Zap
                          key={bolt}
                          className={`w-3.5 h-3.5 ${
                            bolt <= wk.level
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-zinc-700 fill-zinc-800'
                          }`}
                        />
                      ))}
                    </div>

                    {lastDate && (
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-semibold text-zinc-400">
                        Dernière fois :{' '}
                        {new Date(lastDate).toLocaleDateString('fr-FR', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. QUICK FILTER CHIPS */}
      <section className="-mx-4 px-4 overflow-x-auto no-scrollbar">
        <div className="grid grid-flow-col grid-rows-2 gap-2 w-max">
          {[
            { id: 'recent' as const, label: 'Récent', icon: Clock },
            { id: 'burn' as const, label: 'Brûler', icon: Flame },
            { id: 'short' as const, label: '7-15 min', icon: Zap },
            { id: 'no_gear' as const, label: 'Sans matériel', icon: CheckCircle2 },
            { id: 'gear' as const, label: 'Avec matériel', icon: Dumbbell },
          ].map((chip) => {
            const Icon = chip.icon;
            const active = quickFilter === chip.id;
            return (
              <button
                key={chip.id}
                onClick={() => setQuickFilter(active ? 'none' : chip.id)}
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition ${
                  active
                    ? 'bg-amber-500/15 border-amber-400 text-amber-300'
                    : 'bg-[#141418] border-zinc-800/90 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-amber-400" />
                {chip.label}
              </button>
            );
          })}
          <button
            onClick={onOpenAntiExcuse}
            className="px-3.5 py-2.5 rounded-xl border bg-rose-500/12 border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-2"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            Mode Anti-Excuse
          </button>
        </div>
      </section>
    </div>
  );
};
