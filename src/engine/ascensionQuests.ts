import {
  AscensionTrialResult,
  AscensionTrialSpec,
  RankCode,
  RankDisciplineState,
  WorkoutIntegrityReport,
} from '../types';
import { STREAK_RANK_LADDER, StreakRankTier } from './trainingEngine';

/**
 * 11 Escalating Rank-Up Promotion Trials ("Épreuves d'Ascension").
 * Every trial is intentionally harder than the athlete's current rank:
 * more volume, tougher movements, shorter rest, tighter time ceiling,
 * and higher Anti-Cheat integrity requirement.
 */
export const ASCENSION_TRIALS: AscensionTrialSpec[] = [
  {
    id: 'trial-e-plus',
    fromCode: 'E',
    toCode: 'E+',
    isMajorGate: false,
    title: 'Épreuve de l’Étincelle',
    codename: 'TEST D’ENTRÉE E+',
    difficultyLabel: 'Difficulté E+ • Supérieure au Rang E',
    briefing:
      'Prouve que tu n’es plus un simple curieux : enchaîne 4 exercices stricts sans sauter une seule série, sous 14 minutes.',
    timeLimitMin: 14,
    minIntegrityScore: 85,
    requiredCleanSessions: 0,
    requiredFastSessions: 0,
    rewardXp: 160,
    rewardTitle: 'Rang E+ • En Feu',
    coverImage: '/images/focus/coach-chest-1.jpg',
    bossWorkout: {
      id: 'boss-e-plus',
      name: 'Boss E+ — Épreuve de l’Étincelle',
      subtitle: '4 exercices • Sans matériel • Chrono limite 14 min',
      focus: 'Test E+',
      estimatedMin: 13,
      environment: 'home',
      exercises: [
        { exerciseId: 'jumping_jacks', sets: 2, repsMin: 35, repsMax: 35, restSec: 25, mode: 'timed' },
        { exerciseId: 'weighted_pushups', sets: 3, repsMin: 12, repsMax: 12, restSec: 40, mode: 'reps' },
        { exerciseId: 'bulgarian_split_squat_bw', sets: 2, repsMin: 12, repsMax: 12, restSec: 40, mode: 'reps' },
        { exerciseId: 'plank_hold', sets: 2, repsMin: 40, repsMax: 40, restSec: 30, mode: 'timed' },
      ],
    },
  },
  {
    id: 'trial-e-prime',
    fromCode: 'E+',
    toCode: 'E PRIME',
    isMajorGate: false,
    title: 'Épreuve de la Forge',
    codename: 'CIRCUIT FORGE E PRIME',
    difficultyLabel: 'Difficulté E PRIME • Supérieure à E+',
    briefing:
      'Volume en hausse et pompes diamant au menu. Termine le circuit complet sous 16 min avec une exécution propre.',
    timeLimitMin: 16,
    minIntegrityScore: 85,
    requiredCleanSessions: 1,
    requiredFastSessions: 0,
    rewardXp: 210,
    rewardTitle: 'Rang E PRIME • Éveil Prime',
    coverImage: '/images/focus/coach-abs-2.jpg',
    bossWorkout: {
      id: 'boss-e-prime',
      name: 'Boss E PRIME — Circuit Forge',
      subtitle: '5 exercices • Intensité élevée • Limite 16 min',
      focus: 'Test E PRIME',
      estimatedMin: 15,
      environment: 'home',
      exercises: [
        { exerciseId: 'mountain_climbers', sets: 2, repsMin: 35, repsMax: 35, restSec: 25, mode: 'timed' },
        { exerciseId: 'diamond_pushups', sets: 3, repsMin: 10, repsMax: 10, restSec: 40, mode: 'reps' },
        { exerciseId: 'decline_pushups', sets: 2, repsMin: 12, repsMax: 12, restSec: 40, mode: 'reps' },
        { exerciseId: 'bulgarian_split_squat_bw', sets: 3, repsMin: 12, repsMax: 12, restSec: 35, mode: 'reps' },
        { exerciseId: 'plank_hold', sets: 2, repsMin: 50, repsMax: 50, restSec: 30, mode: 'timed' },
      ],
    },
  },
  {
    id: 'trial-b',
    fromCode: 'E PRIME',
    toCode: 'B',
    isMajorGate: true,
    title: 'Portail du Chasseur',
    codename: 'BOSS MAJEUR • RANG B',
    difficultyLabel: 'Difficulté B • Portail Majeur',
    briefing:
      'Premier vrai portail d’ascension : 6 mouvements explosifs, gainage 60s et repos serrés. Passe sous les 19 min pour débloquer le Rang B.',
    timeLimitMin: 19,
    minIntegrityScore: 88,
    requiredCleanSessions: 2,
    requiredFastSessions: 0,
    rewardXp: 320,
    rewardTitle: 'Rang B • Chasseur + 1 Bouclier',
    coverImage: '/images/coach/coach-hero.jpg',
    bossWorkout: {
      id: 'boss-b',
      name: 'Boss B — Portail du Chasseur',
      subtitle: '6 exercices • Haute densité • Limite 19 min',
      focus: 'Portail Rang B',
      estimatedMin: 18,
      environment: 'street',
      exercises: [
        { exerciseId: 'jumping_jacks', sets: 2, repsMin: 40, repsMax: 40, restSec: 20, mode: 'timed' },
        { exerciseId: 'weighted_pushups', sets: 3, repsMin: 16, repsMax: 16, restSec: 35, mode: 'reps' },
        { exerciseId: 'diamond_pushups', sets: 3, repsMin: 12, repsMax: 12, restSec: 35, mode: 'reps' },
        { exerciseId: 'australian_rows', sets: 3, repsMin: 12, repsMax: 12, restSec: 35, mode: 'reps' },
        { exerciseId: 'bulgarian_split_squat_bw', sets: 3, repsMin: 14, repsMax: 14, restSec: 35, mode: 'reps' },
        { exerciseId: 'plank_hold', sets: 2, repsMin: 60, repsMax: 60, restSec: 25, mode: 'timed' },
      ],
    },
  },
  {
    id: 'trial-b-plus',
    fromCode: 'B',
    toCode: 'B+',
    isMajorGate: false,
    title: 'Épreuve de la Foudre',
    codename: 'BOSS FOUDRE B+',
    difficultyLabel: 'Difficulté B+ • Supérieure au Rang B',
    briefing:
      'Enchaînement haut/bas explosif avec pompes hindoues et hollow body. Zéro série sautée, sous 20 min.',
    timeLimitMin: 20,
    minIntegrityScore: 88,
    requiredCleanSessions: 2,
    requiredFastSessions: 0,
    rewardXp: 280,
    rewardTitle: 'Rang B+ • Foudre',
    coverImage: '/images/focus/coach-arm-3.jpg',
    bossWorkout: {
      id: 'boss-b-plus',
      name: 'Boss B+ — Épreuve de la Foudre',
      subtitle: '6 exercices • Repos courts 35s • Limite 20 min',
      focus: 'Test B+',
      estimatedMin: 19,
      environment: 'street',
      exercises: [
        { exerciseId: 'hindu_pushups', sets: 3, repsMin: 14, repsMax: 14, restSec: 35, mode: 'reps' },
        { exerciseId: 'dips_chest', sets: 3, repsMin: 12, repsMax: 12, restSec: 35, mode: 'reps' },
        { exerciseId: 'pike_pushups', sets: 3, repsMin: 12, repsMax: 12, restSec: 35, mode: 'reps' },
        { exerciseId: 'single_leg_glute_bridge', sets: 3, repsMin: 14, repsMax: 14, restSec: 30, mode: 'reps' },
        { exerciseId: 'mountain_climbers', sets: 2, repsMin: 45, repsMax: 45, restSec: 25, mode: 'timed' },
        { exerciseId: 'hollow_body_hold', sets: 2, repsMin: 45, repsMax: 45, restSec: 30, mode: 'timed' },
      ],
    },
  },
  {
    id: 'trial-b-prime',
    fromCode: 'B+',
    toCode: 'B PRIME',
    isMajorGate: false,
    title: 'Épreuve Chasseur Prime',
    codename: 'TEST B PRIME',
    difficultyLabel: 'Difficulté B PRIME • Antichambre Rang A',
    briefing:
      'Dernière marche avant le cap 1 mois (Rang A) : force unilatérale, tractions et gainage strict sous 21 min + 1 séance Éclair.',
    timeLimitMin: 21,
    minIntegrityScore: 88,
    requiredCleanSessions: 2,
    requiredFastSessions: 1,
    rewardXp: 340,
    rewardTitle: 'Rang B PRIME • Chasseur Prime',
    coverImage: '/images/focus/coach-shoulder-3.jpg',
    bossWorkout: {
      id: 'boss-b-prime',
      name: 'Boss B PRIME — Chasseur Ultime',
      subtitle: '6 exercices • Unilatéral & Street • Limite 21 min',
      focus: 'Test B PRIME',
      estimatedMin: 20,
      environment: 'street',
      exercises: [
        { exerciseId: 'pullups', sets: 3, repsMin: 8, repsMax: 8, restSec: 45, mode: 'reps' },
        { exerciseId: 'archer_pushups', sets: 3, repsMin: 10, repsMax: 10, restSec: 40, mode: 'reps' },
        { exerciseId: 'dips_chest', sets: 3, repsMin: 14, repsMax: 14, restSec: 35, mode: 'reps' },
        { exerciseId: 'bulgarian_split_squat_bw', sets: 3, repsMin: 15, repsMax: 15, restSec: 35, mode: 'reps' },
        { exerciseId: 'russian_twist', sets: 3, repsMin: 24, repsMax: 24, restSec: 25, mode: 'reps' },
        { exerciseId: 'hollow_body_hold', sets: 2, repsMin: 50, repsMax: 50, restSec: 30, mode: 'timed' },
      ],
    },
  },
  {
    id: 'trial-a',
    fromCode: 'B PRIME',
    toCode: 'A',
    isMajorGate: true,
    title: 'Portail du Prédateur',
    codename: 'BOSS MAJEUR • CAP 1 MOIS (RANG A)',
    difficultyLabel: 'Difficulté A • Boss Majeur',
    briefing:
      'Ici le jeu devient sérieux. 7 exercices complets sans répit, intégrité ≥ 90% et chrono max 23 min pour forcer l’entrée en Rang A.',
    timeLimitMin: 23,
    minIntegrityScore: 90,
    requiredCleanSessions: 3,
    requiredFastSessions: 1,
    rewardXp: 520,
    rewardTitle: 'Rang A • Prédateur + Aura Cramoisie + 1 Bouclier',
    coverImage: '/images/coach/coach-outdoor.jpg',
    bossWorkout: {
      id: 'boss-a',
      name: 'Boss A — Portail du Prédateur',
      subtitle: '7 exercices • Redoutable • Limite 23 min',
      focus: 'Portail Rang A',
      estimatedMin: 22,
      environment: 'street',
      exercises: [
        { exerciseId: 'pullups', sets: 4, repsMin: 10, repsMax: 10, restSec: 40, mode: 'reps' },
        { exerciseId: 'dips_chest', sets: 4, repsMin: 15, repsMax: 15, restSec: 35, mode: 'reps' },
        { exerciseId: 'hindu_pushups', sets: 3, repsMin: 16, repsMax: 16, restSec: 35, mode: 'reps' },
        { exerciseId: 'diamond_pushups', sets: 3, repsMin: 14, repsMax: 14, restSec: 35, mode: 'reps' },
        { exerciseId: 'bulgarian_split_squat_bw', sets: 3, repsMin: 16, repsMax: 16, restSec: 35, mode: 'reps' },
        { exerciseId: 'mountain_climbers', sets: 2, repsMin: 50, repsMax: 50, restSec: 25, mode: 'timed' },
        { exerciseId: 'hollow_body_hold', sets: 2, repsMin: 55, repsMax: 55, restSec: 25, mode: 'timed' },
      ],
    },
  },
  {
    id: 'trial-a-plus',
    fromCode: 'A',
    toCode: 'A+',
    isMajorGate: false,
    title: 'Épreuve Apex',
    codename: 'BOSS APEX A+',
    difficultyLabel: 'Difficulté A+ • Supérieure au Rang A',
    briefing:
      'Intensité Apex : repos réduits à 30s, traction supination, pompes archer et gainage barre. Limite 24 min + 2 séances Éclair.',
    timeLimitMin: 24,
    minIntegrityScore: 90,
    requiredCleanSessions: 3,
    requiredFastSessions: 2,
    rewardXp: 460,
    rewardTitle: 'Rang A+ • Apex',
    coverImage: '/images/focus/coach-bench-press.jpg',
    bossWorkout: {
      id: 'boss-a-plus',
      name: 'Boss A+ — Épreuve Apex',
      subtitle: '7 exercices • Repos 30s • Limite 24 min',
      focus: 'Test A+',
      estimatedMin: 23,
      environment: 'street',
      exercises: [
        { exerciseId: 'chinups', sets: 4, repsMin: 10, repsMax: 10, restSec: 35, mode: 'reps' },
        { exerciseId: 'archer_pushups', sets: 3, repsMin: 12, repsMax: 12, restSec: 35, mode: 'reps' },
        { exerciseId: 'decline_pushups', sets: 3, repsMin: 18, repsMax: 18, restSec: 30, mode: 'reps' },
        { exerciseId: 'pike_pushups', sets: 3, repsMin: 14, repsMax: 14, restSec: 30, mode: 'reps' },
        { exerciseId: 'bulgarian_split_squat_bw', sets: 3, repsMin: 18, repsMax: 18, restSec: 30, mode: 'reps' },
        { exerciseId: 'hanging_leg_raises', sets: 3, repsMin: 12, repsMax: 12, restSec: 30, mode: 'reps' },
        { exerciseId: 'plank_hold', sets: 2, repsMin: 60, repsMax: 60, restSec: 25, mode: 'timed' },
      ],
    },
  },
  {
    id: 'trial-a-prime',
    fromCode: 'A+',
    toCode: 'A PRIME',
    isMajorGate: false,
    title: 'Épreuve Prédateur Prime',
    codename: 'BOSS A PRIME • CAP 2 MOIS',
    difficultyLabel: 'Difficulté A PRIME • Élite',
    briefing:
      'Seuls les plus disciplinés franchissent le cap des 2 mois. 7 blocs haute densité sous 25 min avec 90% d’intégrité minimale.',
    timeLimitMin: 25,
    minIntegrityScore: 90,
    requiredCleanSessions: 3,
    requiredFastSessions: 2,
    rewardXp: 540,
    rewardTitle: 'Rang A PRIME • Prédateur Prime',
    coverImage: '/images/focus/coach-abs-1.jpg',
    bossWorkout: {
      id: 'boss-a-prime',
      name: 'Boss A PRIME — Prédateur Ultime',
      subtitle: '7 exercices • Haute densité • Limite 25 min',
      focus: 'Test A PRIME',
      estimatedMin: 24,
      environment: 'street',
      exercises: [
        { exerciseId: 'pullups', sets: 4, repsMin: 12, repsMax: 12, restSec: 35, mode: 'reps' },
        { exerciseId: 'dips_chest', sets: 4, repsMin: 18, repsMax: 18, restSec: 35, mode: 'reps' },
        { exerciseId: 'diamond_pushups', sets: 4, repsMin: 15, repsMax: 15, restSec: 30, mode: 'reps' },
        { exerciseId: 'hindu_pushups', sets: 3, repsMin: 18, repsMax: 18, restSec: 30, mode: 'reps' },
        { exerciseId: 'bulgarian_split_squat_bw', sets: 4, repsMin: 16, repsMax: 16, restSec: 30, mode: 'reps' },
        { exerciseId: 'hanging_leg_raises', sets: 3, repsMin: 14, repsMax: 14, restSec: 30, mode: 'reps' },
        { exerciseId: 'hollow_body_hold', sets: 3, repsMin: 55, repsMax: 55, restSec: 25, mode: 'timed' },
      ],
    },
  },
  {
    id: 'trial-s',
    fromCode: 'A PRIME',
    toCode: 'S',
    isMajorGate: true,
    title: 'L’Épreuve du Monarque',
    codename: 'BOSS LÉGENDAIRE • RANG S',
    difficultyLabel: 'Difficulté S • Légendaire',
    briefing:
      'Le trône ne s’offre pas, il s’arrache. 8 exercices élite corps complet sous 27 min, 0 skip, intégrité ≥ 92% et constance irréprochable.',
    timeLimitMin: 27,
    minIntegrityScore: 92,
    requiredCleanSessions: 4,
    requiredFastSessions: 2,
    rewardXp: 800,
    rewardTitle: 'Couronne Rang S • Monarque + 1 Bouclier',
    coverImage: '/images/coach/coach-polo.jpg',
    bossWorkout: {
      id: 'boss-s',
      name: 'Boss S — L’Épreuve du Monarque',
      subtitle: '8 exercices élite • Limite 27 min • Intégrité ≥ 92%',
      focus: 'Portail Rang S',
      estimatedMin: 26,
      environment: 'street',
      exercises: [
        { exerciseId: 'pullups', sets: 4, repsMin: 14, repsMax: 14, restSec: 35, mode: 'reps' },
        { exerciseId: 'dips_chest', sets: 4, repsMin: 20, repsMax: 20, restSec: 35, mode: 'reps' },
        { exerciseId: 'archer_pushups', sets: 4, repsMin: 12, repsMax: 12, restSec: 30, mode: 'reps' },
        { exerciseId: 'pike_pushups', sets: 3, repsMin: 15, repsMax: 15, restSec: 30, mode: 'reps' },
        { exerciseId: 'diamond_pushups', sets: 3, repsMin: 16, repsMax: 16, restSec: 30, mode: 'reps' },
        { exerciseId: 'bulgarian_split_squat_bw', sets: 4, repsMin: 18, repsMax: 18, restSec: 30, mode: 'reps' },
        { exerciseId: 'hanging_leg_raises', sets: 3, repsMin: 15, repsMax: 15, restSec: 30, mode: 'reps' },
        { exerciseId: 'plank_hold', sets: 2, repsMin: 75, repsMax: 75, restSec: 25, mode: 'timed' },
      ],
    },
  },
  {
    id: 'trial-s-plus',
    fromCode: 'S',
    toCode: 'S+',
    isMajorGate: false,
    title: 'Épreuve de l’Immortel',
    codename: 'BOSS S+ • CAP 3 MOIS',
    difficultyLabel: 'Difficulté S+ • Extrême',
    briefing:
      'Volume monstrueux et endurance mentale pure : 8 blocs extrêmes sous 28 min avec 92% d’intégrité minimale et 3 séances Éclair.',
    timeLimitMin: 28,
    minIntegrityScore: 92,
    requiredCleanSessions: 4,
    requiredFastSessions: 3,
    rewardXp: 900,
    rewardTitle: 'Rang S+ • Immortel (-15% Boutique)',
    coverImage: '/images/coach/coach-seated.jpg',
    bossWorkout: {
      id: 'boss-s-plus',
      name: 'Boss S+ — Épreuve de l’Immortel',
      subtitle: '8 exercices extrêmes • Limite 28 min',
      focus: 'Test S+',
      estimatedMin: 27,
      environment: 'street',
      exercises: [
        { exerciseId: 'pullups', sets: 4, repsMin: 15, repsMax: 15, restSec: 35, mode: 'reps' },
        { exerciseId: 'chinups', sets: 3, repsMin: 14, repsMax: 14, restSec: 35, mode: 'reps' },
        { exerciseId: 'dips_chest', sets: 4, repsMin: 20, repsMax: 20, restSec: 30, mode: 'reps' },
        { exerciseId: 'hindu_pushups', sets: 4, repsMin: 18, repsMax: 18, restSec: 30, mode: 'reps' },
        { exerciseId: 'archer_pushups', sets: 3, repsMin: 14, repsMax: 14, restSec: 30, mode: 'reps' },
        { exerciseId: 'bulgarian_split_squat_bw', sets: 4, repsMin: 20, repsMax: 20, restSec: 30, mode: 'reps' },
        { exerciseId: 'mountain_climbers', sets: 3, repsMin: 55, repsMax: 55, restSec: 25, mode: 'timed' },
        { exerciseId: 'hollow_body_hold', sets: 3, repsMin: 60, repsMax: 60, restSec: 25, mode: 'timed' },
      ],
    },
  },
  {
    id: 'trial-s-prime',
    fromCode: 'S+',
    toCode: 'S PRIME',
    isMajorGate: true,
    title: 'Épreuve du Monarque Absolu',
    codename: 'BOSS ULTIME • S PRIME',
    difficultyLabel: 'Difficulté S PRIME • Ultime ZERO EXCUSE',
    briefing:
      'L’épreuve ultime du Club ZERO EXCUSE : 9 exercices élite, zéro skip, intégrité ≥ 95%, sous 30 minutes. Entre dans le Hall of Fame permanent.',
    timeLimitMin: 30,
    minIntegrityScore: 95,
    requiredCleanSessions: 4,
    requiredFastSessions: 3,
    rewardXp: 1500,
    rewardTitle: 'Rang S PRIME • Monarque Absolu',
    coverImage: '/images/coach/coach-hero.jpg',
    bossWorkout: {
      id: 'boss-s-prime',
      name: 'Boss S PRIME — Monarque Absolu',
      subtitle: '9 exercices ultimes • Limite 30 min • Intégrité ≥ 95%',
      focus: 'Boss Ultime S PRIME',
      estimatedMin: 29,
      environment: 'street',
      exercises: [
        { exerciseId: 'pullups', sets: 5, repsMin: 15, repsMax: 15, restSec: 35, mode: 'reps' },
        { exerciseId: 'dips_chest', sets: 5, repsMin: 20, repsMax: 20, restSec: 30, mode: 'reps' },
        { exerciseId: 'archer_pushups', sets: 4, repsMin: 14, repsMax: 14, restSec: 30, mode: 'reps' },
        { exerciseId: 'diamond_pushups', sets: 4, repsMin: 18, repsMax: 18, restSec: 30, mode: 'reps' },
        { exerciseId: 'pike_pushups', sets: 4, repsMin: 16, repsMax: 16, restSec: 30, mode: 'reps' },
        { exerciseId: 'bulgarian_split_squat_bw', sets: 4, repsMin: 20, repsMax: 20, restSec: 30, mode: 'reps' },
        { exerciseId: 'hanging_leg_raises', sets: 4, repsMin: 15, repsMax: 15, restSec: 25, mode: 'reps' },
        { exerciseId: 'mountain_climbers', sets: 3, repsMin: 60, repsMax: 60, restSec: 20, mode: 'timed' },
        { exerciseId: 'plank_hold', sets: 2, repsMin: 90, repsMax: 90, restSec: 25, mode: 'timed' },
      ],
    },
  },
];

