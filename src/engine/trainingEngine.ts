import { EXERCISE_MAP, EXERCISES } from '../data/exercises';
import { VectorIconKey } from '../components/Icons';
import {
  ActiveExerciseLog,
  ActiveWorkout,
  CompletedWorkout,
  DailyFlashChallenge,
  ExcuseType,
  Exercise,
  MuscleGroup,
  RankCode,
  RankLetter,
  RankLevel,
  RestDayLog,
  SetLog,
  UserProfile,
  WorkoutTemplate,
} from '../types';

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function effectiveLoadKg(exercise: Exercise, weightKg: number, bodyweightKg: number): number {
  if (exercise.loadType === 'timed') return 0;
  if (exercise.loadType === 'weighted') return Math.max(0, weightKg);
  const bwFactor =
    exercise.id.includes('pushup')
      ? 0.65
      : exercise.id.includes('australian')
      ? 0.6
      : exercise.id.includes('bridge') || exercise.id.includes('floor')
      ? 0.45
      : exercise.id.includes('bulgarian')
      ? 0.72
      : 0.92;
  return Math.round(bodyweightKg * bwFactor * 10) / 10 + Math.max(0, weightKg);
}

export function estimate1RM(loadKg: number, reps: number): number {
  if (loadKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(loadKg * 10) / 10;
  const capped = Math.min(reps, 20);
  return Math.round(loadKg * (1 + capped / 30) * 10) / 10;
}

export interface ExerciseHistoryStats {
  lastSessionSets: { weightKg: number; reps: number; rpe?: number }[];
  lastDate?: string;
  bestWeightKg: number;
  best1RM: number;
  bestReps: number;
  bestSetVolume: number;
  progressionPoints: { date: string; est1RM: number; topWeight: number; volume: number }[];
}

export function getExerciseHistory(
  exerciseId: string,
  workouts: CompletedWorkout[],
  bodyweightKg: number
): ExerciseHistoryStats {
  const exercise = EXERCISE_MAP[exerciseId];
  const sorted = [...workouts].sort(
    (a, b) => new Date(a.finishedAt).getTime() - new Date(b.finishedAt).getTime()
  );

  let bestWeightKg = 0;
  let best1RM = 0;
  let bestReps = 0;
  let bestSetVolume = 0;
  let lastSessionSets: { weightKg: number; reps: number; rpe?: number }[] = [];
  let lastDate: string | undefined;
  const progressionPoints: { date: string; est1RM: number; topWeight: number; volume: number }[] = [];

  for (const w of sorted) {
    const match = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!match) continue;
    const doneSets = match.sets.filter((s) => s.completed && !s.isWarmup && s.reps > 0);
    if (doneSets.length === 0) continue;

    lastSessionSets = doneSets.map((s) => ({ weightKg: s.weightKg, reps: s.reps, rpe: s.rpe }));
    lastDate = w.finishedAt;

    let sessionBest1RM = 0;
    let sessionTopWeight = 0;
    let sessionVol = 0;

    for (const s of doneSets) {
      const eff = exercise ? effectiveLoadKg(exercise, s.weightKg, bodyweightKg) : s.weightKg;
      const e1rm = estimate1RM(eff, s.reps);
      const setVol = eff * s.reps;
      if (s.weightKg > bestWeightKg) bestWeightKg = s.weightKg;
      if (e1rm > best1RM) best1RM = e1rm;
      if (s.reps > bestReps) bestReps = s.reps;
      if (setVol > bestSetVolume) bestSetVolume = setVol;

      if (e1rm > sessionBest1RM) sessionBest1RM = e1rm;
      if (s.weightKg > sessionTopWeight) sessionTopWeight = s.weightKg;
      sessionVol += setVol;
    }

    progressionPoints.push({
      date: w.finishedAt.slice(0, 10),
      est1RM: Math.round(sessionBest1RM * 10) / 10,
      topWeight: sessionTopWeight,
      volume: Math.round(sessionVol),
    });
  }

  return {
    lastSessionSets,
    lastDate,
    bestWeightKg,
    best1RM,
    bestReps,
    bestSetVolume,
    progressionPoints,
  };
}

export function suggestNextTarget(
  exercise: Exercise,
  history: ExerciseHistoryStats,
  targetRepsMin: number,
  targetRepsMax: number,
  readinessScore = 80
): { weightKg: number; reps: number; label: string } {
  if (history.lastSessionSets.length === 0) {
    const startWeight =
      exercise.loadType === 'weighted'
        ? exercise.pattern === 'legs'
          ? 40
          : exercise.primaryMuscle === 'side_delts' || exercise.primaryMuscle === 'rear_delts'
          ? 8
          : 20
        : 0;
    return {
      weightKg: startWeight,
      reps: targetRepsMin,
      label: exercise.loadType === 'timed' ? `Cible ${targetRepsMin}s` : `Cible ${targetRepsMin} reps`,
    };
  }

  const top = history.lastSessionSets[0];
  const avgRpe =
    history.lastSessionSets.reduce((acc, s) => acc + (s.rpe ?? 8), 0) /
    history.lastSessionSets.length;

  if (readinessScore < 50) {
    return {
      weightKg: top.weightKg,
      reps: top.reps,
      label: `Maintien ${top.weightKg > 0 ? `${top.weightKg} kg x ` : ''}${top.reps}`,
    };
  }

  if (exercise.loadType === 'timed') {
    const nextSec = top.reps + 5;
    return { weightKg: 0, reps: nextSec, label: `Cible ${nextSec}s (+5s)` };
  }

  if (exercise.loadType === 'bodyweight') {
    const nextReps = top.reps + 1;
    return { weightKg: 0, reps: nextReps, label: `Cible ${nextReps} reps (+1)` };
  }

  if (top.reps >= targetRepsMax && avgRpe <= 8.5) {
    const nextW = Math.round((top.weightKg + exercise.defaultIncrementKg) * 100) / 100;
    return {
      weightKg: nextW,
      reps: targetRepsMin,
      label: `+${exercise.defaultIncrementKg} kg -> ${nextW} kg x ${targetRepsMin}`,
    };
  }

  const nextReps = top.reps + 1;
  return {
    weightKg: top.weightKg,
    reps: nextReps,
    label: `Cible ${top.weightKg > 0 ? `${top.weightKg} kg x ` : ''}${nextReps} (+1)`,
  };
}

