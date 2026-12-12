import {
  AppState,
  CommunityChannel,
  CommunityComment,
  CommunityPost,
  CommunitySettings,
  ModerationActionType,
  ModerationLogEntry,
  RankCode,
  SquadMember,
} from '../types';
import { getEffectiveRankDays, getStreakRank, uid } from './trainingEngine';
import { computeAscensionGateStatus } from './ascensionQuests';

export const COACH_ID = 'sq-coach';
export const COACH_NAME = 'Coach ZE';
export const COACH_HANDLE = '@zero_excuse';
export const COACH_AVATAR_URL = '/images/coach/coach-polo.jpg';
export const USER_SELF_ID = 'user-self';

export type MuteDuration = '24h' | '7d' | 'permanent';

export interface MemberRestriction {
  isMuted: boolean;
  mutedUntil?: string | null;
  muteReason?: string;
  isBanned: boolean;
  banReason?: string;
  bannedAt?: string;
}

export function isMemberCurrentlyMuted(
  member: Pick<SquadMember, 'isMuted' | 'mutedUntil'> | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!member?.isMuted) return false;
  if (!member.mutedUntil || member.mutedUntil === 'permanent') return true;
  const expires = new Date(member.mutedUntil).getTime();
  if (Number.isNaN(expires)) return true;
  return expires > nowMs;
}

export function formatMuteRemainingFr(mutedUntil?: string | null, nowMs = Date.now()): string {
  if (!mutedUntil || mutedUntil === 'permanent') return 'Définitif';
  const diffMs = new Date(mutedUntil).getTime() - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) return 'Expiré';
  const hours = Math.ceil(diffMs / 3600000);
  if (hours < 24) return `${hours}h restantes`;
  const days = Math.ceil(hours / 24);
  return `${days}j restants`;
}

