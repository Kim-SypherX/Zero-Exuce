import { EXERCISE_MAP } from '../data/exercises';
import {
  ActiveWorkout,
  AscensionTrialResult,
  AscensionTrialSpec,
  CompletedWorkout,
  RankCode,
  RankDisciplineState,
  RankRulesConfig,
  RedemptionQuest,
  RestDayLog,
  UserProfile,
  WorkoutIntegrityReport,
  WorkoutStepTelemetry,
} from '../types';
import {
  STREAK_RANK_LADDER,
  getEffectiveRankDays,
  todayISO,
  uid,
} from './trainingEngine';
import {
  computeAscensionGateStatus,
  evaluateAscensionTrialAttempt,
  getAscensionTrialForTarget,
} from './ascensionQuests';

export const SPEED_BONUS_SESSIONS_PER_WEEK = 4;
export const SPEED_BONUS_DAYS_REDUCTION = 1.5;
export const MISSED_SESSIONS_DEMOTION_THRESHOLD = 3;

export const DEFAULT_RANK_RULES_CONFIG: RankRulesConfig = {
  missedSessionsDemotionThreshold: 3,
  redemptionLowSessions: 2,
  redemptionLowDays: 2,
  redemptionHighSessions: 3,
  redemptionHighDays: 3,
  redemptionMinIntegrity: 75,
  redemptionRequireZeroSkips: true,
  redemptionTitleTemplate: 'Quête de Rattrapage : Rang {rank}',
  redemptionDescTemplate:
    'Valide {sessions} séances propres (intégrité ≥ {integrity}%) en {days} jours pour récupérer immédiatement ton Rang {rank}.',
  speedBonusSessionsPerWeek: 4,
  speedBonusDaysReduction: 1.5,
  speedMinRatioPct: 50,
  speedMaxRatioPct: 85,
};