export function detectSetPR(
  exercise: Exercise,
  set: SetLog,
  history: ExerciseHistoryStats,
  bodyweightKg: number
): ('weight' | '1rm' | 'reps' | 'volume')[] {
  if (!set.completed || set.isWarmup || set.reps <= 0) return [];
  if (history.lastSessionSets.length === 0) return [];

  const prs: ('weight' | '1rm' | 'reps' | 'volume')[] = [];
  const eff = effectiveLoadKg(exercise, set.weightKg, bodyweightKg);
  const e1rm = estimate1RM(eff, set.reps);
  const vol = eff * set.reps;

  if (exercise.loadType === 'weighted' && set.weightKg > history.bestWeightKg) {
    prs.push('weight');
  }
  if (e1rm > history.best1RM + 0.4 && exercise.loadType !== 'timed') {
    prs.push('1rm');
  }
  if ((exercise.loadType === 'bodyweight' || exercise.loadType === 'timed') && set.reps > history.bestReps) {
    prs.push('reps');
  }
  if (vol > history.bestSetVolume + 5 && prs.length === 0) {
    prs.push('volume');
  }
  return prs;
}

export function createActiveWorkoutFromTemplate(
  template: WorkoutTemplate,
  workouts: CompletedWorkout[],
  bodyweightKg: number,
  options?: { programId?: string; excuseMode?: ExcuseType; readinessScore?: number }
): ActiveWorkout {
  const excuseMode = options?.excuseMode;
  const readiness = options?.readinessScore ?? 80;
  let specs = [...template.exercises];
  let workoutName = template.name;

  if (excuseMode === '20min') {
    workoutName = `Express 20 min — ${template.name.split('—')[0].trim()}`;
    specs = specs.slice(0, 3).map((s) => ({
      ...s,
      sets: Math.max(2, Math.min(3, s.sets)),
      restSec: Math.min(60, s.restSec),
    }));
  } else if (excuseMode === 'tired') {
    workoutName = `Minimum Viable — ${template.name.split('—')[0].trim()}`;
    specs = specs.slice(0, 4).map((s) => ({
      ...s,
      sets: Math.max(2, Math.round(s.sets * 0.6)),
      restSec: s.restSec + 15,
    }));
  } else if (excuseMode === 'no_gym') {
    workoutName = `Street Auto — ${template.name.split('—')[0].trim()}`;
    const used = new Set<string>();
    specs = specs.map((s) => {
      const ex = EXERCISE_MAP[s.exerciseId];
      let targetId = s.exerciseId;
      if (ex && !ex.equipment.includes('street') && !ex.equipment.includes('home')) {
        if (ex.bodyweightEquivalentId && !used.has(ex.bodyweightEquivalentId)) {
          targetId = ex.bodyweightEquivalentId;
        } else {
          const fallback = EXERCISES.find(
            (cand) =>
              cand.primaryMuscle === ex.primaryMuscle &&
              (cand.equipment.includes('street') || cand.equipment.includes('home')) &&
              !used.has(cand.id)
          );
          if (fallback) targetId = fallback.id;
        }
      }
      used.add(targetId);
      const newEx = EXERCISE_MAP[targetId];
      return {
        ...s,
        exerciseId: targetId,
        restSec: newEx?.defaultRestSec ?? s.restSec,
      };
    });
  } else if (excuseMode === 'crowded') {
    workoutName = `Haltères Seuls — ${template.name.split('—')[0].trim()}`;
    const used = new Set<string>();
    specs = specs.map((s) => {
      const ex = EXERCISE_MAP[s.exerciseId];
      let targetId = s.exerciseId;
      if (ex && !ex.equipment.includes('dumbbells') && !ex.equipment.includes('street')) {
        if (ex.dumbbellEquivalentId && !used.has(ex.dumbbellEquivalentId)) {
          targetId = ex.dumbbellEquivalentId;
        } else if (ex.bodyweightEquivalentId && !used.has(ex.bodyweightEquivalentId)) {
          targetId = ex.bodyweightEquivalentId;
        }
      }
      used.add(targetId);
      return { ...s, exerciseId: targetId };
    });
  } else if (excuseMode === 'lazy') {
    workoutName = `Protocole 5 Minutes`;
    specs = specs.slice(0, 2).map((s) => ({
      ...s,
      sets: 2,
      restSec: 60,
    }));
  }

  const exercises: ActiveExerciseLog[] = specs.map((spec) => {
    const ex = EXERCISE_MAP[spec.exerciseId];
    const hist = getExerciseHistory(spec.exerciseId, workouts, bodyweightKg);
    const suggestion = ex
      ? suggestNextTarget(ex, hist, spec.repsMin, spec.repsMax, excuseMode === 'tired' ? 40 : readiness)
      : { weightKg: 20, reps: spec.repsMin, label: '' };

    const sets: SetLog[] = Array.from({ length: spec.sets }).map((_, i) => {
      const prevSet = hist.lastSessionSets[i];
      const baseWeight =
        excuseMode === 'tired'
          ? Math.round((prevSet?.weightKg ?? suggestion.weightKg) * 0.9 * 2) / 2
          : i === 0
          ? suggestion.weightKg
          : prevSet?.weightKg ?? suggestion.weightKg;
      const baseReps = i === 0 ? suggestion.reps : prevSet?.reps ?? suggestion.reps;

      return {
        id: uid('set'),
        weightKg: Math.max(0, baseWeight),
        reps: Math.max(1, baseReps),
        rpe: excuseMode === 'tired' ? 7 : 8,
        completed: false,
      };
    });

    return {
      id: uid('aex'),
      exerciseId: spec.exerciseId,
      targetSets: spec.sets,
      targetRepsMin: spec.repsMin,
      targetRepsMax: spec.repsMax,
      restSec: spec.restSec,
      mode: spec.mode,
      sets,
    };
  });

  const estimatedMin =
    excuseMode === '20min'
      ? Math.min(20, Math.max(12, Math.round(template.estimatedMin * 0.6)))
      : excuseMode === 'lazy'
      ? 6
      : excuseMode === 'tired'
      ? Math.max(10, Math.round(template.estimatedMin * 0.75))
      : Math.max(5, template.estimatedMin || 15);

  return {
    id: uid('wk'),
    name: workoutName,
    programId: options?.programId,
    templateId: template.id,
    estimatedMin,
    startedAt: new Date().toISOString(),
    excuseMode,
    readinessAtStart: readiness,
    exercises,
  };
}