export function cloneDefaultAscensionTrials(): AscensionTrialSpec[] {
  return ASCENSION_TRIALS.map((t) => ({
    ...t,
    bossWorkout: {
      ...t.bossWorkout,
      exercises: t.bossWorkout.exercises.map((e) => ({ ...e })),
    },
  }));
}

export function mergeAscensionTrials(custom?: AscensionTrialSpec[] | null): AscensionTrialSpec[] {
  const defaults = cloneDefaultAscensionTrials();
  if (!Array.isArray(custom) || custom.length === 0) return defaults;
  const byTarget = new Map<RankCode, AscensionTrialSpec>();
  for (const item of custom) {
    if (item && item.toCode && item.bossWorkout && Array.isArray(item.bossWorkout.exercises)) {
      byTarget.set(item.toCode, item);
    }
  }
  return defaults.map((def) => {
    const ov = byTarget.get(def.toCode);
    if (!ov) return def;
    return {
      ...def,
      ...ov,
      id: def.id,
      fromCode: def.fromCode,
      toCode: def.toCode,
      bossWorkout: {
        ...def.bossWorkout,
        ...ov.bossWorkout,
        id: def.bossWorkout.id,
        exercises:
          ov.bossWorkout.exercises.length > 0
            ? ov.bossWorkout.exercises.map((e) => ({ ...e }))
            : def.bossWorkout.exercises,
      },
    };
  });
}

