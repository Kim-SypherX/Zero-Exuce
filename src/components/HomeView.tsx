import React, { useMemo, useState } from 'react';
import {
  Flame,
  Play,
  ShieldAlert,
  Check,
  Moon,
  Droplets,
  Share2,
  X,
  Trophy,
  Clock,
  Dumbbell,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AppState,
  CompletedWorkout,
  DailyReadiness,
  ExcuseType,
  WorkoutTemplate,
} from '../types';
import { PROGRAMS, QUICK_PROTEIN_FOODS } from '../data/programs';
import {
  computeSmartStreak,
  formatTonnageFun,
  getRankFromXp,
  todayISO,
} from '../engine/trainingEngine';
import { RankCrestSvg, VectorGlyph } from './Icons';
import { vibrate } from '../utils/audio';

interface HomeViewProps {
  state: AppState;
  nextTemplate: WorkoutTemplate;
  onStartWorkout: (template: WorkoutTemplate, excuse?: ExcuseType) => void;
  onResumeActive: () => void;
  onOpenAntiExcuse: () => void;
  onUpdateReadiness: (r: DailyReadiness) => void;
  onLogRestDay: () => void;
  onAddProtein: (grams: number, label: string) => void;
  onAddWater: (liters: number) => void;
  onOpenShareCard: (workout: CompletedWorkout) => void;
  onNavigate: (tab: 'programs' | 'body' | 'community') => void;
}