export interface TonnageComparison {
  iconKey: VectorIconKey;
  label: string;
  detail: string;
  countText: string;
}

const TONNAGE_OBJECTS: { kg: number; iconKey: VectorIconKey; name: string; plural: string }[] = [
  { kg: 220, iconKey: 'moto', name: 'moto sportive', plural: 'motos sportives' },
  { kg: 1350, iconKey: 'car', name: 'voiture', plural: 'voitures' },
  { kg: 2400, iconKey: 'suv', name: '4x4 blindé', plural: '4x4 blindés' },
  { kg: 5500, iconKey: 'elephant', name: 'éléphant', plural: 'éléphants' },
  { kg: 13000, iconKey: 'bus', name: 'bus urbain', plural: 'bus urbains' },
  { kg: 45000, iconKey: 'plane', name: 'avion de ligne', plural: 'avions de ligne' },
  { kg: 140000, iconKey: 'whale', name: 'baleine bleue', plural: 'baleines bleues' },
];

export function formatTonnageFun(totalKg: number): TonnageComparison {
  if (totalKg <= 0) {
    return {
      iconKey: 'moto',
      label: '0 kg',
      detail: 'Enregistre ta première série',
      countText: '0 kg',
    };
  }
  let chosen = TONNAGE_OBJECTS[0];
  for (const obj of TONNAGE_OBJECTS) {
    if (totalKg >= obj.kg * 0.85) {
      chosen = obj;
    }
  }
  const ratio = Math.round((totalKg / chosen.kg) * 10) / 10;
  const label = ratio <= 1.2 ? `1 ${chosen.name}` : `${ratio} ${chosen.plural}`;
  return {
    iconKey: chosen.iconKey,
    label,
    detail: `${Math.round(totalKg).toLocaleString('fr-FR')} kg = ${label}`,
    countText: `${Math.round(totalKg).toLocaleString('fr-FR')} kg`,
  };
}

export function finalizeWorkout(
  active: ActiveWorkout,
  previousWorkouts: CompletedWorkout[],
  bodyweightKg: number
): CompletedWorkout {
  const finishedAt = new Date().toISOString();
  const wallSec = Math.max(
    1,
    Math.round((new Date(finishedAt).getTime() - new Date(active.startedAt).getTime()) / 1000)
  );
  const actualSec = active.telemetry ? Math.max(1, Math.round(active.telemetry.monotonicSec)) : wallSec;
  const durationMin = Math.max(1, Math.round((actualSec / 60) * 10) / 10);

  let totalVolumeKg = 0;
  let totalSets = 0;
  let prsCount = 0;
  const prExerciseNames: string[] = [];

  const updatedExercises = active.exercises.map((aex) => {
    const ex = EXERCISE_MAP[aex.exerciseId];
    const hist = getExerciseHistory(aex.exerciseId, previousWorkouts, bodyweightKg);
    const updatedSets = aex.sets.map((s) => {
      if (!s.completed || s.isWarmup) return s;
      totalSets += 1;
      const eff = ex ? effectiveLoadKg(ex, s.weightKg, bodyweightKg) : s.weightKg;
      totalVolumeKg += eff * (ex?.loadType === 'timed' ? 0 : s.reps);
      const prTypes = ex ? detectSetPR(ex, s, hist, bodyweightKg) : [];
      if (prTypes.length > 0) {
        prsCount += 1;
        if (ex && !prExerciseNames.includes(ex.name)) prExerciseNames.push(ex.name);
      }
      return { ...s, isPR: prTypes.length > 0, prTypes };
    });
    return { ...aex, sets: updatedSets };
  });

  totalVolumeKg = Math.round(totalVolumeKg);

  const microWins: string[] = [];
  if (prsCount > 0) {
    microWins.push(
      `${prsCount} record${prsCount > 1 ? 's' : ''} battu${prsCount > 1 ? 's' : ''} (${prExerciseNames.slice(0, 2).join(', ')})`
    );
  }
  if (active.excuseMode) {
    microWins.push('Mode Anti-Excuse validé (+40 XP Discipline)');
  }

  const recent = previousWorkouts.slice(-3);
  if (recent.length > 0 && totalVolumeKg > 0) {
    const avgVol = recent.reduce((acc, w) => acc + w.totalVolumeKg, 0) / recent.length;
    if (totalVolumeKg > avgVol) {
      const pct = Math.round(((totalVolumeKg - avgVol) / Math.max(1, avgVol)) * 100);
      microWins.push(`+${pct}% tonnage vs moyenne récente`);
    }
  }

  if (totalSets > 0) {
    microWins.push(`${totalSets} séries validées en ${durationMin} min`);
  }

  const funComp = formatTonnageFun(totalVolumeKg);
  if (totalVolumeKg > 0) {
    microWins.push(`Équivalent soulevé : ${funComp.label}`);
  }

  const xpEarned = 80 + totalSets * 12 + prsCount * 45 + (active.excuseMode ? 40 : 0);

  return {
    id: active.id,
    name: active.name,
    programId: active.programId,
    templateId: active.templateId,
    estimatedMin: active.estimatedMin,
    startedAt: active.startedAt,
    finishedAt,
    durationMin,
    excuseMode: active.excuseMode,
    totalVolumeKg,
    totalSets,
    prsCount,
    xpEarned,
    microWins: microWins.slice(0, 4),
    exercises: updatedExercises,
  };
}