export function getAscensionTrialForTarget(
  targetCode: RankCode,
  trials?: AscensionTrialSpec[]
): AscensionTrialSpec | null {
  const list = trials && trials.length > 0 ? trials : ASCENSION_TRIALS;
  return list.find((t) => t.toCode === targetCode) ?? null;
}

export interface AscensionGateStatus {
  effectiveTier: StreakRankTier;
  nextTier: StreakRankTier | null;
  trial: AscensionTrialSpec | null;
  daysCurrent: number;
  daysRequired: number;
  daysReady: boolean;
  daysRemaining: number;
  bossCleared: boolean;
  cleanSessionsDone: number;
  cleanSessionsRequired: number;
  cleanReady: boolean;
  fastSessionsDone: number;
  fastSessionsRequired: number;
  fastReady: boolean;
  allTrialObjectivesMet: boolean;
  awaitingTrialAtGate: boolean; // true when days >= nextTier.minDays, waiting ONLY on the Boss/Quest!
  progressPct: number;
}

/**
 * Computes the athlete's real gated rank taking BOTH required days AND cleared Ascension Trials
 * into account!
 * - An athlete can clear the Boss Trial early (locking `bossCleared = true`), then auto-promote on reaching the day threshold.
 * - If they reach the day threshold BEFORE clearing the Trial, their rank holds at the Promotion Gate
 *   (`awaitingTrialAtGate = true`) until they defeat the Boss Trial!
 */