export function formatRelativeTimeFr(isoDate: string, nowMs = Date.now()): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return 'À l’instant';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 45) return 'À l’instant';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `Il y a ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Il y a ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `Il y a ${days}j`;
  return new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export function getMemberRestriction(
  state: AppState,
  memberId: string,
  nowMs = Date.now()
): MemberRestriction {
  if (memberId === COACH_ID) {
    return { isMuted: false, isBanned: false };
  }
  if (memberId === USER_SELF_ID) {
    const muted = isMemberCurrentlyMuted(state.profile, nowMs);
    return {
      isMuted: muted,
      mutedUntil: muted ? state.profile.mutedUntil : null,
      muteReason: muted ? state.profile.muteReason : undefined,
      isBanned: !!state.profile.isBanned,
      banReason: state.profile.banReason,
      bannedAt: state.profile.bannedAt,
    };
  }
  const sq = state.squad.find((m) => m.id === memberId);
  const muted = isMemberCurrentlyMuted(sq, nowMs);
  return {
    isMuted: muted,
    mutedUntil: muted ? sq?.mutedUntil : null,
    muteReason: muted ? sq?.muteReason : undefined,
    isBanned: !!sq?.isBanned,
    banReason: sq?.banReason,
    bannedAt: sq?.bannedAt,
  };
}

export interface WritePermissionCheck {
  allowed: boolean;
  reason?: string;
  code?: 'banned' | 'muted' | 'coach_only' | 'comments_locked' | 'comments_disabled' | 'slow_mode';
  waitSec?: number;
}

function getLastUserWriteTimestampMs(state: AppState): number {
  let latest = 0;
  for (const p of state.communityPosts) {
    if (p.authorId === USER_SELF_ID) {
      const ts = new Date(p.createdAt).getTime();
      if (!Number.isNaN(ts) && ts > latest) latest = ts;
    }
    for (const c of p.comments) {
      if (c.authorId === USER_SELF_ID) {
        const ts = new Date(c.createdAt).getTime();
        if (!Number.isNaN(ts) && ts > latest) latest = ts;
      }
    }
  }
  return latest;
}

function checkSlowMode(state: AppState, nowMs: number): WritePermissionCheck | null {
  const limit = state.communitySettings.slowModeSec;
  if (!limit || limit <= 0) return null;
  const lastMs = getLastUserWriteTimestampMs(state);
  if (!lastMs) return null;
  const elapsedSec = (nowMs - lastMs) / 1000;
  if (elapsedSec < limit) {
    const waitSec = Math.max(1, Math.ceil(limit - elapsedSec));
    return {
      allowed: false,
      code: 'slow_mode',
      waitSec,
      reason: `Mode lent activé par Coach ZE — patiente ${waitSec}s avant d’écrire.`,
    };
  }
  return null;
}

export function canCurrentActorPost(state: AppState, nowMs = Date.now()): WritePermissionCheck {
  if (state.isCoachAdminView) return { allowed: true };

  const self = getMemberRestriction(state, USER_SELF_ID, nowMs);
  if (self.isBanned) {
    return {
      allowed: false,
      code: 'banned',
      reason: self.banReason
        ? `Tu as été retiré de la communauté par Coach ZE (${self.banReason}).`
        : 'Tu as été retiré de la communauté par Coach ZE.',
    };
  }
  if (self.isMuted) {
    const dur = formatMuteRemainingFr(self.mutedUntil, nowMs);
    return {
      allowed: false,
      code: 'muted',
      reason: `Écriture désactivée par Coach ZE (${dur})${self.muteReason ? ` — ${self.muteReason}` : ''}.`,
    };
  }
  if (state.communitySettings.coachOnlyMode) {
    return {
      allowed: false,
      code: 'coach_only',
      reason: 'Canal en mode Annonces Coach uniquement.',
    };
  }
  const slow = checkSlowMode(state, nowMs);
  if (slow) return slow;
  return { allowed: true };
}

export function canCurrentActorComment(
  state: AppState,
  post: CommunityPost,
  nowMs = Date.now()
): WritePermissionCheck {
  if (state.isCoachAdminView) return { allowed: true };

  const self = getMemberRestriction(state, USER_SELF_ID, nowMs);
  if (self.isBanned) {
    return {
      allowed: false,
      code: 'banned',
      reason: 'Accès retiré par Coach ZE.',
    };
  }
  if (self.isMuted) {
    const dur = formatMuteRemainingFr(self.mutedUntil, nowMs);
    return {
      allowed: false,
      code: 'muted',
      reason: `Écriture bloquée par Coach ZE (${dur})${self.muteReason ? ` — ${self.muteReason}` : ''}.`,
    };
  }
  if (!state.communitySettings.allowCommentsGlobally) {
    return {
      allowed: false,
      code: 'comments_disabled',
      reason: 'Commentaires temporairement suspendus par Coach ZE.',
    };
  }
  if (post.commentsLocked) {
    return {
      allowed: false,
      code: 'comments_locked',
      reason: 'Commentaires verrouillés par Coach ZE sur cette publication.',
    };
  }
  const slow = checkSlowMode(state, nowMs);
  if (slow) return slow;
  return { allowed: true };
}

function getCurrentActorInfo(state: AppState): {
  id: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  avatarPreset: string;
  rankCode: RankCode;
  isCoach: boolean;
} {
  if (state.isCoachAdminView) {
    const coachSquad = state.squad.find((m) => m.id === COACH_ID || m.isCoach);
    const coachRank = getStreakRank(coachSquad?.consecutiveDays ?? 114).current.code;
    return {
      id: COACH_ID,
      name: coachSquad?.name ?? COACH_NAME,
      handle: coachSquad?.handle ?? COACH_HANDLE,
      avatarUrl: coachSquad?.avatarUrl ?? COACH_AVATAR_URL,
      avatarPreset: 'coach',
      rankCode: coachRank,
      isCoach: true,
    };
  }

  const consecutiveDays = getEffectiveRankDays(
    state.profile,
    state.workouts,
    state.restDays
  );
  return {
    id: USER_SELF_ID,
    name: state.profile.name,
    handle: state.profile.handle,
    avatarUrl: state.profile.avatarUrl,
    avatarPreset: state.profile.avatarPreset ?? 'alex',
    rankCode: computeAscensionGateStatus(
      consecutiveDays,
      state.rankDiscipline,
      state.ascensionTrials
    ).effectiveTier.code,
    isCoach: false,
  };
}

function makeLog(
  action: ModerationActionType,
  targetName: string,
  detail?: string,
  reason?: string
): ModerationLogEntry {
  return {
    id: uid('mod'),
    action,
    targetName,
    detail,
    reason: reason?.trim() || undefined,
    createdAt: new Date().toISOString(),
    byCoachName: COACH_NAME,
  };
}

export function createCommunityPostState(
  state: AppState,
  input: {
    content: string;
    channel: CommunityChannel;
    imageUrl?: string;
    workoutTag?: string;
    pinImmediately?: boolean;
  }
): AppState {
  const clean = input.content.trim();
  if (!clean) return state;
  const check = canCurrentActorPost(state);
  if (!check.allowed) return state;

  const actor = getCurrentActorInfo(state);
  const channel: CommunityChannel =
    input.channel === 'coach' && !actor.isCoach ? 'general' : input.channel;
  const isPinned = actor.isCoach && !!input.pinImmediately;

  const newPost: CommunityPost = {
    id: uid('post'),
    channel,
    authorId: actor.id,
    authorName: actor.name,
    authorHandle: actor.handle,
    authorAvatarUrl: actor.avatarUrl,
    authorAvatarPreset: actor.avatarPreset,
    authorRankCode: actor.rankCode,
    isCoach: actor.isCoach,
    content: clean,
    imageUrl: input.imageUrl,
    workoutTag: input.workoutTag?.trim() || undefined,
    createdAt: new Date().toISOString(),
    isPinned,
    commentsLocked: false,
    likes: 0,
    likedByUser: false,
    comments: [],
  };

  return {
    ...state,
    communityPosts: [newPost, ...state.communityPosts],
    moderationLog: isPinned
      ? [makeLog('pin_post', clean.slice(0, 42), 'Publication épinglée'), ...state.moderationLog]
      : state.moderationLog,
  };
}

export function deleteCommunityPostState(state: AppState, postId: string): AppState {
  const post = state.communityPosts.find((p) => p.id === postId);
  if (!post) return state;

  const isOwnPost = post.authorId === USER_SELF_ID && !state.isCoachAdminView;
  if (!state.isCoachAdminView && !isOwnPost) return state;

  return {
    ...state,
    communityPosts: state.communityPosts.filter((p) => p.id !== postId),
    moderationLog: state.isCoachAdminView
      ? [
          makeLog(
            'delete_post',
            post.authorName,
            `Publication supprimée : « ${post.content.slice(0, 40)} »`
          ),
          ...state.moderationLog,
        ]
      : state.moderationLog,
  };
}

export function togglePinPostState(state: AppState, postId: string): AppState {
  if (!state.isCoachAdminView) return state;
  const target = state.communityPosts.find((p) => p.id === postId);
  if (!target) return state;
  const nextPinned = !target.isPinned;

  return {
    ...state,
    communityPosts: state.communityPosts.map((p) =>
      p.id === postId ? { ...p, isPinned: nextPinned } : p
    ),
    moderationLog: [
      makeLog(
        nextPinned ? 'pin_post' : 'unpin_post',
        target.authorName,
        nextPinned ? 'Publication épinglée en haut du Club' : 'Publication désépinglée'
      ),
      ...state.moderationLog,
    ],
  };
}

export function toggleLockCommentsState(state: AppState, postId: string): AppState {
  if (!state.isCoachAdminView) return state;
  const target = state.communityPosts.find((p) => p.id === postId);
  if (!target) return state;
  const nextLocked = !target.commentsLocked;

  return {
    ...state,
    communityPosts: state.communityPosts.map((p) =>
      p.id === postId ? { ...p, commentsLocked: nextLocked } : p
    ),
    moderationLog: [
      makeLog(
        nextLocked ? 'lock_comments' : 'unlock_comments',
        target.authorName,
        nextLocked ? 'Commentaires verrouillés' : 'Commentaires réouverts'
      ),
      ...state.moderationLog,
    ],
  };
}

export function toggleLikePostState(state: AppState, postId: string): AppState {
  return {
    ...state,
    communityPosts: state.communityPosts.map((p) => {
      if (p.id !== postId) return p;
      const liked = !p.likedByUser;
      return {
        ...p,
        likedByUser: liked,
        likes: Math.max(0, p.likes + (liked ? 1 : -1)),
      };
    }),
  };
}

export function addCommentState(state: AppState, postId: string, content: string): AppState {
  const clean = content.trim();
  if (!clean) return state;
  const post = state.communityPosts.find((p) => p.id === postId);
  if (!post) return state;

  const check = canCurrentActorComment(state, post);
  if (!check.allowed) return state;

  const actor = getCurrentActorInfo(state);
  const newComment: CommunityComment = {
    id: uid('cmt'),
    authorId: actor.id,
    authorName: actor.name,
    authorHandle: actor.handle,
    authorAvatarUrl: actor.avatarUrl,
    authorAvatarPreset: actor.avatarPreset,
    authorRankCode: actor.rankCode,
    isCoach: actor.isCoach,
    content: clean,
    createdAt: new Date().toISOString(),
    likes: 0,
    likedByUser: false,
  };

  return {
    ...state,
    communityPosts: state.communityPosts.map((p) =>
      p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p
    ),
  };
}

export function deleteCommentState(
  state: AppState,
  postId: string,
  commentId: string
): AppState {
  const post = state.communityPosts.find((p) => p.id === postId);
  const comment = post?.comments.find((c) => c.id === commentId);
  if (!post || !comment) return state;

  const isOwnComment = comment.authorId === USER_SELF_ID && !state.isCoachAdminView;
  if (!state.isCoachAdminView && !isOwnComment) return state;

  return {
    ...state,
    communityPosts: state.communityPosts.map((p) =>
      p.id === postId
        ? { ...p, comments: p.comments.filter((c) => c.id !== commentId) }
        : p
    ),
    moderationLog: state.isCoachAdminView
      ? [
          makeLog(
            'delete_comment',
            comment.authorName,
            `Commentaire supprimé : « ${comment.content.slice(0, 40)} »`
          ),
          ...state.moderationLog,
        ]
      : state.moderationLog,
  };
}

export function toggleLikeCommentState(
  state: AppState,
  postId: string,
  commentId: string
): AppState {
  return {
    ...state,
    communityPosts: state.communityPosts.map((p) =>
      p.id !== postId
        ? p
        : {
            ...p,
            comments: p.comments.map((c) => {
              if (c.id !== commentId) return c;
              const liked = !c.likedByUser;
              return {
                ...c,
                likedByUser: liked,
                likes: Math.max(0, c.likes + (liked ? 1 : -1)),
              };
            }),
          }
    ),
  };
}

export function muteMemberState(
  state: AppState,
  memberId: string,
  duration: MuteDuration,
  reason?: string
): AppState {
  if (!state.isCoachAdminView || memberId === COACH_ID) return state;

  const now = Date.now();
  const mutedUntil =
    duration === 'permanent'
      ? 'permanent'
      : duration === '24h'
      ? new Date(now + 24 * 3600000).toISOString()
      : new Date(now + 7 * 24 * 3600000).toISOString();

  const durationLabel =
    duration === 'permanent' ? 'Définitif' : duration === '24h' ? '24 heures' : '7 jours';
  const cleanReason = reason?.trim() || 'Non-respect des règles du Club';

  if (memberId === USER_SELF_ID) {
    return {
      ...state,
      profile: {
        ...state.profile,
        isMuted: true,
        mutedUntil,
        muteReason: cleanReason,
      },
      moderationLog: [
        makeLog('mute', state.profile.name, `Écriture bloquée (${durationLabel})`, cleanReason),
        ...state.moderationLog,
      ],
    };
  }

  const member = state.squad.find((m) => m.id === memberId);
  if (!member || member.isCoach) return state;

  return {
    ...state,
    squad: state.squad.map((m) =>
      m.id === memberId
        ? { ...m, isMuted: true, mutedUntil, muteReason: cleanReason }
        : m
    ),
    moderationLog: [
      makeLog('mute', member.name, `Écriture bloquée (${durationLabel})`, cleanReason),
      ...state.moderationLog,
    ],
  };
}

export function unmuteMemberState(state: AppState, memberId: string): AppState {
  if (!state.isCoachAdminView) return state;

  if (memberId === USER_SELF_ID) {
    return {
      ...state,
      profile: {
        ...state.profile,
        isMuted: false,
        mutedUntil: null,
        muteReason: undefined,
      },
      moderationLog: [
        makeLog('unmute', state.profile.name, 'Droit d’écriture rétabli'),
        ...state.moderationLog,
      ],
    };
  }

  const member = state.squad.find((m) => m.id === memberId);
  if (!member) return state;

  return {
    ...state,
    squad: state.squad.map((m) =>
      m.id === memberId
        ? { ...m, isMuted: false, mutedUntil: null, muteReason: undefined }
        : m
    ),
    moderationLog: [
      makeLog('unmute', member.name, 'Droit d’écriture rétabli'),
      ...state.moderationLog,
    ],
  };
}

export function banMemberState(
  state: AppState,
  memberId: string,
  reason?: string,
  purgeContent = false
): AppState {
  if (!state.isCoachAdminView || memberId === COACH_ID) return state;
  const cleanReason = reason?.trim() || 'Retiré par Coach ZE';
  const nowIso = new Date().toISOString();

  const filterPosts = (posts: CommunityPost[]): CommunityPost[] =>
    purgeContent
      ? posts
          .filter((p) => p.authorId !== memberId)
          .map((p) => ({
            ...p,
            comments: p.comments.filter((c) => c.authorId !== memberId),
          }))
      : posts;

  if (memberId === USER_SELF_ID) {
    return {
      ...state,
      profile: {
        ...state.profile,
        isBanned: true,
        banReason: cleanReason,
        bannedAt: nowIso,
      },
      communityPosts: filterPosts(state.communityPosts),
      moderationLog: [
        makeLog(
          'ban',
          state.profile.name,
          purgeContent ? 'Retiré du Club + messages supprimés' : 'Retiré de la communauté',
          cleanReason
        ),
        ...state.moderationLog,
      ],
    };
  }

  const member = state.squad.find((m) => m.id === memberId);
  if (!member || member.isCoach) return state;

  return {
    ...state,
    squad: state.squad.map((m) =>
      m.id === memberId
        ? { ...m, isBanned: true, banReason: cleanReason, bannedAt: nowIso }
        : m
    ),
    communityPosts: filterPosts(state.communityPosts),
    moderationLog: [
      makeLog(
        'ban',
        member.name,
        purgeContent ? 'Retiré du Club + messages supprimés' : 'Retiré de la communauté',
        cleanReason
      ),
      ...state.moderationLog,
    ],
  };
}

export function unbanMemberState(state: AppState, memberId: string): AppState {
  if (!state.isCoachAdminView) return state;

  if (memberId === USER_SELF_ID) {
    return {
      ...state,
      profile: {
        ...state.profile,
        isBanned: false,
        banReason: undefined,
        bannedAt: undefined,
      },
      moderationLog: [
        makeLog('unban', state.profile.name, 'Réintégré dans la communauté'),
        ...state.moderationLog,
      ],
    };
  }

  const member = state.squad.find((m) => m.id === memberId);
  if (!member) return state;

  return {
    ...state,
    squad: state.squad.map((m) =>
      m.id === memberId
        ? { ...m, isBanned: false, banReason: undefined, bannedAt: undefined }
        : m
    ),
    moderationLog: [
      makeLog('unban', member.name, 'Réintégré dans la communauté'),
      ...state.moderationLog,
    ],
  };
}

export function updateCommunitySettingsState(
  state: AppState,
  patch: Partial<CommunitySettings>
): AppState {
  if (!state.isCoachAdminView) return state;
  const next: CommunitySettings = { ...state.communitySettings, ...patch };
  const details: string[] = [];
  if (typeof patch.coachOnlyMode === 'boolean') {
    details.push(
      patch.coachOnlyMode
        ? 'Mode Annonces Coach seul activé'
        : 'Publications membres réouvertes'
    );
  }
  if (typeof patch.allowCommentsGlobally === 'boolean') {
    details.push(
      patch.allowCommentsGlobally ? 'Commentaires activés' : 'Commentaires suspendus'
    );
  }
  if (typeof patch.slowModeSec === 'number') {
    details.push(
      patch.slowModeSec > 0 ? `Mode lent (${patch.slowModeSec}s)` : 'Mode lent désactivé'
    );
  }

  return {
    ...state,
    communitySettings: next,
    moderationLog:
      details.length > 0
        ? [makeLog('settings_update', 'Règles du Club', details.join(' • ')), ...state.moderationLog]
        : state.moderationLog,
  };
}