export type RecoveryState = 'rebuilding' | 'recovering' | 'optimal' | 'neglected';

export interface MuscleStatus {
  muscle: MuscleGroup;
  status: RecoveryState;
  readinessPct: number;
  hoursSinceLast: number | null;
  weeklySets: number;
  lastExerciseName?: string;
}

export function computeMuscleHeatmap(workouts: CompletedWorkout[]): Record<MuscleGroup, MuscleStatus> {
  const now = Date.now();
  const muscles: MuscleGroup[] = [
    'chest', 'front_delts', 'side_delts', 'rear_delts',
    'biceps', 'triceps', 'forearms', 'abs',
    'lats', 'upper_back', 'lower_back',
    'quads', 'hamstrings', 'glutes', 'calves',
  ];

  const result = {} as Record<MuscleGroup, MuscleStatus>;

  for (const m of muscles) {
    let lastTs: number | null = null;
    let lastExName: string | undefined;
    let weeklySets = 0;
    let fatigueScore = 0;

    for (const w of workouts) {
      const ts = new Date(w.finishedAt).getTime();
      const hoursAgo = (now - ts) / 3600000;

      for (const aex of w.exercises) {
        const ex = EXERCISE_MAP[aex.exerciseId];
        if (!ex) continue;
        const doneCount = aex.sets.filter((s) => s.completed && !s.isWarmup).length;
        if (doneCount === 0) continue;

        const isPrimary = ex.primaryMuscle === m;
        const isSecondary = ex.secondaryMuscles.includes(m);
        if (!isPrimary && !isSecondary) continue;

        const weightFactor = isPrimary ? 1 : 0.45;
        if (hoursAgo <= 168) {
          weeklySets += doneCount * weightFactor;
        }
        if (isPrimary && (lastTs === null || ts > lastTs)) {
          lastTs = ts;
          lastExName = ex.name;
        } else if (lastTs === null || ts > lastTs) {
          lastTs = ts;
          lastExName = ex.name;
        }

        if (hoursAgo >= 0 && hoursAgo < 120) {
          const decay = Math.exp(-hoursAgo / 34);
          fatigueScore += doneCount * weightFactor * 14 * decay;
        }
      }
    }

    const hoursSinceLast = lastTs !== null ? Math.max(0, Math.round((now - lastTs) / 3600000)) : null;
    const readinessPct = Math.max(10, Math.min(100, Math.round(100 - fatigueScore)));

    let status: RecoveryState = 'neglected';
    if (hoursSinceLast === null || hoursSinceLast > 168) {
      status = 'neglected';
    } else if (readinessPct < 55 || hoursSinceLast < 28) {
      status = 'rebuilding';
    } else if (readinessPct < 82) {
      status = 'recovering';
    } else {
      status = 'optimal';
    }

    result[m] = {
      muscle: m,
      status,
      readinessPct,
      hoursSinceLast,
      weeklySets: Math.round(weeklySets * 10) / 10,
      lastExerciseName: lastExName,
    };
  }

  return result;
}

export interface MuscleBalanceReport {
  pushSets: number;
  pullSets: number;
  upperSets: number;
  lowerSets: number;
  alerts: string[];
}

export function computeBalanceReport(heatmap: Record<MuscleGroup, MuscleStatus>): MuscleBalanceReport {
  const pushSets = Math.round(
    heatmap.chest.weeklySets + heatmap.front_delts.weeklySets + heatmap.triceps.weeklySets
  );
  const pullSets = Math.round(
    heatmap.lats.weeklySets + heatmap.upper_back.weeklySets + heatmap.rear_delts.weeklySets + heatmap.biceps.weeklySets
  );
  const upperSets = pushSets + pullSets + Math.round(heatmap.side_delts.weeklySets);
  const lowerSets = Math.round(
    heatmap.quads.weeklySets + heatmap.hamstrings.weeklySets + heatmap.glutes.weeklySets + heatmap.calves.weeklySets
  );

  const alerts: string[] = [];
  if (pushSets > pullSets * 1.35 && pushSets >= 8) {
    alerts.push('Plus de poussée que de tirage cette semaine.');
  }
  if (upperSets > lowerSets * 2.2 && upperSets >= 14) {
    alerts.push('Bas du corps en retard cette semaine.');
  }
  if (alerts.length === 0) {
    alerts.push('Équilibre Poussée / Tirage / Jambes optimal.');
  }

  return { pushSets, pullSets, upperSets, lowerSets, alerts };
}

export interface StreakRankTier {
  index: number; // 0..11
  code: RankCode;
  letter: RankLetter;
  level: RankLevel; // 1 = base, 2 = +, 3 = PRIME (must clear PRIME to unlock next rank!)
  tierTag: string; // e.g. 'E', 'E+', 'PRIME'
  stageLabel: string; // e.g. 'Étincelle', 'Foudre', 'Alpha', 'Monarque Absolu'
  title: string; // Main rank aura title: Éveil, Chasseur, Prédateur, Monarque
  minDays: number;
  durationLabel: string; // Human-friendly milestone label (e.g. 'Départ', '4j', '1 mois', '1m 2sem')
  color: string;
  glowColor: string;
  bgClass: string;
  borderClass: string;
  perk: string;
}