export function computeAscensionGateStatus(
  rawRankDays: number,
  discipline?: RankDisciplineState,
  customTrials?: AscensionTrialSpec[]
): AscensionGateStatus {
  const days = Math.max(0, Math.round(rawRankDays * 10) / 10);
  const cleared = new Set<RankCode>(discipline?.clearedTrialTargets ?? []);
  const unlocked = new Set<RankCode>(discipline?.unlockedRankCodes ?? ['E']);
  const cleanDone = discipline?.cleanSessionsSinceLastRank ?? 0;
  const fastDone = discipline?.fastSessionsSinceLastRank ?? 0;

  // Walk the ladder from E upwards; crossing into tier i (>= 1) requires BOTH days >= minDays AND official promotion!
  let idx = 0;
  for (let i = 1; i < STREAK_RANK_LADDER.length; i++) {
    const tier = STREAK_RANK_LADDER[i];
    if (days >= tier.minDays && unlocked.has(tier.code)) {
      idx = i;
    } else {
      break;
    }
  }

  const effectiveTier = STREAK_RANK_LADDER[idx];
  const nextTier = STREAK_RANK_LADDER[idx + 1] ?? null;
  const trial = nextTier ? getAscensionTrialForTarget(nextTier.code, customTrials) : null;

  if (!nextTier || !trial) {
    return {
      effectiveTier,
      nextTier: null,
      trial: null,
      daysCurrent: days,
      daysRequired: effectiveTier.minDays,
      daysReady: true,
      daysRemaining: 0,
      bossCleared: true,
      cleanSessionsDone: cleanDone,
      cleanSessionsRequired: 0,
      cleanReady: true,
      fastSessionsDone: fastDone,
      fastSessionsRequired: 0,
      fastReady: true,
      allTrialObjectivesMet: true,
      awaitingTrialAtGate: false,
      progressPct: 100,
    };
  }

  const daysReady = days >= nextTier.minDays;
  const daysRemaining = Math.max(0, Math.round((nextTier.minDays - days) * 10) / 10);
  const bossCleared = cleared.has(nextTier.code);
  const cleanReady = cleanDone >= trial.requiredCleanSessions;
  const fastReady = fastDone >= trial.requiredFastSessions;
  const allTrialObjectivesMet = bossCleared && cleanReady && fastReady;
  const awaitingTrialAtGate = daysReady && !allTrialObjectivesMet;

  const span = Math.max(1, nextTier.minDays - effectiveTier.minDays);
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round(((days - effectiveTier.minDays) / span) * 100))
  );

  return {
    effectiveTier,
    nextTier,
    trial,
    daysCurrent: days,
    daysRequired: nextTier.minDays,
    daysReady,
    daysRemaining,
    bossCleared,
    cleanSessionsDone: cleanDone,
    cleanSessionsRequired: trial.requiredCleanSessions,
    cleanReady,
    fastSessionsDone: fastDone,
    fastSessionsRequired: trial.requiredFastSessions,
    fastReady,
    allTrialObjectivesMet,
    awaitingTrialAtGate,
    progressPct,
  };
}

