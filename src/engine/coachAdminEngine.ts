import {
  AppState,
  CoachChallenge,
  CoachProduct,
  CoachWorkout,
  CommunityPost,
  FocusWorkoutCard,
} from '../types';
import { FOCUS_WORKOUTS } from '../data/bodyFocusWorkouts';
import {
  COACH_AVATAR_URL,
  COACH_HANDLE,
  COACH_ID,
  COACH_NAME,
} from './communityEngine';
import { uid } from './trainingEngine';

export function formatFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} F CFA`;
}

export function buildWhatsappOrderUrl(
  phoneRaw: string,
  items: { product: CoachProduct; qty: number }[],
  customerName: string,
  deliveryNote?: string
): { url: string; message: string } {
  const digits = phoneRaw.replace(/[^\d]/g, '');
  const total = items.reduce((acc, it) => acc + it.product.priceFcfa * it.qty, 0);
  const lines = [
    'Bonjour Coach ZE, je souhaite commander sur la Boutique ZERO EXCUSE :',
    ...items.map(
      (it) =>
        `- ${it.qty}x ${it.product.name} (${it.product.formatLabel}) : ${formatFcfa(
          it.product.priceFcfa * it.qty
        )}`
    ),
    `Total : ${formatFcfa(total)}`,
    `Client : ${customerName}`,
  ];
  if (deliveryNote?.trim()) {
    lines.push(`Livraison / Quartier : ${deliveryNote.trim()}`);
  }
  const message = lines.join('\n');
  const url = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
  return { url, message };
}

// ============================================================================
// COACH CHALLENGES (Défi Noël, Défi Fin d'Année, Défi Abdos 1 Mois, etc.)
// ============================================================================

export function upsertCoachChallengeState(
  state: AppState,
  challenge: Omit<CoachChallenge, 'id' | 'createdAt' | 'participantsCount' | 'userJoined' | 'userProgress'> & {
    id?: string;
    announceInClub?: boolean;
  }
): AppState {
  const { announceInClub, id, ...rest } = challenge;
  const existing = id ? state.coachChallenges.find((c) => c.id === id) : undefined;

  if (existing) {
    return {
      ...state,
      coachChallenges: state.coachChallenges.map((c) =>
        c.id === existing.id ? { ...c, ...rest } : c
      ),
    };
  }

  const created: CoachChallenge = {
    ...rest,
    id: uid('cc'),
    createdAt: new Date().toISOString(),
    participantsCount: 1,
    userJoined: false,
    userProgress: 0,
    userCompleted: false,
  };

  let nextPosts = state.communityPosts;
  if (announceInClub) {
    const announcement: CommunityPost = {
      id: uid('post'),
      channel: 'coach',
      authorId: COACH_ID,
      authorName: COACH_NAME,
      authorHandle: COACH_HANDLE,
      authorAvatarUrl: COACH_AVATAR_URL,
      authorAvatarPreset: 'coach',
      authorRankCode: 'S PRIME',
      isCoach: true,
      isPinned: true,
      content: `Nouveau défi officiel lancé : ${created.title} (${created.durationDays} jours) ! Objectif : ${created.targetValue.toLocaleString('fr-FR')} ${created.unitLabel}. Récompense : ${created.rewardLabel}. Rejoins-le dès maintenant dans l’Arène.`,
      workoutTag: `${created.title} • ${created.durationDays}j`,
      imageUrl: created.coverImage,
      createdAt: new Date().toISOString(),
      likes: 1,
      likedByUser: false,
      comments: [],
    };
    nextPosts = [announcement, ...state.communityPosts];
  }

  return {
    ...state,
    coachChallenges: [created, ...state.coachChallenges],
    communityPosts: nextPosts,
  };
}

export function toggleCoachChallengeActiveState(state: AppState, challengeId: string): AppState {
  return {
    ...state,
    coachChallenges: state.coachChallenges.map((c) =>
      c.id === challengeId ? { ...c, isActive: !c.isActive } : c
    ),
  };
}

export function deleteCoachChallengeState(state: AppState, challengeId: string): AppState {
  return {
    ...state,
    coachChallenges: state.coachChallenges.filter((c) => c.id !== challengeId),
  };
}

export function joinCoachChallengeState(state: AppState, challengeId: string): AppState {
  return {
    ...state,
    coachChallenges: state.coachChallenges.map((c) =>
      c.id === challengeId && !c.userJoined
        ? { ...c, userJoined: true, participantsCount: c.participantsCount + 1 }
        : c
    ),
  };
}

export function logCoachChallengeProgressState(
  state: AppState,
  challengeId: string,
  delta?: number
): AppState {
  let bonusXp = 0;
  const coachChallenges = state.coachChallenges.map((c) => {
    if (c.id !== challengeId || c.userCompleted) return c;
    const step = delta ?? c.stepAmount;
    const joined = c.userJoined;
    const nextProgress = Math.min(c.targetValue, c.userProgress + step);
    const justFinished = nextProgress >= c.targetValue;
    if (justFinished) bonusXp = c.rewardXp;
    return {
      ...c,
      userJoined: true,
      participantsCount: joined ? c.participantsCount : c.participantsCount + 1,
      userProgress: nextProgress,
      userCompleted: justFinished,
    };
  });

  return {
    ...state,
    coachChallenges,
    profile:
      bonusXp > 0
        ? { ...state.profile, xp: state.profile.xp + bonusXp }
        : state.profile,
  };
}

// ============================================================================
// COACH WORKOUTS (Création & Personnalisation simple des séances)
// ============================================================================

export function upsertCoachWorkoutState(
  state: AppState,
  workout: Omit<CoachWorkout, 'id' | 'isCoachOfficial' | 'updatedAt'> & { id?: string }
): AppState {
  const { id, ...rest } = workout;
  const nowIso = new Date().toISOString();
  const existing = id ? state.coachWorkouts.find((w) => w.id === id) : undefined;

  if (existing) {
    return {
      ...state,
      coachWorkouts: state.coachWorkouts.map((w) =>
        w.id === existing.id
          ? { ...w, ...rest, isCoachOfficial: true, updatedAt: nowIso }
          : w
      ),
    };
  }

  const created: CoachWorkout = {
    ...rest,
    id: uid('cw'),
    isCoachOfficial: true,
    updatedAt: nowIso,
  };

  return {
    ...state,
    coachWorkouts: [created, ...state.coachWorkouts],
  };
}

export function deleteCoachWorkoutState(state: AppState, workoutId: string): AppState {
  return {
    ...state,
    coachWorkouts: state.coachWorkouts.filter((w) => w.id !== workoutId),
  };
}

// ============================================================================
// COACH SHOP PRODUCTS (ZEX NUTRITION & Merch ZERO EXCUSE)
// ============================================================================

export function upsertCoachProductState(
  state: AppState,
  product: Omit<CoachProduct, 'id'> & { id?: string }
): AppState {
  const { id, ...rest } = product;
  const existing = id ? state.shopProducts.find((p) => p.id === id) : undefined;

  if (existing) {
    return {
      ...state,
      shopProducts: state.shopProducts.map((p) =>
        p.id === existing.id ? { ...p, ...rest } : p
      ),
    };
  }

  const created: CoachProduct = {
    ...rest,
    id: uid('prod'),
  };

  return {
    ...state,
    shopProducts: [created, ...state.shopProducts],
  };
}

export function toggleProductStockState(state: AppState, productId: string): AppState {
  return {
    ...state,
    shopProducts: state.shopProducts.map((p) =>
      p.id === productId ? { ...p, inStock: !p.inStock } : p
    ),
  };
}

export function deleteCoachProductState(state: AppState, productId: string): AppState {
  return {
    ...state,
    shopProducts: state.shopProducts.filter((p) => p.id !== productId),
  };
}

// ============================================================================
// FOCUS CORPS CATEGORY WORKOUTS (Abdos, Bras, Pecs, Jambes, Fessiers, Dos)
// ============================================================================

export function upsertFocusWorkoutState(
  state: AppState,
  workout: Omit<FocusWorkoutCard, 'id'> & { id?: string }
): AppState {
  const { id, ...rest } = workout;
  const existing = id ? state.focusWorkouts.find((w) => w.id === id) : undefined;

  if (existing) {
    return {
      ...state,
      focusWorkouts: state.focusWorkouts.map((w) =>
        w.id === existing.id ? { ...w, ...rest } : w
      ),
    };
  }

  const created: FocusWorkoutCard = {
    ...rest,
    id: uid(`focus_${rest.focusKey}`),
  };

  return {
    ...state,
    focusWorkouts: [...state.focusWorkouts, created],
  };
}

export function deleteFocusWorkoutState(state: AppState, workoutId: string): AppState {
  return {
    ...state,
    focusWorkouts: state.focusWorkouts.filter((w) => w.id !== workoutId),
  };
}

export function resetFocusWorkoutsState(state: AppState): AppState {
  return {
    ...state,
    focusWorkouts: FOCUS_WORKOUTS.map((w) => ({
      ...w,
      exercises: w.exercises.map((e) => ({ ...e })),
    })),
  };
}