export interface RankGroupMeta {
  letter: RankLetter;
  title: string;
  tagline: string;
  color: string;
  glowColor: string;
  perk: string;
  minDays: number;
  durationLabel: string;
  levels: StreakRankTier[];
}

export const STREAK_RANK_LADDER: StreakRankTier[] = [
  // RANG E — Éveil (Acier / Graphite): 0j -> 4j -> 10j
  {
    index: 0,
    code: 'E',
    letter: 'E',
    level: 1,
    tierTag: 'E',
    stageLabel: 'Étincelle',
    title: 'Éveil',
    minDays: 0,
    durationLabel: 'Départ',
    color: '#A1A1AA',
    glowColor: 'rgba(161,161,170,0.35)',
    bgClass: 'bg-zinc-900',
    borderClass: 'border-zinc-600/60',
    perk: 'Point de départ • Accès Club & Missions',
  },
  {
    index: 1,
    code: 'E+',
    letter: 'E',
    level: 2,
    tierTag: 'E+',
    stageLabel: 'En Feu',
    title: 'Éveil',
    minDays: 4,
    durationLabel: '4j',
    color: '#D4D4D8',
    glowColor: 'rgba(212,212,216,0.38)',
    bgClass: 'bg-zinc-800/70',
    borderClass: 'border-zinc-500/70',
    perk: 'Blason E+ Double Chevron',
  },
  {
    index: 2,
    code: 'E PRIME',
    letter: 'E',
    level: 3,
    tierTag: 'PRIME',
    stageLabel: 'Éveil Prime',
    title: 'Éveil',
    minDays: 10,
    durationLabel: '10j',
    color: '#F4F4F5',
    glowColor: 'rgba(244,244,245,0.45)',
    bgClass: 'bg-zinc-800',
    borderClass: 'border-zinc-300/70',
    perk: 'Portail vers Rang B • Chasseur',
  },

  // RANG B — Chasseur (Cobalt / Bleu Électrique): 18j -> 25j -> 28j
  {
    index: 3,
    code: 'B',
    letter: 'B',
    level: 1,
    tierTag: 'B',
    stageLabel: 'Traqueur',
    title: 'Chasseur',
    minDays: 18,
    durationLabel: '18j',
    color: '#38BDF8',
    glowColor: 'rgba(56,189,248,0.45)',
    bgClass: 'bg-sky-500/15',
    borderClass: 'border-sky-400/55',
    perk: 'Défilé 24h + 1 Bouclier de Série',
  },
  {
    index: 4,
    code: 'B+',
    letter: 'B',
    level: 2,
    tierTag: 'B+',
    stageLabel: 'Foudre',
    title: 'Chasseur',
    minDays: 25,
    durationLabel: '25j',
    color: '#38BDF8',
    glowColor: 'rgba(56,189,248,0.52)',
    bgClass: 'bg-sky-500/20',
    borderClass: 'border-sky-400/70',
    perk: 'Quêtes Duo & Aura XP x1.2',
  },
  {
    index: 5,
    code: 'B PRIME',
    letter: 'B',
    level: 3,
    tierTag: 'PRIME',
    stageLabel: 'Chasseur Prime',
    title: 'Chasseur',
    minDays: 28,
    durationLabel: '28j',
    color: '#7DD3FC',
    glowColor: 'rgba(125,211,252,0.58)',
    bgClass: 'bg-sky-500/25',
    borderClass: 'border-sky-300/80',
    perk: 'Dernière marche avant le palier 1 mois (A)',
  },

  // RANG A — Prédateur (Cramoisi / Rubis): 1 mois (30j) -> 1m 2sem (44j) -> 2 mois (60j)
  {
    index: 6,
    code: 'A',
    letter: 'A',
    level: 1,
    tierTag: 'A',
    stageLabel: 'Alpha',
    title: 'Prédateur',
    minDays: 30,
    durationLabel: '1 mois',
    color: '#FB7185',
    glowColor: 'rgba(251,113,133,0.5)',
    bgClass: 'bg-rose-500/15',
    borderClass: 'border-rose-500/60',
    perk: 'Aura Cramoisie + 1 Bouclier • Cap 1 mois',
  },
  {
    index: 7,
    code: 'A+',
    letter: 'A',
    level: 2,
    tierTag: 'A+',
    stageLabel: 'Apex',
    title: 'Prédateur',
    minDays: 44,
    durationLabel: '1m 2sem',
    color: '#F43F5E',
    glowColor: 'rgba(244,63,94,0.58)',
    bgClass: 'bg-rose-500/20',
    borderClass: 'border-rose-400/75',
    perk: 'Tournois Élite & Aura XP x1.5',
  },
  {
    index: 8,
    code: 'A PRIME',
    letter: 'A',
    level: 3,
    tierTag: 'PRIME',
    stageLabel: 'Prédateur Prime',
    title: 'Prédateur',
    minDays: 60,
    durationLabel: '2 mois',
    color: '#FDA4AF',
    glowColor: 'rgba(253,164,175,0.65)',
    bgClass: 'bg-rose-500/25',
    borderClass: 'border-rose-300/85',
    perk: 'Portail vers Rang S • Cap 2 mois',
  },

  // RANG S — Monarque (Or Solaire Royal): 2m 15j (75j) -> 3 mois (90j) -> 3m 20j (110j)
  {
    index: 9,
    code: 'S',
    letter: 'S',
    level: 1,
    tierTag: 'S',
    stageLabel: 'Souverain',
    title: 'Monarque',
    minDays: 75,
    durationLabel: '2m 15j',
    color: '#FBBF24',
    glowColor: 'rgba(251,191,36,0.58)',
    bgClass: 'bg-amber-500/20',
    borderClass: 'border-amber-400/75',
    perk: 'Couronne Or + Défilé Monarque 24h',
  },
  {
    index: 10,
    code: 'S+',
    letter: 'S',
    level: 2,
    tierTag: 'S+',
    stageLabel: 'Immortel',
    title: 'Monarque',
    minDays: 90,
    durationLabel: '3 mois',
    color: '#F59E0B',
    glowColor: 'rgba(245,158,11,0.68)',
    bgClass: 'bg-amber-500/25',
    borderClass: 'border-amber-400',
    perk: 'Drop Merch ZERO EXCUSE -15% & XP x2',
  },
  {
    index: 11,
    code: 'S PRIME',
    letter: 'S',
    level: 3,
    tierTag: 'PRIME',
    stageLabel: 'Monarque Absolu',
    title: 'Monarque',
    minDays: 110,
    durationLabel: '3m 20j',
    color: '#FDE68A',
    glowColor: 'rgba(253,230,138,0.8)',
    bgClass: 'bg-amber-400/25',
    borderClass: 'border-amber-300',
    perk: 'Aura Maximale • Hall of Fame Permanent',
  },
];