/**
 * Evaluates a finished Ascension Boss Workout against the Trial's strict rules:
 *  - 0 skipped steps
 *  - Actual monotonic duration <= trial.timeLimitMin
 *  - Anti-cheat integrity score >= trial.minIntegrityScore
 *  - Not clock-tampered or impossibly fast
 */
export function evaluateAscensionTrialAttempt(
  trial: AscensionTrialSpec,
  integrity: WorkoutIntegrityReport
): AscensionTrialResult {
  const failureReasons: string[] = [];

  if (integrity.skippedSteps > 0 || integrity.completedSteps < integrity.totalSteps) {
    failureReasons.push(
      `Toutes les séries doivent être validées (${integrity.completedSteps}/${integrity.totalSteps} complétées)`
    );
  }
  if (integrity.actualMin > trial.timeLimitMin) {
    failureReasons.push(
      `Temps dépassé : ${integrity.actualMin} min (limite max ${trial.timeLimitMin} min)`
    );
  }
  if (integrity.status === 'clock_tamper' || integrity.status === 'too_fast_suspect') {
    failureReasons.push('Contrôle Anti-Triche non validé : exécution trop rapide ou anomalie chrono');
  } else if (integrity.score < trial.minIntegrityScore) {
    failureReasons.push(
      `Score Intégrité insuffisant : ${integrity.score}% (minimum requis ${trial.minIntegrityScore}%)`
    );
  }

  return {
    trialId: trial.id,
    toCode: trial.toCode,
    passed: failureReasons.length === 0,
    actualMin: integrity.actualMin,
    timeLimitMin: trial.timeLimitMin,
    integrityScore: integrity.score,
    minIntegrityScore: trial.minIntegrityScore,
    skippedSteps: integrity.skippedSteps,
    failureReasons,
  };
}