const RingProgress: React.FC<{ pct: number; color: string; valueText: string }> = ({
  pct,
  color,
  valueText,
}) => {
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, pct)) / 100) * c;
  return (
    <div className="relative w-14 h-14 flex items-center justify-center">
      <svg viewBox="0 0 60 60" className="w-full h-full -rotate-90">
        <circle cx="30" cy="30" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4.5" />
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-300"
        />
      </svg>
      <span className="absolute text-xs font-extrabold text-white">{valueText}</span>
    </div>
  );
};

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  nextTemplate,
  onStartWorkout,
  onResumeActive,
  onOpenAntiExcuse,
  onUpdateReadiness,
  onLogRestDay,
  onAddProtein,
  onAddWater,
  onOpenShareCard,
  onNavigate,
}) => {
  const today = todayISO();
  const [sheet, setSheet] = useState<'readiness' | 'nutrition' | 'history' | null>(null);

  const readiness: DailyReadiness = state.readinessByDate[today] ?? {
    date: today,
    sleep: 4,
    energy: 4,
    soreness: 4,
    score: 80,
  };

  const nutrition = state.nutritionByDate[today] ?? {
    date: today,
    proteinG: 0,
    proteinGoalG: Math.round(state.profile.bodyweightKg * 1.9),
    waterL: 0,
    waterGoalL: 3.0,
    mealsLogged: [],
  };

  const streak = useMemo(
    () => computeSmartStreak(state.workouts, state.restDays, state.profile),
    [state.workouts, state.restDays, state.profile]
  );

  const rank = useMemo(() => getRankFromXp(state.profile.xp), [state.profile.xp]);

  const activeProgram = useMemo(
    () => PROGRAMS.find((p) => p.id === state.profile.activeProgramId) ?? PROGRAMS[0],
    [state.profile.activeProgramId]
  );

  const monthlyTonnage = useMemo(() => {
    const cutoff = Date.now() - 30 * 86400000;
    return state.workouts
      .filter((w) => new Date(w.finishedAt).getTime() >= cutoff)
      .reduce((acc, w) => acc + w.totalVolumeKg, 0);
  }, [state.workouts]);

  const funMonth = useMemo(() => formatTonnageFun(monthlyTonnage), [monthlyTonnage]);

  const alreadyLoggedRestToday = state.restDays.some((r) => r.date === today);
  const alreadyTrainedToday = state.workouts.some((w) => w.finishedAt.slice(0, 10) === today);

  const updateReadinessMetric = (field: 'sleep' | 'energy' | 'soreness', val: number) => {
    vibrate(12);
    const next = { ...readiness, [field]: val, date: today };
    next.score = Math.round(((next.sleep + next.energy + next.soreness) / 15) * 100);
    onUpdateReadiness(next);
  };

  const proteinPct = Math.min(100, Math.round((nutrition.proteinG / Math.max(1, nutrition.proteinGoalG)) * 100));
  const waterPct = Math.min(100, Math.round((nutrition.waterL / Math.max(0.5, nutrition.waterGoalL)) * 100));
  const lastWorkout = state.workouts[state.workouts.length - 1];

  return (
    <div className="space-y-5 pb-6">
      {/* Resume Active Banner */}
      {state.activeWorkout && (
        <button
          onClick={onResumeActive}
          className="w-full px-4 py-3.5 rounded-2xl bg-amber-500 text-zinc-950 flex items-center justify-between shadow-lg shadow-amber-500/20"
        >
          <div className="text-left min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">En cours</p>
            <p className="font-display text-lg font-extrabold uppercase truncate">
              {state.activeWorkout.name}
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-zinc-950 text-white text-xs font-bold flex items-center gap-1.5 shrink-0">
            <Play className="w-3.5 h-3.5 fill-current" /> Reprendre
          </span>
        </button>
      )}

      {/* Minimal Header Strip: Greeting + Rank Crest */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-zinc-400">{activeProgram.name}</p>
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-white">
            Salut {state.profile.name}
          </h1>
        </div>
        <button
          onClick={() => onNavigate('body')}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700 transition"
        >
          <div className="text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              {rank.current.name}
            </div>
            <div className="text-xs font-extrabold text-white">{state.profile.xp} XP</div>
          </div>
          <RankCrestSvg color={rank.current.color} short={rank.current.short} size="sm" />
        </button>
      </div>

      {/* HERO WORKOUT CARD — Clean Editorial Nike/Whoop aesthetic */}
      <section className="relative rounded-3xl overflow-hidden border border-zinc-800/90 min-h-[268px] flex flex-col justify-end">
        <img
          src={activeProgram.coverImage}
          alt={activeProgram.name}
          className="absolute inset-0 w-full h-full object-cover object-top opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/75 to-[#09090B]/20" />

        <div className="relative z-10 p-5 space-y-4">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
            <span className="px-2.5 py-1 rounded-full bg-amber-500 text-zinc-950 font-extrabold">
              Sem. {state.profile.currentMesocycleWeek}/4
            </span>
            <span className="px-2.5 py-1 rounded-full bg-black/60 border border-white/10 text-zinc-200 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-400" /> {nextTemplate.estimatedMin}m
            </span>
            <span className="px-2.5 py-1 rounded-full bg-black/60 border border-white/10 text-zinc-200 flex items-center gap-1">
              <Dumbbell className="w-3 h-3 text-amber-400" /> {nextTemplate.exercises.length} exos
            </span>
          </div>

          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white leading-none">
              {nextTemplate.name}
            </h2>
            <p className="text-xs text-zinc-300 mt-1.5">{nextTemplate.subtitle}</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              onClick={() => {
                vibrate(25);
                onStartWorkout(nextTemplate);
              }}
              className="flex-1 py-3.5 px-5 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] transition text-zinc-950 font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
            >
              <Play className="w-4 h-4 fill-current" />
              Démarrer
            </button>
            <button
              onClick={() => {
                vibrate(15);
                onOpenAntiExcuse();
              }}
              className="py-3.5 px-4 rounded-2xl bg-zinc-950/85 hover:bg-zinc-900 active:scale-[0.98] transition border border-rose-500/45 text-rose-300 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              Mode Anti-Excuse
            </button>
          </div>
        </div>
      </section>

      {/* COMPACT WEEKLY SMART STREAK STRIP */}
      <section className="rounded-3xl bg-[#111115] border border-zinc-800/80 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-white">
              {streak.weeksStreak} sem. de suite
            </span>
            <span className="text-xs text-zinc-500">
              • {streak.thisWeekSessions}/{streak.weeklyGoal}
            </span>
          </div>

          {!alreadyTrainedToday && (
            <button
              onClick={() => {
                if (!alreadyLoggedRestToday) {
                  vibrate(15);
                  onLogRestDay();
                }
              }}
              disabled={alreadyLoggedRestToday}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border transition ${
                alreadyLoggedRestToday
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-emerald-500/40'
              }`}
            >
              <Moon className="w-3 h-3" />
              {alreadyLoggedRestToday ? 'Repos validé' : 'Jour repos'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {streak.weekDays.map((d) => {
            const isWorkout = d.status === 'workout';
            const isRest = d.status === 'rest';
            const isToday = d.status === 'today';
            return (
              <div
                key={d.iso}
                className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition ${
                  isWorkout
                    ? 'bg-amber-500 text-zinc-950'
                    : isRest
                    ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                    : isToday
                    ? 'bg-zinc-900 border border-amber-400 text-white'
                    : 'bg-zinc-950/70 border border-zinc-900 text-zinc-500'
                }`}
              >
                <span>{d.label}</span>
                {isWorkout && <Check className="w-3 h-3 stroke-[3]" />}
                {isRest && <Moon className="w-3 h-3" />}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3 GLANCEABLE RINGS / TILES (Tap -> Clean Bottom Sheet) */}
      <section className="grid grid-cols-3 gap-2.5">
        <button
          onClick={() => setSheet('readiness')}
          className="rounded-3xl bg-[#111115] hover:bg-zinc-900/90 border border-zinc-800/80 p-3.5 flex flex-col items-center gap-2 transition active:scale-[0.98]"
        >
          <RingProgress
            pct={readiness.score}
            color={readiness.score >= 75 ? '#10B981' : readiness.score >= 55 ? '#F59E0B' : '#F43F5E'}
            valueText={`${readiness.score}%`}
          />
          <div className="text-center">
            <p className="text-xs font-bold text-white">Forme</p>
            <p className="text-[10px] text-zinc-500">Check-in</p>
          </div>
        </button>

        <button
          onClick={() => setSheet('nutrition')}
          className="rounded-3xl bg-[#111115] hover:bg-zinc-900/90 border border-zinc-800/80 p-3.5 flex flex-col items-center gap-2 transition active:scale-[0.98]"
        >
          <RingProgress pct={proteinPct} color="#F59E0B" valueText={`${nutrition.proteinG}g`} />
          <div className="text-center">
            <p className="text-xs font-bold text-white">Protéines</p>
            <p className="text-[10px] text-zinc-500">{nutrition.waterL.toFixed(1)}L eau</p>
          </div>
        </button>

        <button
          onClick={() => setSheet('history')}
          className="rounded-3xl bg-[#111115] hover:bg-zinc-900/90 border border-zinc-800/80 p-3.5 flex flex-col items-center justify-between gap-2 transition active:scale-[0.98]"
        >
          <div className="w-14 h-14 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <VectorGlyph name={funMonth.iconKey} className="w-7 h-7" />
          </div>
          <div className="text-center">
            <p className="text-xs font-bold text-white">{(monthlyTonnage / 1000).toFixed(1)} t</p>
            <p className="text-[10px] text-zinc-500 truncate max-w-[92px]">{funMonth.label}</p>
          </div>
        </button>
      </section>

      {/* LAST WORKOUT SINGLE COMPACT ROW */}
      {lastWorkout && (
        <div className="rounded-2xl bg-[#111115] border border-zinc-800/80 px-4 py-3 flex items-center justify-between gap-3">
          <button
            onClick={() => setSheet('history')}
            className="text-left min-w-0 flex-1"
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Dernière séance
            </p>
            <p className="text-sm font-bold text-white truncate">{lastWorkout.name}</p>
            <p className="text-[11px] text-zinc-400">
              {lastWorkout.totalVolumeKg.toLocaleString('fr-FR')} kg • {lastWorkout.totalSets} séries
              {lastWorkout.prsCount > 0 ? ` • ${lastWorkout.prsCount} PR` : ''}
            </p>
          </button>
          <button
            onClick={() => onOpenShareCard(lastWorkout)}
            className="w-10 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-amber-400 shrink-0"
            aria-label="Partager la séance"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* BOTTOM SHEET 1: READINESS CHECK-IN */}
      {sheet === 'readiness' && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 p-5 space-y-5 animate-pop-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-xl font-extrabold uppercase text-white">
                  Forme du jour • {readiness.score}%
                </h3>
              </div>
              <button
                onClick={() => setSheet(null)}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5">
              {[
                { key: 'sleep' as const, label: 'Sommeil', value: readiness.sleep },
                { key: 'energy' as const, label: 'Énergie', value: readiness.energy },
                { key: 'soreness' as const, label: 'Fraîcheur musculaire', value: readiness.soreness },
              ].map((m) => (
                <div key={m.key} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-zinc-300">{m.label}</span>
                    <span className="text-amber-400">{m.value}/5</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        onClick={() => updateReadinessMetric(m.key, n)}
                        className={`h-9 rounded-xl text-xs font-bold border transition ${
                          n <= m.value
                            ? 'bg-amber-500 border-amber-400 text-zinc-950'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => setSheet(null)}
              className="w-full py-3 rounded-2xl bg-white text-zinc-950 font-extrabold text-xs uppercase tracking-wider"
            >
              Valider
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM SHEET 2: PRAGMATIC NUTRITION & WATER */}
      {sheet === 'nutrition' && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 p-5 space-y-4 animate-pop-in">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold uppercase text-white">
                Protéines & Hydratation
              </h3>
              <button
                onClick={() => setSheet(null)}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-zinc-400">Protéines</span>
                  <span className="text-amber-400">{nutrition.proteinG}/{nutrition.proteinGoalG}g</span>
                </div>
                <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                  <div className="h-full bg-amber-400 rounded-full" style={{ width: `${proteinPct}%` }} />
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-zinc-400">Eau</span>
                  <span className="text-sky-400">{nutrition.waterL.toFixed(2)}/{nutrition.waterGoalL}L</span>
                </div>
                <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                  <div className="h-full bg-sky-400 rounded-full" style={{ width: `${waterPct}%` }} />
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                vibrate(12);
                onAddWater(0.25);
              }}
              className="w-full py-2.5 rounded-xl bg-sky-500/15 border border-sky-500/35 text-sky-300 text-xs font-bold flex items-center justify-center gap-2"
            >
              <Droplets className="w-4 h-4" /> +250 ml d’eau
            </button>

            <div className="grid grid-cols-2 gap-2">
              {QUICK_PROTEIN_FOODS.map((food) => (
                <button
                  key={food.name}
                  onClick={() => {
                    vibrate(12);
                    onAddProtein(food.proteinG, food.name);
                  }}
                  className="p-3 rounded-xl bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-2 text-xs transition active:scale-[0.97]"
                >
                  <span className="flex items-center gap-2 text-zinc-200 truncate">
                    <VectorGlyph name={food.iconKey} className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="truncate">{food.name}</span>
                  </span>
                  <span className="font-extrabold text-amber-400 shrink-0">+{food.proteinG}g</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM SHEET 3: HISTORY & SHARE CARDS */}
      {sheet === 'history' && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 max-h-[82vh] flex flex-col animate-pop-in">
            <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  30 jours • {funMonth.label}
                </p>
                <h3 className="font-display text-2xl font-extrabold uppercase text-white">
                  Historique ({state.workouts.length})
                </h3>
              </div>
              <button
                onClick={() => setSheet(null)}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2 overflow-y-auto">
              {[...state.workouts].reverse().map((w) => (
                <div
                  key={w.id}
                  className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800/90 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{w.name}</p>
                    <div className="flex items-center gap-2.5 text-[11px] text-zinc-400 mt-0.5">
                      <span>{new Date(w.finishedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}</span>
                      <span>{w.totalVolumeKg.toLocaleString('fr-FR')} kg</span>
                      {w.prsCount > 0 && (
                        <span className="text-amber-400 font-bold flex items-center gap-0.5">
                          <Trophy className="w-3 h-3" /> {w.prsCount}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setSheet(null);
                      onOpenShareCard(w);
                    }}
                    className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-amber-400 shrink-0"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