export const RANK_GROUPS: RankGroupMeta[] = (['E', 'B', 'A', 'S'] as RankLetter[]).map((letter) => {
  const levels = STREAK_RANK_LADDER.filter((r) => r.letter === letter);
  const first = levels[0];
  const tagline =
    letter === 'E'
      ? 'La flamme s’allume'
      : letter === 'B'
      ? 'Rythme verrouillé'
      : letter === 'A'
      ? 'Mentalité inarrêtable (1 mois+)'
      : 'Aura maximale ZERO EXCUSE';
  return {
    letter,
    title: first.title,
    tagline,
    color: first.color,
    glowColor: first.glowColor,
    perk: first.perk,
    minDays: first.minDays,
    durationLabel: first.durationLabel,
    levels,
  };
});

export function formatRankDays(days: number): string {
  const rounded = Math.max(0, Math.round(days * 10) / 10);
  if (Number.isInteger(rounded)) return `${rounded}j`;
  return `${rounded.toFixed(1).replace('.', ',')}j`;
}

const LEGACY_RANK_MAP: Record<string, RankCode> = {
  'E-I': 'E',
  'E-II': 'E+',
  'E-III': 'E PRIME',
  'B-I': 'B',
  'B-II': 'B+',
  'B-III': 'B PRIME',
  'A-I': 'A',
  'A-II': 'A+',
  'A-III': 'A PRIME',
  'S-I': 'S',
  'S-II': 'S+',
  'S-III': 'S PRIME',
};

export function normalizeRankCode(code?: string): RankCode {
  if (!code) return 'E';
  if (LEGACY_RANK_MAP[code]) return LEGACY_RANK_MAP[code];
  const match = STREAK_RANK_LADDER.find((r) => r.code === code);
  return match ? match.code : 'E';
}

export function getRankTierByCode(code: RankCode | string): StreakRankTier {
  const normalized = normalizeRankCode(code);
  return STREAK_RANK_LADDER.find((r) => r.code === normalized) ?? STREAK_RANK_LADDER[0];
}

export function getStreakRank(consecutiveDays: number): {
  current: StreakRankTier;
  next: StreakRankTier | null;
  daysToNext: number;
  progressPct: number;
  isPromotionGate: boolean; // true when at level III (next step changes main rank letter!)
} {
  const days = Math.max(0, Math.round(consecutiveDays * 10) / 10);
  let idx = 0;
  for (let i = 0; i < STREAK_RANK_LADDER.length; i++) {
    if (days >= STREAK_RANK_LADDER[i].minDays) idx = i;
  }
  const current = STREAK_RANK_LADDER[idx];
  const next = STREAK_RANK_LADDER[idx + 1] ?? null;
  const daysToNext = next ? Math.max(0, Math.round((next.minDays - days) * 10) / 10) : 0;
  const progressPct = next
    ? Math.min(
        100,
        Math.max(0, Math.round(((days - current.minDays) / Math.max(1, next.minDays - current.minDays)) * 100))
      )
    : 100;
  const isPromotionGate = current.level === 3 && next !== null;
  return { current, next, daysToNext, progressPct, isPromotionGate };
}

export function getEffectiveRankDays(
  profile: UserProfile,
  workouts: CompletedWorkout[],
  restDays: RestDayLog[]
): number {
  if (typeof profile.rankDays === 'number' && Number.isFinite(profile.rankDays)) {
    return Math.max(0, Math.round(profile.rankDays * 10) / 10);
  }
  return computeConsecutiveDays(workouts, restDays, profile.bonusStreakDays ?? 0).consecutiveDays;
}

export function isHigherRank(a: RankCode, b: RankCode): boolean {
  return getRankTierByCode(a).index > getRankTierByCode(b).index;
}