export function mergeRankRulesConfig(partial?: Partial<RankRulesConfig> | null): RankRulesConfig {
  const base = { ...DEFAULT_RANK_RULES_CONFIG };
  if (!partial) return base;
  const clamp = (val: unknown, min: number, max: number, fallback: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  return {
    missedSessionsDemotionThreshold: Math.round(
      clamp(partial.missedSessionsDemotionThreshold, 2, 6, base.missedSessionsDemotionThreshold)
    ),
    redemptionLowSessions: Math.round(
      clamp(partial.redemptionLowSessions, 1, 6, base.redemptionLowSessions)
    ),
    redemptionLowDays: Math.round(
      clamp(partial.redemptionLowDays, 1, 7, base.redemptionLowDays)
    ),
    redemptionHighSessions: Math.round(
      clamp(partial.redemptionHighSessions, 1, 6, base.redemptionHighSessions)
    ),
    redemptionHighDays: Math.round(
      clamp(partial.redemptionHighDays, 1, 7, base.redemptionHighDays)
    ),
    redemptionMinIntegrity: Math.round(
      clamp(partial.redemptionMinIntegrity, 50, 98, base.redemptionMinIntegrity)
    ),
    redemptionRequireZeroSkips:
      typeof partial.redemptionRequireZeroSkips === 'boolean'
        ? partial.redemptionRequireZeroSkips
        : base.redemptionRequireZeroSkips,
    redemptionTitleTemplate:
      typeof partial.redemptionTitleTemplate === 'string' && partial.redemptionTitleTemplate.trim()
        ? partial.redemptionTitleTemplate.trim()
        : base.redemptionTitleTemplate,
    redemptionDescTemplate:
      typeof partial.redemptionDescTemplate === 'string' && partial.redemptionDescTemplate.trim()
        ? partial.redemptionDescTemplate.trim()
        : base.redemptionDescTemplate,
    speedBonusSessionsPerWeek: Math.round(
      clamp(partial.speedBonusSessionsPerWeek, 2, 7, base.speedBonusSessionsPerWeek)
    ),
    speedBonusDaysReduction:
      Math.round(clamp(partial.speedBonusDaysReduction, 0.5, 5.0, base.speedBonusDaysReduction) * 2) / 2,
    speedMinRatioPct: Math.round(
      clamp(partial.speedMinRatioPct, 35, 70, base.speedMinRatioPct)
    ),
    speedMaxRatioPct: Math.round(
      clamp(partial.speedMaxRatioPct, 70, 95, base.speedMaxRatioPct)
    ),
  };
}

function toISODateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseISODateLocal(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

/**
 * Monday-based ISO week key, e.g. "2026-W50"
 */
export function getISOWeekKey(dateStr = todayISO()): string {
  const d = parseISODateLocal(dateStr);
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Returns YYYY-MM-DD dates from Monday of the week containing `todayStr`
 * up to yesterday (strictly before `todayStr`).
 */
export function getElapsedWeekDatesBeforeToday(todayStr = todayISO()): string[] {
  const today = parseISODateLocal(todayStr);
  const dow = today.getDay(); // 0=Sun..6=Sat
  const daysSinceMonday = dow === 0 ? 6 : dow - 1;
  const monday = new Date(today);
  monday.setDate(today.getDate() - daysSinceMonday);

  const dates: string[] = [];
  for (let i = 0; i < daysSinceMonday; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    dates.push(toISODateLocal(cur));
  }
  return dates;
}

export function createInitialRankDiscipline(dateStr = todayISO()): RankDisciplineState {
  return {
    currentWeekKey: getISOWeekKey(dateStr),
    missedConsecutiveThisWeek: 0,
    missedDatesThisWeek: [],
    lastEvaluatedDate: dateStr,
    demotedThisWeek: false,
    speedBonusDaysTotal: 0,
    fastVerifiedDatesThisWeek: [],
    speedBonusClaimedThisWeek: false,
    activeRedemptionQuest: null,
    clearedTrialTargets: [],
    unlockedRankCodes: ['E'],
    cleanSessionsSinceLastRank: 0,
    fastSessionsSinceLastRank: 0,
    trialAttemptsByTarget: {},
    lastDemotionBanner: null,
  };
}

// ============================================================================
// ANTI-TRICHE ENGINE — BIOMECHANICAL TEMPO & TELEMETRY VERIFICATION
// ============================================================================

/**
 * Computes the realistic biomechanical minimum duration (in seconds) required
 * to perform a single set without cheating.
 */
export function getMinHumanDurationSec(
  exerciseId: string,
  targetRepsOrSec: number,
  isTimed: boolean
): number {
  const target = Math.max(1, Math.round(targetRepsOrSec));
  if (isTimed) {
    // Must complete at least 85% of a timed hold/cardio block
    return Math.max(5, Math.round(target * 0.85));
  }

  const ex = EXERCISE_MAP[exerciseId];
  const id = (exerciseId || '').toLowerCase();

  // Fast bodyweight cardio/abs (crunch, mountain climbers, jumping jacks, flutter)
  const isFastMove =
    id.includes('crunch') ||
    id.includes('climber') ||
    id.includes('jack') ||
    id.includes('twist') ||
    id.includes('heel') ||
    id.includes('calf');

  // Heavy barbell/weighted compounds take longer per rep (~1.9s)
  const isHeavyCompound =
    ex?.loadType === 'weighted' &&
    (id.includes('squat') ||
      id.includes('deadlift') ||
      id.includes('bench') ||
      id.includes('rdl') ||
      id.includes('ohp') ||
      id.includes('hip_thrust'));

  const secPerRep = isHeavyCompound ? 1.9 : isFastMove ? 1.05 : 1.4;
  return Math.max(6, Math.round(target * secPerRep));
}

/**
 * Evaluates a finished workout using 5 independent anti-cheat signals:
 *  1. Biomechanical tempo floor per set (rushed / early tap blocks)
 *  2. Zero skipped exercises/sets requirement
 *  3. Monotonic clock vs wall clock drift detection (anti system-clock tamper)
 *  4. Screen/tab backgrounding ratio during active work
 *  5. Credible execution speed window (50% to 85% of planned duration -> e.g. 10m for 15m)
 */
export function evaluateWorkoutIntegrity(
  active: ActiveWorkout,
  rulesConfig?: Partial<RankRulesConfig>
): WorkoutIntegrityReport {
  const rules = mergeRankRulesConfig(rulesConfig);
  const minRatio = rules.speedMinRatioPct / 100;
  const maxRatio = rules.speedMaxRatioPct / 100;
  const totalSteps = active.exercises.reduce((acc, aex) => acc + aex.sets.length, 0);
  const completedSteps = active.exercises.reduce(
    (acc, aex) => acc + aex.sets.filter((s) => s.completed).length,
    0
  );
  const plannedMin = Math.max(5, active.estimatedMin ?? Math.max(8, Math.round(totalSteps * 1.4)));
  const plannedSec = plannedMin * 60;

  const wallSec = Math.max(
    1,
    Math.round((Date.now() - new Date(active.startedAt).getTime()) / 1000)
  );
  const tel = active.telemetry;
  const monotonicSec = tel ? Math.max(1, Math.round(tel.monotonicSec)) : wallSec;
  const clockDriftSec = tel ? Math.round(Math.abs(tel.clockDriftSec)) : 0;
  const totalBackgroundSec = tel ? Math.round(tel.totalBackgroundSec) : 0;
  const earlyTapBlocks = tel ? tel.earlyTapBlocks : 0;
  const stepTelemetry: WorkoutStepTelemetry[] = tel?.steps ?? [];

  const skippedSteps =
    stepTelemetry.length > 0
      ? stepTelemetry.filter((s) => s.skipped).length
      : Math.max(0, totalSteps - completedSteps);
  const rushedSteps = stepTelemetry.filter((s) => !s.skipped && s.rushed).length;

  const actualSec = monotonicSec;
  const actualMin = Math.round((actualSec / 60) * 10) / 10;
  const ratioToPlanned = actualSec / Math.max(60, plannedSec);
  const bgRatio = totalBackgroundSec / Math.max(30, actualSec);

  let score = 100;
  const reasons: string[] = [];

  // Check 1: Clock tampering
  if (clockDriftSec > 25) {
    score -= 60;
    reasons.push(`Décalage d’horloge détecté (${clockDriftSec}s)`);
  }

  // Check 2: Incomplete / skipped sets
  if (skippedSteps > 0 || completedSteps < totalSteps) {
    const missCount = Math.max(skippedSteps, totalSteps - completedSteps);
    score -= Math.min(45, missCount * 14);
    reasons.push(`${missCount} série${missCount > 1 ? 's' : ''} sautée${missCount > 1 ? 's' : ''}`);
  }

  // Check 3: Biomechanical tempo violations
  if (rushedSteps > 0) {
    score -= Math.min(40, rushedSteps * 12);
    reasons.push(
      `${rushedSteps} série${rushedSteps > 1 ? 's' : ''} validée${rushedSteps > 1 ? 's' : ''} plus vite que le tempo humain`
    );
  }
  if (earlyTapBlocks >= 2) {
    score -= Math.min(25, earlyTapBlocks * 6);
    reasons.push(`${earlyTapBlocks} validations prématurées bloquées`);
  }

  // Check 4: Excessive backgrounding during active work
  if (bgRatio > 0.3 && totalBackgroundSec >= 45) {
    score -= 35;
    reasons.push('Application mise en arrière-plan trop longtemps pendant les séries');
  }

  // Check 5: Physically impossible total speed (< minRatio of planned duration)
  const impossiblyFast = plannedMin >= 7 && ratioToPlanned < minRatio;
  if (impossiblyFast) {
    score -= 45;
    reasons.push(
      `Temps total trop court (${actualMin} min vs ${plannedMin} min prévues — plancher crédible ${rules.speedMinRatioPct}%)`
    );
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  // Determine status & eligibility for the weekly speed mastery bonus
  const inFastWindow = plannedMin >= 7 && ratioToPlanned >= minRatio && ratioToPlanned <= maxRatio;
  let status: WorkoutIntegrityReport['status'] = 'verified';
  let verdictLabel = 'Séance vérifiée • Exécution propre';

  if (clockDriftSec > 25) {
    status = 'clock_tamper';
    verdictLabel = 'Anomalie chrono détectée — bonus vitesse bloqué';
  } else if (impossiblyFast) {
    status = 'too_fast_suspect';
    verdictLabel = 'Rythme jugé irréaliste — bonus vitesse refusé';
  } else if (skippedSteps > 0 || completedSteps < totalSteps) {
    status = 'incomplete';
    verdictLabel = 'Séance partielle — complète toutes les séries pour le bonus vitesse';
  } else if (inFastWindow && score >= 85 && totalSteps >= 3 && rushedSteps === 0) {
    status = 'verified_fast';
    verdictLabel = `Rythme Éclair Vérifié (${actualMin} min / ${plannedMin} min)`;
  } else if (score < 70) {
    status = 'too_fast_suspect';
    verdictLabel = 'Tempo irrégulier détecté — bonus vitesse non accordé';
  }

  const eligibleForSpeedBonus = status === 'verified_fast';
  if (reasons.length === 0) {
    reasons.push(
      eligibleForSpeedBonus
        ? `100% des séries complétées, tempo biomécanique respecté et zone éclair (${rules.speedMinRatioPct}%–${rules.speedMaxRatioPct}%) validée.`
        : '100% des séries complétées avec un rythme authentique.'
    );
  }

  return {
    plannedMin,
    actualSec,
    actualMin,
    monotonicSec,
    clockDriftSec,
    totalBackgroundSec,
    completedSteps,
    totalSteps,
    skippedSteps,
    rushedSteps,
    earlyTapBlocks,
    score,
    status,
    verdictLabel,
    reasons,
    eligibleForSpeedBonus,
  };
}

// ============================================================================
// WEEKLY MISSED SESSIONS, DEMOTION & REDEMPTION QUESTS
// ============================================================================

export function renderRedemptionTemplate(
  template: string,
  vars: { rank: RankCode; sessions: number; days: number; integrity: number }
): string {
  return template
    .replace(/\{rank\}/g, vars.rank)
    .replace(/\{sessions\}/g, String(vars.sessions))
    .replace(/\{days\}/g, String(vars.days))
    .replace(/\{integrity\}/g, String(vars.integrity));
}

export function buildRedemptionQuest(
  lostRankCode: RankCode,
  droppedToCode: RankCode,
  now = new Date(),
  rulesConfig?: Partial<RankRulesConfig>
): RedemptionQuest {
  const rules = mergeRankRulesConfig(rulesConfig);
  const lostTier = STREAK_RANK_LADDER.find((t) => t.code === lostRankCode) ?? STREAK_RANK_LADDER[1];
  const isHighRank = lostTier.letter === 'A' || lostTier.letter === 'S';
  const durationDays = isHighRank ? rules.redemptionHighDays : rules.redemptionLowDays;
  const targetSessions = isHighRank ? rules.redemptionHighSessions : rules.redemptionLowSessions;

  const expiresAt = new Date(now.getTime() + durationDays * 24 * 3600000).toISOString();
  const vars = {
    rank: lostTier.code,
    sessions: targetSessions,
    days: durationDays,
    integrity: rules.redemptionMinIntegrity,
  };

  return {
    id: uid('redemp'),
    lostRankCode: lostTier.code,
    lostRankMinDays: lostTier.minDays,
    droppedToCode,
    title: renderRedemptionTemplate(rules.redemptionTitleTemplate, vars),
    description: renderRedemptionTemplate(rules.redemptionDescTemplate, vars),
    targetSessions,
    completedSessions: 0,
    completedDates: [],
    durationDays,
    createdAt: now.toISOString(),
    expiresAt,
    completed: false,
    failed: false,
  };
}

export interface DisciplineEvaluationResult {
  rankDiscipline: RankDisciplineState;
  nextRankDays: number;
  demoted: boolean;
  demotedFrom?: RankCode;
  demotedTo?: RankCode;
}

/**
 * Evaluates missed consecutive sessions within the current ISO week.
 * Rule: 3 consecutive missed days in the same week -> drop 1 rank tier
 * and automatically issue a 2-to-3-day Redemption Quest to win it back!
 */
export function evaluateWeeklyDiscipline(params: {
  profile: UserProfile;
  workouts: CompletedWorkout[];
  restDays: RestDayLog[];
  discipline: RankDisciplineState;
  rulesConfig?: Partial<RankRulesConfig>;
  customTrials?: AscensionTrialSpec[];
  todayStr?: string;
}): DisciplineEvaluationResult {
  const rules = mergeRankRulesConfig(params.rulesConfig);
  const todayStr = params.todayStr ?? todayISO();
  const weekKey = getISOWeekKey(todayStr);
  const joinedDate = (params.profile.joinedAt || todayStr).slice(0, 10);
  const currentRankDays = getEffectiveRankDays(params.profile, params.workouts, params.restDays);

  // Reset weekly counters cleanly on Monday rollover
  const isNewWeek = params.discipline.currentWeekKey !== weekKey;
  let nextDiscipline: RankDisciplineState = isNewWeek
    ? {
        ...params.discipline,
        currentWeekKey: weekKey,
        missedConsecutiveThisWeek: 0,
        missedDatesThisWeek: [],
        demotedThisWeek: false,
        fastVerifiedDatesThisWeek: [],
        speedBonusClaimedThisWeek: false,
        lastEvaluatedDate: todayStr,
      }
    : { ...params.discipline, lastEvaluatedDate: todayStr };

  // Check if an active Redemption Quest has expired
  if (
    nextDiscipline.activeRedemptionQuest &&
    !nextDiscipline.activeRedemptionQuest.completed &&
    !nextDiscipline.activeRedemptionQuest.failed
  ) {
    const expTime = new Date(nextDiscipline.activeRedemptionQuest.expiresAt).getTime();
    const todayEnd = parseISODateLocal(todayStr).getTime();
    if (todayEnd > expTime) {
      nextDiscipline = {
        ...nextDiscipline,
        activeRedemptionQuest: {
          ...nextDiscipline.activeRedemptionQuest,
          failed: true,
        },
      };
    }
  }

  // Build set of active dates (valid workouts + rest days)
  const activeDates = new Set<string>();
  for (const w of params.workouts) {
    if (w.finishedAt && (!w.integrity || w.integrity.score >= 40)) {
      activeDates.add(w.finishedAt.slice(0, 10));
    }
  }
  for (const r of params.restDays) {
    if (r.date) activeDates.add(r.date.slice(0, 10));
  }

  // Evaluate elapsed days in current week strictly AFTER join date and before today
  const elapsedWeekDates = getElapsedWeekDatesBeforeToday(todayStr).filter((d) => d > joinedDate);

  // Compute consecutive missed sessions inside this week (trailing streak if not trained today,
  // and max consecutive missed run in this week so missing Mon-Tue-Wed triggers even on Thu morning)
  let currentRun: string[] = [];
  let maxMissedRun: string[] = [];
  for (const d of elapsedWeekDates) {
    if (!activeDates.has(d)) {
      currentRun.push(d);
      if (currentRun.length > maxMissedRun.length) {
        maxMissedRun = [...currentRun];
      }
    } else {
      currentRun = [];
    }
  }

  // If the athlete trained today, clear the live warning count unless they already demoted this week
  const trainedToday = activeDates.has(todayStr);
  const liveConsecutiveMissed = trainedToday ? 0 : currentRun.length;
  nextDiscipline.missedConsecutiveThisWeek = liveConsecutiveMissed;
  nextDiscipline.missedDatesThisWeek = trainedToday ? [] : currentRun;

  // Trigger demotion if consecutive missed days reach Coach threshold & not yet demoted this week
  const currentTier = computeAscensionGateStatus(
    currentRankDays,
    nextDiscipline,
    params.customTrials
  ).effectiveTier;
  if (
    maxMissedRun.length >= rules.missedSessionsDemotionThreshold &&
    !nextDiscipline.demotedThisWeek &&
    currentTier.index > 0
  ) {
    const prevTier = STREAK_RANK_LADDER[currentTier.index - 1];
    const quest = buildRedemptionQuest(
      currentTier.code,
      prevTier.code,
      parseISODateLocal(todayStr),
      rules
    );
    nextDiscipline = {
      ...nextDiscipline,
      demotedThisWeek: true,
      unlockedRankCodes: (nextDiscipline.unlockedRankCodes ?? ['E']).filter(
        (c) => c !== currentTier.code
      ),
      activeRedemptionQuest: quest,
      lastDemotionBanner: {
        fromCode: currentTier.code,
        toCode: prevTier.code,
        missedCount: maxMissedRun.length,
        at: new Date().toISOString(),
      },
    };
    return {
      rankDiscipline: nextDiscipline,
      nextRankDays: prevTier.minDays,
      demoted: true,
      demotedFrom: currentTier.code,
      demotedTo: prevTier.code,
    };
  }

  return {
    rankDiscipline: nextDiscipline,
    nextRankDays: currentRankDays,
    demoted: false,
  };
}

// ============================================================================
// WORKOUT COMPLETION PROCESSOR (RANK DAYS + SPEED BONUS + REDEMPTION QUEST)
// ============================================================================

export interface WorkoutRankOutcome {
  nextRankDays: number;
  nextDiscipline: RankDisciplineState;
  prevRankCode: RankCode;
  nextRankCode: RankCode;
  rankedUp: boolean;
  crossedMajorRank: boolean;
  earnedDailyRankPoint: boolean;
  earnedSpeedBonus: boolean; // true when hitting 4/4 fast verified sessions this week (-1,5j!)
  fastSessionsCountThisWeek: number;
  redemptionProgressed: boolean;
  redemptionCompleted: boolean;
  restoredRankCode?: RankCode;
  ascensionResult?: AscensionTrialResult;
  ascensionRewardXp: number;
  awaitingTrialAtGate: boolean;
  rejectedForCheat: boolean;
}

export function applyWorkoutRankProgression(params: {
  profile: UserProfile;
  previousWorkouts: CompletedWorkout[];
  restDays: RestDayLog[];
  discipline: RankDisciplineState;
  completedWorkout: CompletedWorkout;
  ascensionTrialTarget?: RankCode;
  customTrials?: AscensionTrialSpec[];
  rulesConfig?: Partial<RankRulesConfig>;
  todayStr?: string;
}): WorkoutRankOutcome {
  const rules = mergeRankRulesConfig(params.rulesConfig);
  const todayStr = params.todayStr ?? params.completedWorkout.finishedAt.slice(0, 10);
  const weekKey = getISOWeekKey(todayStr);
  const prevRankDays = getEffectiveRankDays(
    params.profile,
    params.previousWorkouts,
    params.restDays
  );
  const baseDisc: RankDisciplineState = {
    ...createInitialRankDiscipline(todayStr),
    ...params.discipline,
    clearedTrialTargets: [...(params.discipline.clearedTrialTargets ?? [])],
    unlockedRankCodes: [...(params.discipline.unlockedRankCodes ?? ['E'])],
    trialAttemptsByTarget: { ...(params.discipline.trialAttemptsByTarget ?? {}) },
  };
  const prevGate = computeAscensionGateStatus(prevRankDays, baseDisc, params.customTrials);
  const prevTier = prevGate.effectiveTier;

  let nextDiscipline: RankDisciplineState =
    baseDisc.currentWeekKey !== weekKey
      ? {
          ...baseDisc,
          currentWeekKey: weekKey,
          missedConsecutiveThisWeek: 0,
          missedDatesThisWeek: [],
          demotedThisWeek: false,
          fastVerifiedDatesThisWeek: [],
          speedBonusClaimedThisWeek: false,
          lastEvaluatedDate: todayStr,
        }
      : {
          ...baseDisc,
          missedConsecutiveThisWeek: 0,
          missedDatesThisWeek: [],
          lastEvaluatedDate: todayStr,
        };

  const integrity = params.completedWorkout.integrity;
  const rejectedForCheat = Boolean(
    integrity && (integrity.status === 'clock_tamper' || integrity.score < 40)
  );

  // 1. Daily consistency point (+1j max once per calendar day, only if not rejected for blatant cheat)
  const alreadyTrainedToday =
    params.previousWorkouts.some(
      (w) => w.finishedAt.slice(0, 10) === todayStr && (!w.integrity || w.integrity.score >= 40)
    ) || params.restDays.some((r) => r.date.slice(0, 10) === todayStr);

  let nextRankDays = prevRankDays;
  let earnedDailyRankPoint = false;
  if (!rejectedForCheat && !alreadyTrainedToday) {
    nextRankDays = Math.round((nextRankDays + 1) * 10) / 10;
    earnedDailyRankPoint = true;
  }

  // Track clean & fast verified sessions since last rank promotion (for higher-rank Ascension Quests)
  const isCleanSession =
    !rejectedForCheat && (!integrity || (integrity.score >= 75 && integrity.skippedSteps === 0));
  if (isCleanSession && !params.ascensionTrialTarget) {
    nextDiscipline = {
      ...nextDiscipline,
      cleanSessionsSinceLastRank: nextDiscipline.cleanSessionsSinceLastRank + 1,
    };
  }
  if (integrity?.eligibleForSpeedBonus) {
    nextDiscipline = {
      ...nextDiscipline,
      fastSessionsSinceLastRank: nextDiscipline.fastSessionsSinceLastRank + 1,
    };
  }

  // 2. Weekly Speed Mastery Bonus (4 fast verified sessions in same week -> -1,5j = +1.5 rank days!)
  let earnedSpeedBonus = false;
  if (
    integrity?.eligibleForSpeedBonus &&
    !nextDiscipline.fastVerifiedDatesThisWeek.includes(todayStr)
  ) {
    const nextFastDates = [...nextDiscipline.fastVerifiedDatesThisWeek, todayStr];
    nextDiscipline = {
      ...nextDiscipline,
      fastVerifiedDatesThisWeek: nextFastDates,
    };

    if (
      nextFastDates.length >= rules.speedBonusSessionsPerWeek &&
      !nextDiscipline.speedBonusClaimedThisWeek
    ) {
      nextRankDays = Math.round((nextRankDays + rules.speedBonusDaysReduction) * 10) / 10;
      earnedSpeedBonus = true;
      nextDiscipline = {
        ...nextDiscipline,
        speedBonusClaimedThisWeek: true,
        speedBonusDaysTotal:
          Math.round((nextDiscipline.speedBonusDaysTotal + rules.speedBonusDaysReduction) * 10) / 10,
      };
    }
  }

  // 3. Ascension Boss Trial Evaluation ("Épreuve d'Ascension")
  let ascensionResult: AscensionTrialResult | undefined;
  let ascensionRewardXp = 0;
  if (params.ascensionTrialTarget && integrity) {
    const trial = getAscensionTrialForTarget(params.ascensionTrialTarget, params.customTrials);
    if (trial) {
      ascensionResult = evaluateAscensionTrialAttempt(trial, integrity);
      const prevAttempts = nextDiscipline.trialAttemptsByTarget[trial.toCode] ?? 0;
      nextDiscipline = {
        ...nextDiscipline,
        trialAttemptsByTarget: {
          ...nextDiscipline.trialAttemptsByTarget,
          [trial.toCode]: prevAttempts + 1,
        },
      };
      if (ascensionResult.passed && !nextDiscipline.clearedTrialTargets.includes(trial.toCode)) {
        nextDiscipline = {
          ...nextDiscipline,
          clearedTrialTargets: [...nextDiscipline.clearedTrialTargets, trial.toCode],
        };
        ascensionRewardXp = trial.rewardXp;
      }
    }
  }

  // 4. Redemption Quest Progression (recover lost rank in Coach-configured days/sessions)
  let redemptionProgressed = false;
  let redemptionCompleted = false;
  let restoredRankCode: RankCode | undefined;

  const quest = nextDiscipline.activeRedemptionQuest;
  const cleanForRedemption =
    !rejectedForCheat &&
    (!integrity ||
      (integrity.score >= rules.redemptionMinIntegrity &&
        (!rules.redemptionRequireZeroSkips || integrity.skippedSteps === 0)));

  if (quest && !quest.completed && !quest.failed && cleanForRedemption) {
    const workoutTs = new Date(params.completedWorkout.finishedAt).getTime() || Date.now();
    const notExpired = workoutTs <= new Date(quest.expiresAt).getTime();
    if (notExpired) {
      const nextCount = Math.min(quest.targetSessions, quest.completedSessions + 1);
      const nextDates = quest.completedDates.includes(todayStr)
        ? quest.completedDates
        : [...quest.completedDates, todayStr];
      const justCompleted = nextCount >= quest.targetSessions;
      redemptionProgressed = true;

      if (justCompleted) {
        redemptionCompleted = true;
        restoredRankCode = quest.lostRankCode;
        nextRankDays = Math.max(nextRankDays, quest.lostRankMinDays);
        if (!nextDiscipline.unlockedRankCodes.includes(quest.lostRankCode)) {
          nextDiscipline = {
            ...nextDiscipline,
            unlockedRankCodes: [...nextDiscipline.unlockedRankCodes, quest.lostRankCode],
          };
        }
      }

      nextDiscipline = {
        ...nextDiscipline,
        activeRedemptionQuest: {
          ...quest,
          completedSessions: nextCount,
          completedDates: nextDates,
          completed: justCompleted,
        },
        ...(justCompleted ? { lastDemotionBanner: null } : {}),
      };
    }
  }

  // 5. Official Rank Promotion Check (requires BOTH days threshold AND all Ascension Quest objectives!)
  let gateAfter = computeAscensionGateStatus(nextRankDays, nextDiscipline, params.customTrials);
  while (gateAfter.nextTier && gateAfter.daysReady && gateAfter.allTrialObjectivesMet) {
    const targetCode = gateAfter.nextTier.code;
    nextDiscipline = {
      ...nextDiscipline,
      unlockedRankCodes: nextDiscipline.unlockedRankCodes.includes(targetCode)
        ? nextDiscipline.unlockedRankCodes
        : [...nextDiscipline.unlockedRankCodes, targetCode],
      cleanSessionsSinceLastRank: 0,
      fastSessionsSinceLastRank: 0,
    };
    gateAfter = computeAscensionGateStatus(nextRankDays, nextDiscipline, params.customTrials);
  }

  const nextTier = gateAfter.effectiveTier;
  const rankedUp = nextTier.index > prevTier.index;
  const crossedMajorRank = rankedUp && nextTier.letter !== prevTier.letter;

  return {
    nextRankDays,
    nextDiscipline,
    prevRankCode: prevTier.code,
    nextRankCode: nextTier.code,
    rankedUp,
    crossedMajorRank,
    earnedDailyRankPoint,
    earnedSpeedBonus,
    fastSessionsCountThisWeek: nextDiscipline.fastVerifiedDatesThisWeek.length,
    redemptionProgressed,
    redemptionCompleted,
    restoredRankCode,
    ascensionResult,
    ascensionRewardXp,
    awaitingTrialAtGate: gateAfter.awaitingTrialAtGate,
    rejectedForCheat,
  };
}