export function computeConsecutiveDays(
  workouts: CompletedWorkout[],
  restDays: RestDayLog[],
  bonusStreakDays = 0
): { consecutiveDays: number; activeToday: boolean } {
  const activeDates = new Set<string>();
  for (const w of workouts) {
    if (w.finishedAt) activeDates.add(w.finishedAt.slice(0, 10));
  }
  for (const r of restDays) {
    if (r.date) activeDates.add(r.date);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = toISODate(today);
  const activeToday = activeDates.has(todayStr);

  // If user hasn't trained yet today, count consecutive streak ending yesterday so morning doesn't reset to 0
  const cursor = new Date(today);
  if (!activeToday) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const iso = toISODate(cursor);
    if (activeDates.has(iso)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  return {
    consecutiveDays: streak + Math.max(0, Math.floor(bonusStreakDays)),
    activeToday,
  };
}

const DAILY_FLASH_POOL = [
  { id: 'flash-pushups', title: '30 Pompes strictes', targetLabel: 'En 1 à 3 séries propres', bonusXp: 65 },
  { id: 'flash-plank', title: '90s de Planche Gainage', targetLabel: 'Cumulé aujourd’hui', bonusXp: 60 },
  { id: 'flash-squats', title: '50 Squats Explosifs', targetLabel: 'Amplitude complète', bonusXp: 70 },
  { id: 'flash-pull', title: '25 Tractions / Rowing', targetLabel: 'Barre ou haltères', bonusXp: 75 },
  { id: 'flash-abs', title: '40 Crunchs + 20 Mountain Climbers', targetLabel: 'Finisher abdos express', bonusXp: 65 },
  { id: 'flash-steps', title: 'Séance avant 21h00', targetLabel: 'Discipline sans excuse', bonusXp: 80 },
  { id: 'flash-dips', title: '35 Dips ou Pompes Diamant', targetLabel: 'Focus triceps & pecs', bonusXp: 70 },
];

export function getDefaultDailyFlash(dateStr = todayISO()): DailyFlashChallenge {
  const dayNum = Number(dateStr.replace(/-/g, '')) || 1;
  const pick = DAILY_FLASH_POOL[dayNum % DAILY_FLASH_POOL.length];
  return {
    date: dateStr,
    id: `${pick.id}-${dateStr}`,
    title: pick.title,
    targetLabel: pick.targetLabel,
    bonusXp: pick.bonusXp,
    completed: false,
  };
}

export interface RankTier {
  id: string;
  name: string;
  short: string;
  code: RankCode;
  letter: RankLetter;
  level: RankLevel;
  minXp: number;
  color: string;
  bgClass: string;
  borderClass: string;
}

export const RANK_TIERS: RankTier[] = STREAK_RANK_LADDER.map((t, i) => ({
  id: t.code.toLowerCase(),
  name: `${t.code} ${t.title}`,
  short: t.code,
  code: t.code,
  letter: t.letter,
  level: t.level,
  minXp: i * 450,
  color: t.color,
  bgClass: t.bgClass,
  borderClass: t.borderClass,
}));

export function getRankFromXp(xp: number): { current: RankTier; next: RankTier | null; progressPct: number } {
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i].minXp) idx = i;
  }
  const current = RANK_TIERS[idx];
  const next = RANK_TIERS[idx + 1] ?? null;
  const progressPct = next
    ? Math.min(100, Math.max(0, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100)))
    : 100;
  return { current, next, progressPct };
}

export interface LiftRankCard {
  key: string;
  label: string;
  exerciseId: string;
  metricDisplay: string;
  ratioDisplay: string;
  tier: RankTier;
  nextTargetText: string;
  pct: number;
}

export function computeLiftRanks(workouts: CompletedWorkout[], bodyweightKg: number): LiftRankCard[] {
  const bw = Math.max(40, bodyweightKg);

  const evaluateRatio = (
    exerciseId: string,
    label: string,
    thresholds: number[],
    mode: '1rm_ratio' | 'reps_or_weighted'
  ): LiftRankCard => {
    const hist = getExerciseHistory(exerciseId, workouts, bw);
    const ex = EXERCISE_MAP[exerciseId];

    let scoreValue = 0;
    let metricDisplay = 'Non testé';
    let ratioDisplay = '—';

    if (hist.best1RM > 0) {
      if (mode === '1rm_ratio') {
        scoreValue = hist.best1RM / bw;
        metricDisplay = `${hist.best1RM} kg`;
        ratioDisplay = `${scoreValue.toFixed(2)}x PDC`;
      } else {
        scoreValue = hist.best1RM / bw;
        metricDisplay = `${hist.bestReps} reps${hist.bestWeightKg > 0 ? ` (+${hist.bestWeightKg}kg)` : ''}`;
        ratioDisplay = `${scoreValue.toFixed(2)}x PDC`;
      }
    }

    let tierIdx = 0;
    for (let i = 0; i < thresholds.length; i++) {
      if (scoreValue >= thresholds[i]) tierIdx = i + 1;
    }
    tierIdx = Math.min(tierIdx, RANK_TIERS.length - 1);
    const tier = RANK_TIERS[tierIdx];
    const prevT = tierIdx === 0 ? 0 : thresholds[tierIdx - 1];
    const nextT = thresholds[tierIdx] ?? thresholds[thresholds.length - 1];
    const pct =
      tierIdx >= thresholds.length
        ? 100
        : Math.max(0, Math.min(100, Math.round(((scoreValue - prevT) / Math.max(0.05, nextT - prevT)) * 100)));

    const nextKg = Math.round(nextT * bw);
    const nextTargetText = tierIdx >= thresholds.length ? 'Max' : `Cible ${nextKg} kg`;

    return {
      key: ex?.rankKey ?? exerciseId,
      label,
      exerciseId,
      metricDisplay,
      ratioDisplay,
      tier,
      nextTargetText,
      pct,
    };
  };

  return [
    evaluateRatio('bench_press', 'Développé couché', [0.45, 0.6, 0.72, 0.85, 0.98, 1.1, 1.25, 1.4, 1.55, 1.7, 1.85], '1rm_ratio'),
    evaluateRatio('back_squat', 'Squat barre', [0.65, 0.85, 1.0, 1.15, 1.3, 1.45, 1.65, 1.85, 2.05, 2.25, 2.45], '1rm_ratio'),
    evaluateRatio('rdl_barbell', 'Soulevé RDL', [0.7, 0.9, 1.08, 1.25, 1.4, 1.6, 1.8, 2.0, 2.2, 2.35, 2.55], '1rm_ratio'),
    evaluateRatio('pullups', 'Tractions', [0.85, 0.95, 1.05, 1.15, 1.25, 1.35, 1.45, 1.55, 1.68, 1.8, 1.95], 'reps_or_weighted'),
    evaluateRatio('dips_chest', 'Dips', [0.85, 0.95, 1.08, 1.2, 1.32, 1.45, 1.6, 1.75, 1.9, 2.05, 2.2], 'reps_or_weighted'),
    evaluateRatio('ohp_barbell', 'Militaire', [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.32], '1rm_ratio'),
  ];
}

export interface SmartStreakInfo {
  weeksStreak: number;
  thisWeekSessions: number;
  weeklyGoal: number;
  restDaysThisWeek: number;
  weekDays: { label: string; iso: string; status: 'workout' | 'rest' | 'today' | 'future' | 'missed' }[];
}

function getMondayOfWeek(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function computeSmartStreak(
  workouts: CompletedWorkout[],
  restDays: RestDayLog[],
  profile: UserProfile
): SmartStreakInfo {
  const workoutDates = new Set(workouts.map((w) => w.finishedAt.slice(0, 10)));
  const restDates = new Set(restDays.map((r) => r.date));
  const today = new Date();
  const todayStr = toISODate(today);
  const monday = getMondayOfWeek(today);

  const dayLabels = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  let thisWeekSessions = 0;
  let restDaysThisWeek = 0;

  const weekDays = dayLabels.map((label, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const iso = toISODate(d);

    if (workoutDates.has(iso)) {
      thisWeekSessions += 1;
      return { label, iso, status: 'workout' as const };
    }
    if (restDates.has(iso)) {
      restDaysThisWeek += 1;
      return { label, iso, status: 'rest' as const };
    }
    if (iso === todayStr) return { label, iso, status: 'today' as const };
    if (iso > todayStr) return { label, iso, status: 'future' as const };
    return { label, iso, status: 'missed' as const };
  });

  let weeksStreak = thisWeekSessions >= profile.weeklyGoal ? 1 : 0;
  for (let wOffset = 1; wOffset <= 26; wOffset++) {
    const start = new Date(monday);
    start.setDate(monday.getDate() - wOffset * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const startIso = toISODate(start);
    const endIso = toISODate(end);

    const count = workouts.filter((w) => {
      const ds = w.finishedAt.slice(0, 10);
      return ds >= startIso && ds <= endIso;
    }).length;

    if (count >= Math.max(2, profile.weeklyGoal - 1)) {
      weeksStreak += 1;
    } else {
      break;
    }
  }

  return {
    weeksStreak,
    thisWeekSessions,
    weeklyGoal: profile.weeklyGoal,
    restDaysThisWeek,
    weekDays,
  };
}

export interface Milestone {
  id: string;
  title: string;
  category: 'Fonte' | 'Street' | 'Constance';
  targetLabel: string;
  progressPct: number;
  achieved: boolean;
  iconKey: VectorIconKey;
}

export function computeMilestones(workouts: CompletedWorkout[], bodyweightKg: number): Milestone[] {
  const totalVol = workouts.reduce((a, w) => a + w.totalVolumeKg, 0);
  const pullHist = getExerciseHistory('pullups', workouts, bodyweightKg);
  const benchHist = getExerciseHistory('bench_press', workouts, bodyweightKg);
  const squatHist = getExerciseHistory('back_squat', workouts, bodyweightKg);
  const excuseWins = workouts.filter((w) => !!w.excuseMode).length;

  return [
    {
      id: 'ms-pull10',
      title: '10 Tractions Strictes',
      category: 'Street',
      targetLabel: `${Math.min(10, pullHist.bestReps)}/10`,
      progressPct: Math.min(100, Math.round((pullHist.bestReps / 10) * 100)),
      achieved: pullHist.bestReps >= 10,
      iconKey: 'milestone_pull',
    },
    {
      id: 'ms-bench-bw',
      title: 'Bench = 1x PDC',
      category: 'Fonte',
      targetLabel: `${Math.round(benchHist.best1RM)}/${bodyweightKg} kg`,
      progressPct: Math.min(100, Math.round((benchHist.best1RM / Math.max(1, bodyweightKg)) * 100)),
      achieved: benchHist.best1RM >= bodyweightKg,
      iconKey: 'milestone_bench',
    },
    {
      id: 'ms-squat-15',
      title: 'Squat = 1,5x PDC',
      category: 'Fonte',
      targetLabel: `${Math.round(squatHist.best1RM)}/${Math.round(bodyweightKg * 1.5)} kg`,
      progressPct: Math.min(100, Math.round((squatHist.best1RM / Math.max(1, bodyweightKg * 1.5)) * 100)),
      achieved: squatHist.best1RM >= bodyweightKg * 1.5,
      iconKey: 'milestone_squat',
    },
    {
      id: 'ms-50t',
      title: '50 Tonnes Cumulées',
      category: 'Constance',
      targetLabel: `${(totalVol / 1000).toFixed(1)}/50 t`,
      progressPct: Math.min(100, Math.round((totalVol / 50000) * 100)),
      achieved: totalVol >= 50000,
      iconKey: 'milestone_tonnage',
    },
    {
      id: 'ms-antiexcuse',
      title: '3 Modes Anti-Excuse',
      category: 'Constance',
      targetLabel: `${Math.min(3, excuseWins)}/3`,
      progressPct: Math.min(100, Math.round((excuseWins / 3) * 100)),
      achieved: excuseWins >= 3,
      iconKey: 'milestone_shield',
    },
    {
      id: 'ms-sessions20',
      title: '20 Séances',
      category: 'Constance',
      targetLabel: `${Math.min(20, workouts.length)}/20`,
      progressPct: Math.min(100, Math.round((workouts.length / 20) * 100)),
      achieved: workouts.length >= 20,
      iconKey: 'milestone_streak',
    },
  ];
}
