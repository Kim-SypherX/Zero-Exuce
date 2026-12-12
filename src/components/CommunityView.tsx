import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  MessageCircle,
  Heart,
  Pin,
  Lock,
  Unlock,
  Trash2,
  MoreHorizontal,
  Send,
  ImagePlus,
  Dumbbell,
  X,
  UserX,
  UserCheck,
  MessageSquareOff,
  MessageSquare,
  Users,
  Search,
  Clock,
  Check,
  Sparkles,
  Flame,
  Ban,
  Megaphone,
} from 'lucide-react';
import {
  AppState,
  CommunityChannel,
  CommunityPost,
  CommunitySettings,
  ModerationActionType,
  RankCode,
} from '../types';
import {
  COACH_AVATAR_URL,
  COACH_ID,
  COACH_NAME,
  MuteDuration,
  USER_SELF_ID,
  canCurrentActorComment,
  canCurrentActorPost,
  formatMuteRemainingFr,
  formatRelativeTimeFr,
  getMemberRestriction,
  isMemberCurrentlyMuted,
} from '../engine/communityEngine';
import { getEffectiveRankDays, getStreakRank } from '../engine/trainingEngine';
import { computeAscensionGateStatus } from '../engine/ascensionQuests';
import { AthleteAvatar } from './AthleteAvatar';
import { RankBadgeSvg } from './RankBadgeSvg';
import { playSetCompleteCue, vibrate } from '../utils/audio';

interface CommunityViewProps {
  state: AppState;
  portalCoachMode?: boolean;
  onToggleCoachAdmin: (enabled: boolean) => void;
  onCreatePost: (input: {
    content: string;
    channel: CommunityChannel;
    imageUrl?: string;
    workoutTag?: string;
    pinImmediately?: boolean;
  }) => void;
  onDeletePost: (postId: string) => void;
  onTogglePinPost: (postId: string) => void;
  onToggleLockComments: (postId: string) => void;
  onToggleLikePost: (postId: string) => void;
  onAddComment: (postId: string, content: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onToggleLikeComment: (postId: string, commentId: string) => void;
  onMuteMember: (memberId: string, duration: MuteDuration, reason?: string) => void;
  onUnmuteMember: (memberId: string) => void;
  onBanMember: (memberId: string, reason?: string, purgeContent?: boolean) => void;
  onUnbanMember: (memberId: string) => void;
  onUpdateSettings: (patch: Partial<CommunitySettings>) => void;
}

const CHANNEL_META: Record<
  CommunityChannel,
  { label: string; short: string; pillClass: string }
> = {
  coach: {
    label: 'Annonce Coach',
    short: 'Coach',
    pillClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  },
  wins: {
    label: 'Séances & PR',
    short: 'Séances & PR',
    pillClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  },
  technique: {
    label: 'Technique',
    short: 'Technique',
    pillClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  },
  general: {
    label: 'Général',
    short: 'Général',
    pillClass: 'bg-zinc-800/80 text-zinc-300 border-zinc-700/80',
  },
};

const MUTE_REASONS = [
  'Spam ou hors-sujet',
  'Manque de respect',
  'Langage inapproprié',
  'Publicité non autorisée',
];

const BAN_REASONS = [
  'Comportement contraire aux valeurs',
  'Spam répété',
  'Propos irrespectueux',
  'Retrait administratif',
];

interface SanctionTarget {
  mode: 'mute' | 'ban';
  memberId: string;
  memberName: string;
  avatarUrl?: string;
  avatarPreset: string;
  rankCode: RankCode;
}

interface UnifiedMember {
  id: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  avatarPreset: string;
  consecutiveDays: number;
  rankCode: RankCode;
  statusNote: string;
  isCoach: boolean;
  isUser: boolean;
  isMuted: boolean;
  mutedUntil?: string | null;
  muteReason?: string;
  isBanned: boolean;
  banReason?: string;
}

function moderationActionLabel(action: ModerationActionType): string {
  switch (action) {
    case 'mute':
      return 'Écriture bloquée';
    case 'unmute':
      return 'Silence levé';
    case 'ban':
      return 'Membre retiré';
    case 'unban':
      return 'Membre réintégré';
    case 'delete_post':
      return 'Post supprimé';
    case 'delete_comment':
      return 'Commentaire supprimé';
    case 'pin_post':
      return 'Annonce épinglée';
    case 'unpin_post':
      return 'Annonce désépinglée';
    case 'lock_comments':
      return 'Commentaires verrouillés';
    case 'unlock_comments':
      return 'Commentaires ouverts';
    case 'settings_update':
      return 'Règles modifiées';
  }
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  state,
  portalCoachMode = false,
  onToggleCoachAdmin,
  onCreatePost,
  onDeletePost,
  onTogglePinPost,
  onToggleLockComments,
  onToggleLikePost,
  onAddComment,
  onDeleteComment,
  onToggleLikeComment,
  onMuteMember,
  onUnmuteMember,
  onBanMember,
  onUnbanMember,
  onUpdateSettings,
}) => {
  const isCoach = portalCoachMode && state.isCoachAdminView;
  const [subTab, setSubTab] = useState<'feed' | 'members' | 'moderation'>('feed');
  const [channelFilter, setChannelFilter] = useState<'all' | CommunityChannel>('all');
  const [toast, setToast] = useState<string | null>(null);

  // Composer state
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [draftChannel, setDraftChannel] = useState<CommunityChannel>('general');
  const [draftImage, setDraftImage] = useState<string | undefined>(undefined);
  const [attachLatestWorkout, setAttachLatestWorkout] = useState(false);
  const [pinOnPublish, setPinOnPublish] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Post menu & Comments drawer state
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);
  const [commentsPostId, setCommentsPostId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');

  // Members search & filter
  const [memberSearch, setMemberSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<'active' | 'sanctioned'>('active');

  // Sanction modal (mute / ban)
  const [sanctionTarget, setSanctionTarget] = useState<SanctionTarget | null>(null);
  const [muteDuration, setMuteDuration] = useState<MuteDuration>('24h');
  const [sanctionReason, setSanctionReason] = useState('');
  const [purgeOnBan, setPurgeOnBan] = useState(true);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const consecutiveDays = useMemo(
    () => getEffectiveRankDays(state.profile, state.workouts, state.restDays),
    [state.profile, state.workouts, state.restDays]
  );
  const userRank = useMemo(() => {
    const g = computeAscensionGateStatus(
      consecutiveDays,
      state.rankDiscipline,
      state.ascensionTrials
    );
    return {
      current: g.effectiveTier,
      next: g.nextTier,
    };
  }, [consecutiveDays, state.rankDiscipline, state.ascensionTrials]);

  const latestWorkoutTag = useMemo(() => {
    const last = state.workouts[state.workouts.length - 1];
    if (!last) return null;
    return `${last.name} • ${last.totalVolumeKg.toLocaleString('fr-FR')} kg`;
  }, [state.workouts]);

  // Live clock tick only while slow-mode cooldown is active
  const [nowMs, setNowMs] = useState(() => Date.now());

  const selfRestriction = useMemo(
    () => getMemberRestriction(state, USER_SELF_ID, nowMs),
    [state, nowMs]
  );

  const postPermission = useMemo(() => canCurrentActorPost(state, nowMs), [state, nowMs]);

  useEffect(() => {
    if (postPermission.code !== 'slow_mode' && state.communitySettings.slowModeSec <= 0) {
      return;
    }
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [postPermission.code, state.communitySettings.slowModeSec]);

  // Unified member directory (Coach + Squad + current user Alex)
  const allMembers = useMemo<UnifiedMember[]>(() => {
    const selfRow: UnifiedMember = {
      id: USER_SELF_ID,
      name: state.profile.name,
      handle: state.profile.handle,
      avatarUrl: state.profile.avatarUrl,
      avatarPreset: state.profile.avatarPreset ?? 'alex',
      consecutiveDays,
      rankCode: userRank.current.code,
      statusNote: `Objectif ${userRank.next ? `Rang ${userRank.next.code}` : 'Rang S PRIME'}`,
      isCoach: false,
      isUser: true,
      isMuted: isMemberCurrentlyMuted(state.profile),
      mutedUntil: state.profile.mutedUntil,
      muteReason: state.profile.muteReason,
      isBanned: !!state.profile.isBanned,
      banReason: state.profile.banReason,
    };

    const squadRows: UnifiedMember[] = state.squad.map((m) => ({
      id: m.id,
      name: m.name,
      handle: m.handle,
      avatarUrl: m.avatarUrl,
      avatarPreset: m.avatarPreset,
      consecutiveDays: m.consecutiveDays,
      rankCode: getStreakRank(m.consecutiveDays).current.code,
      statusNote: m.statusNote,
      isCoach: !!m.isCoach,
      isUser: false,
      isMuted: isMemberCurrentlyMuted(m),
      mutedUntil: m.mutedUntil,
      muteReason: m.muteReason,
      isBanned: !!m.isBanned,
      banReason: m.banReason,
    }));

    return [selfRow, ...squadRows].sort((a, b) => {
      if (a.isCoach && !b.isCoach) return -1;
      if (!a.isCoach && b.isCoach) return 1;
      return b.consecutiveDays - a.consecutiveDays;
    });
  }, [state.squad, state.profile, consecutiveDays, userRank]);

  const activeSanctionsCount = useMemo(
    () => allMembers.filter((m) => !m.isCoach && (m.isMuted || m.isBanned)).length,
    [allMembers]
  );

  const visiblePosts = useMemo(() => {
    const filtered = state.communityPosts.filter((p) =>
      channelFilter === 'all' ? true : p.channel === channelFilter
    );
    return [...filtered].sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [state.communityPosts, channelFilter]);

  const activeCommentsPost = useMemo(
    () => state.communityPosts.find((p) => p.id === commentsPostId) ?? null,
    [state.communityPosts, commentsPostId]
  );

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return allMembers.filter((m) => {
      if (!isCoach && m.isBanned) return false;
      if (isCoach && memberFilter === 'sanctioned' && !m.isMuted && !m.isBanned) {
        return false;
      }
      if (isCoach && memberFilter === 'active' && m.isBanned) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.handle.toLowerCase().includes(q) ||
        m.rankCode.toLowerCase().includes(q)
      );
    });
  }, [allMembers, isCoach, memberFilter, memberSearch]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxW = 720;
        const scale = Math.min(1, maxW / Math.max(1, img.width));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setDraftImage(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setDraftImage(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmitPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim() || !postPermission.allowed) return;
    onCreatePost({
      content: draftText,
      channel: isCoach ? draftChannel : draftChannel === 'coach' ? 'general' : draftChannel,
      imageUrl: draftImage,
      workoutTag: attachLatestWorkout && latestWorkoutTag ? latestWorkoutTag : undefined,
      pinImmediately: isCoach && pinOnPublish,
    });
    playSetCompleteCue();
    setNowMs(Date.now());
    setDraftText('');
    setDraftImage(undefined);
    setAttachLatestWorkout(false);
    setPinOnPublish(false);
    setComposerExpanded(false);
    showToast(isCoach ? 'Message officiel Coach publié !' : 'Publication envoyée au Club !');
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCommentsPost || !commentInput.trim()) return;
    const check = canCurrentActorComment(state, activeCommentsPost);
    if (!check.allowed) return;
    onAddComment(activeCommentsPost.id, commentInput);
    playSetCompleteCue();
    setNowMs(Date.now());
    setCommentInput('');
  };

  const openSanctionModal = (
    mode: 'mute' | 'ban',
    memberId: string,
    memberName: string,
    avatarPreset: string,
    rankCode: RankCode,
    avatarUrl?: string
  ) => {
    if (memberId === COACH_ID) return;
    setOpenMenuPostId(null);
    setSanctionTarget({ mode, memberId, memberName, avatarPreset, rankCode, avatarUrl });
    setMuteDuration('24h');
    setSanctionReason(mode === 'mute' ? MUTE_REASONS[0] : BAN_REASONS[0]);
    setPurgeOnBan(true);
  };

  const handleConfirmSanction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sanctionTarget) return;
    vibrate(25);
    if (sanctionTarget.mode === 'mute') {
      onMuteMember(sanctionTarget.memberId, muteDuration, sanctionReason);
      showToast(`Écriture bloquée pour ${sanctionTarget.memberName}`);
    } else {
      onBanMember(sanctionTarget.memberId, sanctionReason, purgeOnBan);
      if (activeCommentsPost && purgeOnBan && activeCommentsPost.authorId === sanctionTarget.memberId) {
        setCommentsPostId(null);
      }
      showToast(`${sanctionTarget.memberName} a été retiré de la communauté`);
    }
    setSanctionTarget(null);
  };

  const handleSwitchCoachMode = (nextCoach: boolean) => {
    if (!portalCoachMode) return;
    onToggleCoachAdmin(nextCoach);
    if (!nextCoach && subTab === 'moderation') {
      setSubTab('feed');
    }
    setOpenMenuPostId(null);
  };

  const effectiveTab = !isCoach && subTab === 'moderation' ? 'feed' : subTab;

  return (
    <div className="space-y-4 pb-6">
      {/* Subtle Live Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs shadow-2xl flex items-center gap-1.5 animate-pop-in max-w-[90vw] truncate">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}

      {/* 1. COMPACT IDENTITY & STATUS HEADER (No admin switcher exposed on public athlete app) */}
      <section
        className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition ${
          isCoach
            ? 'bg-gradient-to-r from-amber-500/18 via-[#151418] to-[#111115] border-amber-500/45'
            : 'bg-[#111115] border-zinc-800/90'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AthleteAvatar
            name={isCoach ? COACH_NAME : state.profile.name}
            avatarUrl={isCoach ? COACH_AVATAR_URL : state.profile.avatarUrl}
            avatarPreset={isCoach ? 'coach' : state.profile.avatarPreset}
            rankCode={isCoach ? 'S PRIME' : userRank.current.code}
            size="sm"
            pulseRing={isCoach}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-extrabold text-white truncate">
                {isCoach ? COACH_NAME : state.profile.name}
              </p>
              {isCoach ? (
                <span className="px-1.5 py-[1px] rounded bg-amber-500 text-zinc-950 text-[9px] font-black uppercase flex items-center gap-0.5 shrink-0">
                  <ShieldCheck className="w-2.5 h-2.5" /> Modération Coach
                </span>
              ) : (
                <span className="text-[10px] font-bold text-zinc-500 truncate">
                  Club ZERO EXCUSE
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-400 truncate">
              {isCoach
                ? 'Tous les droits actifs : muter, retirer, épingler, verrouiller'
                : selfRestriction.isBanned
                ? 'Accès communauté suspendu'
                : selfRestriction.isMuted
                ? `Lecture seule (${formatMuteRemainingFr(selfRestriction.mutedUntil)})`
                : `${allMembers.filter((m) => !m.isBanned).length} membres actifs`}
            </p>
          </div>
        </div>

        {!isCoach && (
          <span className="px-2.5 py-1 rounded-full bg-zinc-950 border border-zinc-800 text-[10px] font-extrabold text-amber-400 shrink-0">
            Rang {userRank.current.code}
          </span>
        )}
      </section>

      {/* IF CURRENT ATHLETE IS BANNED (and not acting as Coach) */}
      {!isCoach && selfRestriction.isBanned ? (
        <section className="rounded-3xl bg-[#111115] border border-rose-500/40 p-6 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 mx-auto flex items-center justify-center">
            <UserX className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-extrabold uppercase text-white">
              Accès retiré par le Coach
            </h2>
            <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
              Coach ZE t’a retiré de la communauté ZERO EXCUSE. Tes séances et ton suivi personnel restent accessibles.
            </p>
            {selfRestriction.banReason && (
              <p className="inline-block mt-2 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] font-bold text-rose-300">
                Motif : {selfRestriction.banReason}
              </p>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* 2. CLEAN SEGMENTED SUB-TABS */}
          <div
            className={`grid p-1 rounded-2xl bg-zinc-900 border border-zinc-800 ${
              isCoach ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            <button
              onClick={() => setSubTab('feed')}
              className={`py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition flex items-center justify-center gap-1.5 ${
                effectiveTab === 'feed'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" /> Échanges
            </button>
            <button
              onClick={() => setSubTab('members')}
              className={`py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition flex items-center justify-center gap-1.5 ${
                effectiveTab === 'members'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Membres
            </button>
            {isCoach && (
              <button
                onClick={() => setSubTab('moderation')}
                className={`py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition flex items-center justify-center gap-1.5 ${
                  effectiveTab === 'moderation'
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Modération</span>
                {activeSanctionsCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[9px] font-black leading-none ${
                      effectiveTab === 'moderation'
                        ? 'bg-zinc-950 text-amber-400'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {activeSanctionsCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* ============================================================== */}
          {/* TAB 1: ÉCHANGES (FEED + COMPOSER)                              */}
          {/* ============================================================== */}
          {effectiveTab === 'feed' && (
            <div className="space-y-4">
              {/* Compact Channel Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'Tout' },
                    { id: 'coach', label: 'Coach' },
                    { id: 'wins', label: 'Séances & PR' },
                    { id: 'technique', label: 'Technique' },
                    { id: 'general', label: 'Général' },
                  ] as const
                ).map((ch) => {
                  const active = channelFilter === ch.id;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => setChannelFilter(ch.id)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold uppercase border shrink-0 transition ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 text-amber-300'
                          : 'bg-[#121216] border-zinc-800/90 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {ch.label}
                    </button>
                  );
                })}
              </div>

              {/* Global Coach-Only Banner (informational for Coach, locking for Members) */}
              {state.communitySettings.coachOnlyMode && (
                <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 font-bold text-amber-300">
                    <Megaphone className="w-4 h-4 shrink-0" />
                    Mode Annonces Coach actif — seul Coach ZE publie
                  </span>
                  {isCoach && (
                    <button
                      onClick={() => onUpdateSettings({ coachOnlyMode: false })}
                      className="text-[11px] font-extrabold uppercase text-white underline shrink-0"
                    >
                      Réouvrir
                    </button>
                  )}
                </div>
              )}

              {/* POST COMPOSER OR RESTRICTION NOTICE */}
              {!postPermission.allowed ? (
                <div className="rounded-2xl bg-[#111115] border border-rose-500/35 px-4 py-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-400 flex items-center justify-center shrink-0">
                    {postPermission.code === 'muted' ? (
                      <MessageSquareOff className="w-4 h-4" />
                    ) : postPermission.code === 'slow_mode' ? (
                      <Clock className="w-4 h-4 text-sky-400" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white">
                      {postPermission.code === 'muted'
                        ? 'Publication bloquée par le Coach'
                        : postPermission.code === 'slow_mode'
                        ? 'Mode lent actif'
                        : 'Canal en lecture seule'}
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                      {postPermission.reason}
                    </p>
                  </div>
                </div>
              ) : !composerExpanded ? (
                <button
                  onClick={() => {
                    if (isCoach) setDraftChannel('coach');
                    setComposerExpanded(true);
                  }}
                  className="w-full rounded-2xl bg-[#111115] border border-zinc-800/90 hover:border-amber-500/40 px-3.5 py-3 flex items-center gap-3 text-left transition"
                >
                  <AthleteAvatar
                    name={isCoach ? COACH_NAME : state.profile.name}
                    avatarUrl={isCoach ? COACH_AVATAR_URL : state.profile.avatarUrl}
                    avatarPreset={isCoach ? 'coach' : state.profile.avatarPreset}
                    rankCode={isCoach ? 'S PRIME' : userRank.current.code}
                    size="xs"
                  />
                  <span className="flex-1 text-xs text-zinc-400 truncate">
                    {isCoach
                      ? 'Publier une annonce officielle ou un conseil Coach...'
                      : 'Partager un PR, une séance ou poser une question...'}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-amber-500 text-zinc-950 text-[11px] font-extrabold uppercase shrink-0">
                    Écrire
                  </span>
                </button>
              ) : (
                <form
                  onSubmit={handleSubmitPost}
                  className="rounded-3xl bg-[#111115] border border-amber-500/40 p-4 space-y-3 animate-pop-in"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AthleteAvatar
                        name={isCoach ? COACH_NAME : state.profile.name}
                        avatarUrl={isCoach ? COACH_AVATAR_URL : state.profile.avatarUrl}
                        avatarPreset={isCoach ? 'coach' : state.profile.avatarPreset}
                        rankCode={isCoach ? 'S PRIME' : userRank.current.code}
                        size="xs"
                      />
                      <span className="text-xs font-extrabold text-white">
                        {isCoach ? `${COACH_NAME} • Officiel` : state.profile.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setComposerExpanded(false)}
                      className="w-7 h-7 rounded-full bg-zinc-900 text-zinc-400 flex items-center justify-center"
                      aria-label="Fermer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Channel Selector */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {(isCoach
                      ? (['coach', 'general', 'wins', 'technique'] as CommunityChannel[])
                      : (['general', 'wins', 'technique'] as CommunityChannel[])
                    ).map((ch) => (
                      <button
                        type="button"
                        key={ch}
                        onClick={() => setDraftChannel(ch)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border shrink-0 transition ${
                          draftChannel === ch
                            ? 'bg-amber-500 text-zinc-950 border-amber-400'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                        }`}
                      >
                        {CHANNEL_META[ch].short}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={3}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    placeholder={
                      isCoach
                        ? 'Ton message au Club ZERO EXCUSE...'
                        : 'Partage ta victoire du jour, ta routine ou ta question...'
                    }
                    className="w-full rounded-2xl bg-zinc-950 border border-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 resize-none"
                    autoFocus
                  />

                  {draftImage && (
                    <div className="relative rounded-2xl overflow-hidden border border-zinc-800">
                      <img
                        src={draftImage}
                        alt="Aperçu"
                        className="w-full max-h-48 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setDraftImage(undefined)}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/80 text-white flex items-center justify-center"
                        aria-label="Retirer la photo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {attachLatestWorkout && latestWorkoutTag && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-[11px] font-bold text-amber-300">
                      <Dumbbell className="w-3.5 h-3.5" />
                      <span>{latestWorkoutTag}</span>
                      <button
                        type="button"
                        onClick={() => setAttachLatestWorkout(false)}
                        className="ml-1 text-amber-200 hover:text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoSelect}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-bold text-zinc-300 hover:text-amber-400 flex items-center gap-1"
                      >
                        <ImagePlus className="w-3.5 h-3.5" /> Photo
                      </button>
                      {latestWorkoutTag && (
                        <button
                          type="button"
                          onClick={() => setAttachLatestWorkout((v) => !v)}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition ${
                            attachLatestWorkout
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-amber-400'
                          }`}
                        >
                          <Dumbbell className="w-3.5 h-3.5" /> Dernière séance
                        </button>
                      )}
                      {isCoach && (
                        <button
                          type="button"
                          onClick={() => setPinOnPublish((v) => !v)}
                          className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition ${
                            pinOnPublish
                              ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-amber-400'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" /> Épingler
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={!draftText.trim()}
                      className="px-4 py-2 rounded-full bg-amber-500 disabled:opacity-40 text-zinc-950 text-xs font-extrabold uppercase flex items-center gap-1.5 shrink-0 active:scale-95 transition"
                    >
                      <Send className="w-3.5 h-3.5" /> Publier
                    </button>
                  </div>
                </form>
              )}

              {/* FEED POSTS LIST */}
              {visiblePosts.length === 0 ? (
                <div className="rounded-3xl bg-[#111115] border border-zinc-800 p-8 text-center space-y-2">
                  <MessageCircle className="w-8 h-8 text-zinc-600 mx-auto" />
                  <p className="text-sm font-bold text-zinc-300">
                    Aucune publication dans cette catégorie
                  </p>
                  <p className="text-xs text-zinc-500">
                    Lance la discussion avec le Club ZERO EXCUSE.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {visiblePosts.map((post) => {
                    const authorRestriction = getMemberRestriction(state, post.authorId);
                    const canManagePost = isCoach || post.authorId === USER_SELF_ID;
                    const chMeta = CHANNEL_META[post.channel];
                    const menuOpen = openMenuPostId === post.id;
                    const previewComment =
                      [...post.comments].reverse().find((c) => c.isCoach) ??
                      post.comments[post.comments.length - 1];

                    return (
                      <article
                        key={post.id}
                        className={`rounded-3xl bg-[#111115] border overflow-hidden transition ${
                          post.isPinned
                            ? 'border-amber-500/45'
                            : 'border-zinc-800/90'
                        }`}
                      >
                        {/* Pinned Ribbon */}
                        {post.isPinned && (
                          <div className="px-4 py-1.5 bg-amber-500/12 border-b border-amber-500/25 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                            <span className="flex items-center gap-1.5">
                              <Pin className="w-3 h-3" /> Épinglé par Coach ZE
                            </span>
                            {post.commentsLocked && (
                              <span className="flex items-center gap-1 text-zinc-400">
                                <Lock className="w-3 h-3" /> Verrouillé
                              </span>
                            )}
                          </div>
                        )}

                        <div className="p-4 space-y-3">
                          {/* Author Header */}
                          <div className="flex items-start justify-between gap-2 relative">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <AthleteAvatar
                                name={post.authorName}
                                avatarUrl={
                                  post.authorId === USER_SELF_ID
                                    ? state.profile.avatarUrl
                                    : post.authorAvatarUrl
                                }
                                avatarPreset={
                                  post.authorId === USER_SELF_ID
                                    ? state.profile.avatarPreset
                                    : post.authorAvatarPreset
                                }
                                rankCode={post.authorRankCode}
                                size="sm"
                                pulseRing={post.isCoach}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-sm font-extrabold text-white truncate">
                                    {post.authorId === USER_SELF_ID
                                      ? `${state.profile.name} (Toi)`
                                      : post.authorName}
                                  </span>
                                  {post.isCoach ? (
                                    <span className="px-1.5 py-[1px] rounded bg-amber-500 text-zinc-950 text-[9px] font-black uppercase flex items-center gap-0.5">
                                      <ShieldCheck className="w-2.5 h-2.5" /> Coach
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded-full bg-zinc-950 border border-zinc-800 text-[10px] font-extrabold text-zinc-300">
                                      <RankBadgeSvg
                                        code={post.authorRankCode}
                                        size="xs"
                                        showLevelDots={false}
                                        className="!w-3.5 !h-3.5"
                                      />
                                      {post.authorRankCode}
                                    </span>
                                  )}
                                  {isCoach && authorRestriction.isMuted && !authorRestriction.isBanned && (
                                    <span className="px-1.5 py-[1px] rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold uppercase">
                                      Muté
                                    </span>
                                  )}
                                  {isCoach && authorRestriction.isBanned && (
                                    <span className="px-1.5 py-[1px] rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold uppercase">
                                      Retiré
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5 text-[11px] text-zinc-500">
                                  <span>{formatRelativeTimeFr(post.createdAt)}</span>
                                  <span>•</span>
                                  <span
                                    className={`px-1.5 py-[1px] rounded-full border text-[9px] font-bold uppercase ${chMeta.pillClass}`}
                                  >
                                    {chMeta.short}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {canManagePost && (
                              <div className="relative">
                                <button
                                  onClick={() =>
                                    setOpenMenuPostId(menuOpen ? null : post.id)
                                  }
                                  className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${
                                    isCoach
                                      ? 'bg-zinc-900 border-amber-500/30 text-amber-400 hover:bg-zinc-800'
                                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                                  }`}
                                  aria-label="Actions de modération"
                                >
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>

                                {menuOpen && (
                                  <>
                                    <div
                                      className="fixed inset-0 z-20"
                                      onClick={() => setOpenMenuPostId(null)}
                                    />
                                    <div className="absolute right-0 top-9 z-30 w-56 rounded-2xl bg-[#16161C] border border-zinc-700/90 shadow-2xl p-1.5 space-y-0.5 animate-pop-in">
                                    {isCoach && (
                                      <>
                                        <button
                                          onClick={() => {
                                            onTogglePinPost(post.id);
                                            setOpenMenuPostId(null);
                                            showToast(
                                              post.isPinned
                                                ? 'Publication désépinglée'
                                                : 'Publication épinglée en tête'
                                            );
                                          }}
                                          className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-zinc-200 hover:bg-zinc-800 flex items-center gap-2"
                                        >
                                          <Pin className="w-3.5 h-3.5 text-amber-400" />
                                          {post.isPinned ? 'Désépingler' : 'Épingler en tête'}
                                        </button>
                                        <button
                                          onClick={() => {
                                            onToggleLockComments(post.id);
                                            setOpenMenuPostId(null);
                                            showToast(
                                              post.commentsLocked
                                                ? 'Commentaires réouverts'
                                                : 'Commentaires verrouillés'
                                            );
                                          }}
                                          className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-zinc-200 hover:bg-zinc-800 flex items-center gap-2"
                                        >
                                          {post.commentsLocked ? (
                                            <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                                          ) : (
                                            <Lock className="w-3.5 h-3.5 text-amber-400" />
                                          )}
                                          {post.commentsLocked
                                            ? 'Ouvrir commentaires'
                                            : 'Verrouiller commentaires'}
                                        </button>
                                      </>
                                    )}

                                    <button
                                      onClick={() => {
                                        onDeletePost(post.id);
                                        setOpenMenuPostId(null);
                                        showToast('Publication supprimée');
                                      }}
                                      className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-rose-400 hover:bg-rose-500/15 flex items-center gap-2"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      Supprimer la publication
                                    </button>

                                    {isCoach && !post.isCoach && (
                                      <>
                                        <div className="my-1 border-t border-zinc-800" />
                                        {authorRestriction.isMuted ? (
                                          <button
                                            onClick={() => {
                                              onUnmuteMember(post.authorId);
                                              setOpenMenuPostId(null);
                                              showToast(
                                                `Droit d’écriture rétabli pour ${post.authorName}`
                                              );
                                            }}
                                            className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-emerald-400 hover:bg-emerald-500/15 flex items-center gap-2"
                                          >
                                            <MessageSquare className="w-3.5 h-3.5" />
                                            Autoriser à écrire
                                          </button>
                                        ) : (
                                          <button
                                            onClick={() =>
                                              openSanctionModal(
                                                'mute',
                                                post.authorId,
                                                post.authorName,
                                                post.authorAvatarPreset,
                                                post.authorRankCode,
                                                post.authorAvatarUrl
                                              )
                                            }
                                            className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-amber-300 hover:bg-amber-500/15 flex items-center gap-2"
                                          >
                                            <MessageSquareOff className="w-3.5 h-3.5" />
                                            Empêcher d’écrire
                                          </button>
                                        )}

                                        {!authorRestriction.isBanned && (
                                          <button
                                            onClick={() =>
                                              openSanctionModal(
                                                'ban',
                                                post.authorId,
                                                post.authorName,
                                                post.authorAvatarPreset,
                                                post.authorRankCode,
                                                post.authorAvatarUrl
                                              )
                                            }
                                            className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold text-rose-400 hover:bg-rose-500/15 flex items-center gap-2"
                                          >
                                            <UserX className="w-3.5 h-3.5" />
                                            Retirer de la communauté
                                          </button>
                                        )}
                                      </>
                                    )}
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Post Body */}
                          <p className="text-[13.5px] leading-relaxed text-zinc-100 whitespace-pre-line">
                            {post.content}
                          </p>

                          {/* Optional Workout Tag */}
                          {post.workoutTag && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-950 border border-zinc-800 text-[11px] font-bold text-amber-300">
                              <Dumbbell className="w-3 h-3 text-amber-400" />
                              <span>{post.workoutTag}</span>
                            </div>
                          )}

                          {/* Optional Image */}
                          {post.imageUrl && (
                            <div className="rounded-2xl overflow-hidden border border-zinc-800/80 bg-zinc-950">
                              <img
                                src={post.imageUrl}
                                alt="Partage communauté"
                                className="w-full max-h-64 object-cover object-top"
                              />
                            </div>
                          )}

                          {/* Action Row */}
                          <div className="pt-1 flex items-center justify-between gap-2 border-t border-zinc-800/70">
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => {
                                  vibrate(10);
                                  onToggleLikePost(post.id);
                                }}
                                className={`px-3 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition active:scale-95 ${
                                  post.likedByUser
                                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                                    : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-white'
                                }`}
                              >
                                <Heart
                                  className={`w-3.5 h-3.5 ${
                                    post.likedByUser ? 'fill-rose-400' : ''
                                  }`}
                                />
                                <span>{post.likes}</span>
                              </button>

                              <button
                                onClick={() => setCommentsPostId(post.id)}
                                className="px-3 py-1.5 rounded-full bg-zinc-950 border border-zinc-800 text-xs font-extrabold text-zinc-300 hover:border-amber-500/40 hover:text-amber-300 flex items-center gap-1.5 transition"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>
                                  {post.comments.length > 0
                                    ? `${post.comments.length} ${
                                        post.comments.length > 1
                                          ? 'commentaires'
                                          : 'commentaire'
                                      }`
                                    : 'Commenter'}
                                </span>
                                {post.commentsLocked && (
                                  <Lock className="w-3 h-3 text-amber-400 ml-0.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Sleek Single-Comment Preview */}
                          {previewComment && (
                            <button
                              onClick={() => setCommentsPostId(post.id)}
                              className="w-full rounded-2xl bg-zinc-950/80 border border-zinc-800/80 hover:border-zinc-700 px-3 py-2 flex items-center gap-2.5 text-left transition"
                            >
                              <AthleteAvatar
                                name={previewComment.authorName}
                                avatarUrl={
                                  previewComment.authorId === USER_SELF_ID
                                    ? state.profile.avatarUrl
                                    : previewComment.authorAvatarUrl
                                }
                                avatarPreset={previewComment.authorAvatarPreset}
                                rankCode={previewComment.authorRankCode}
                                size="xs"
                              />
                              <p className="flex-1 text-xs text-zinc-300 truncate">
                                <span
                                  className={`font-extrabold mr-1.5 ${
                                    previewComment.isCoach ? 'text-amber-400' : 'text-white'
                                  }`}
                                >
                                  {previewComment.authorName}
                                </span>
                                {previewComment.content}
                              </p>
                              {post.comments.length > 1 && (
                                <span className="text-[10px] font-bold text-amber-400 shrink-0">
                                  Voir tout
                                </span>
                              )}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: MEMBRES DU CLUB + ACTIONS DIRECTES COACH                */}
          {/* ============================================================== */}
          {effectiveTab === 'members' && (
            <div className="space-y-3.5">
              {/* Search + Coach Filter */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Rechercher un membre ou rang..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-[#111115] border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                {isCoach && (
                  <button
                    onClick={() =>
                      setMemberFilter((f) => (f === 'active' ? 'sanctioned' : 'active'))
                    }
                    className={`px-3 py-2.5 rounded-2xl border text-[11px] font-extrabold uppercase shrink-0 transition ${
                      memberFilter === 'sanctioned'
                        ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                        : 'bg-[#111115] border-zinc-800 text-zinc-400'
                    }`}
                  >
                    Sanctions ({activeSanctionsCount})
                  </button>
                )}
              </div>

              {isCoach && (
                <p className="text-[11px] text-zinc-400 px-1">
                  En tant que Coach, tu peux bloquer l’écriture ou retirer n’importe quel membre (y compris « {state.profile.name} » pour tester la restriction en Vue Membre).
                </p>
              )}

              <div className="space-y-2.5">
                {filteredMembers.length === 0 ? (
                  <div className="rounded-2xl bg-[#111115] border border-zinc-800 p-6 text-center text-xs text-zinc-400">
                    Aucun membre trouvé dans cette liste.
                  </div>
                ) : (
                  filteredMembers.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-2xl border p-3.5 space-y-2.5 ${
                        m.isBanned
                          ? 'bg-rose-950/20 border-rose-500/35'
                          : m.isMuted
                          ? 'bg-amber-950/15 border-amber-500/35'
                          : 'bg-[#111115] border-zinc-800/90'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <AthleteAvatar
                          name={m.name}
                          avatarUrl={m.avatarUrl}
                          avatarPreset={m.avatarPreset}
                          rankCode={m.rankCode}
                          size="sm"
                          pulseRing={m.isCoach}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-extrabold text-white truncate">
                              {m.isUser ? `${m.name} (Toi)` : m.name}
                            </p>
                            {m.isCoach && (
                              <span className="px-1.5 py-[1px] rounded bg-amber-500 text-zinc-950 text-[9px] font-black uppercase">
                                Coach
                              </span>
                            )}
                            {m.isMuted && !m.isBanned && (
                              <span className="px-1.5 py-[1px] rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[9px] font-extrabold uppercase">
                                Silence • {formatMuteRemainingFr(m.mutedUntil)}
                              </span>
                            )}
                            {m.isBanned && (
                              <span className="px-1.5 py-[1px] rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[9px] font-extrabold uppercase">
                                Retiré
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5 truncate">
                            <span className="text-rose-400 font-bold flex items-center gap-0.5 shrink-0">
                              <Flame className="w-3 h-3 fill-rose-500" /> {m.consecutiveDays}j
                            </span>
                            <span>•</span>
                            <span className="truncate">
                              {m.isBanned
                                ? m.banReason ?? 'Retiré du Club'
                                : m.isMuted
                                ? m.muteReason ?? 'Écriture bloquée'
                                : m.statusNote}
                            </span>
                          </p>
                        </div>
                        <RankBadgeSvg code={m.rankCode} size="sm" />
                      </div>

                      {/* Coach Full Member Powers */}
                      {isCoach && !m.isCoach && (
                        <div className="pt-2 border-t border-zinc-800/80 flex items-center gap-2">
                          {m.isBanned ? (
                            <button
                              onClick={() => {
                                onUnbanMember(m.id);
                                showToast(`${m.name} a été réintégré dans le Club`);
                              }}
                              className="flex-1 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold flex items-center justify-center gap-1.5"
                            >
                              <UserCheck className="w-3.5 h-3.5" /> Réintégrer
                            </button>
                          ) : (
                            <>
                              {m.isMuted ? (
                                <button
                                  onClick={() => {
                                    onUnmuteMember(m.id);
                                    showToast(`Écriture rétablie pour ${m.name}`);
                                  }}
                                  className="flex-1 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold flex items-center justify-center gap-1.5"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" /> Autoriser à écrire
                                </button>
                              ) : (
                                <button
                                  onClick={() =>
                                    openSanctionModal(
                                      'mute',
                                      m.id,
                                      m.name,
                                      m.avatarPreset,
                                      m.rankCode,
                                      m.avatarUrl
                                    )
                                  }
                                  className="flex-1 py-2 rounded-xl bg-zinc-950 border border-amber-500/35 text-amber-300 hover:bg-amber-500/15 text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                                >
                                  <MessageSquareOff className="w-3.5 h-3.5" /> Empêcher d’écrire
                                </button>
                              )}

                              <button
                                onClick={() =>
                                  openSanctionModal(
                                    'ban',
                                    m.id,
                                    m.name,
                                    m.avatarPreset,
                                    m.rankCode,
                                    m.avatarUrl
                                  )
                                }
                                className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
                              >
                                <UserX className="w-3.5 h-3.5" /> Retirer
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: CONSOLE MODÉRATION COACH (ADMIN ONLY)                   */}
          {/* ============================================================== */}
          {effectiveTab === 'moderation' && isCoach && (
            <div className="space-y-5">
              {/* Global Coach Rules */}
              <section className="rounded-3xl bg-[#111115] border border-amber-500/35 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <h2 className="font-display text-xl font-extrabold uppercase text-white">
                    Contrôles du Coach
                  </h2>
                </div>

                <div className="space-y-2">
                  {/* Coach-Only Mode */}
                  <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800/90 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white flex items-center gap-1.5">
                        <Megaphone className="w-3.5 h-3.5 text-amber-400" />
                        Annonces Coach uniquement
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Bloque les nouvelles publications des membres.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        const next = !state.communitySettings.coachOnlyMode;
                        onUpdateSettings({ coachOnlyMode: next });
                        showToast(
                          next
                            ? 'Seul le Coach peut publier'
                            : 'Publications membres réouvertes'
                        );
                      }}
                      className={`w-12 h-7 rounded-full p-1 transition shrink-0 ${
                        state.communitySettings.coachOnlyMode
                          ? 'bg-amber-500'
                          : 'bg-zinc-800'
                      }`}
                      aria-label="Activer mode annonces coach uniquement"
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white transition-transform ${
                          state.communitySettings.coachOnlyMode
                            ? 'translate-x-5'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Allow Comments Globally */}
                  <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800/90 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white flex items-center gap-1.5">
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                        Commentaires autorisés
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Désactiver coupe les commentaires sur tout le Club.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        const next = !state.communitySettings.allowCommentsGlobally;
                        onUpdateSettings({ allowCommentsGlobally: next });
                        showToast(
                          next
                            ? 'Commentaires ouverts sur le Club'
                            : 'Commentaires suspendus globalement'
                        );
                      }}
                      className={`w-12 h-7 rounded-full p-1 transition shrink-0 ${
                        state.communitySettings.allowCommentsGlobally
                          ? 'bg-emerald-500'
                          : 'bg-zinc-800'
                      }`}
                      aria-label="Autoriser les commentaires"
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white transition-transform ${
                          state.communitySettings.allowCommentsGlobally
                            ? 'translate-x-5'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Slow Mode */}
                  <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800/90 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-sky-400" />
                        Mode Lent anti-spam (30s)
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Espace les échanges pendant les directs ou défis.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        const next = state.communitySettings.slowModeSec > 0 ? 0 : 30;
                        onUpdateSettings({ slowModeSec: next });
                        showToast(next > 0 ? 'Mode lent 30s activé' : 'Mode lent désactivé');
                      }}
                      className={`w-12 h-7 rounded-full p-1 transition shrink-0 ${
                        state.communitySettings.slowModeSec > 0
                          ? 'bg-sky-500'
                          : 'bg-zinc-800'
                      }`}
                      aria-label="Activer le mode lent"
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white transition-transform ${
                          state.communitySettings.slowModeSec > 0
                            ? 'translate-x-5'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </section>

              {/* Active Sanctions List */}
              <section className="space-y-2.5">
                <h2 className="font-display text-xl font-extrabold uppercase text-white">
                  Sanctions actives ({activeSanctionsCount})
                </h2>

                {activeSanctionsCount === 0 ? (
                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-4 flex items-center gap-3">
                    <Check className="w-5 h-5 text-emerald-400 shrink-0" />
                    <p className="text-xs font-bold text-emerald-200">
                      Aucune restriction en cours — tous les membres peuvent échanger librement.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {allMembers
                      .filter((m) => !m.isCoach && (m.isMuted || m.isBanned))
                      .map((m) => (
                        <div
                          key={m.id}
                          className="rounded-2xl bg-[#111115] border border-zinc-800 p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AthleteAvatar
                              name={m.name}
                              avatarUrl={m.avatarUrl}
                              avatarPreset={m.avatarPreset}
                              rankCode={m.rankCode}
                              size="xs"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold text-white truncate">
                                {m.isUser ? `${m.name} (Toi)` : m.name}
                              </p>
                              <p className="text-[11px] text-zinc-400 truncate">
                                {m.isBanned
                                  ? `Retiré • ${m.banReason ?? 'Sanction Coach'}`
                                  : `Muté (${formatMuteRemainingFr(m.mutedUntil)}) • ${
                                      m.muteReason ?? 'Sanction Coach'
                                    }`}
                              </p>
                            </div>
                          </div>

                          {m.isBanned ? (
                            <button
                              onClick={() => {
                                onUnbanMember(m.id);
                                showToast(`${m.name} réintégré`);
                              }}
                              className="px-3 py-1.5 rounded-full bg-emerald-500 text-zinc-950 text-[11px] font-extrabold uppercase shrink-0"
                            >
                              Réintégrer
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                onUnmuteMember(m.id);
                                showToast(`Silence levé pour ${m.name}`);
                              }}
                              className="px-3 py-1.5 rounded-full bg-amber-500 text-zinc-950 text-[11px] font-extrabold uppercase shrink-0"
                            >
                              Lever
                            </button>
                          )}
                        </div>
                      ))}
                  </div>
                )}
              </section>

              {/* Moderation Audit Log */}
              <section className="space-y-2.5">
                <h2 className="font-display text-xl font-extrabold uppercase text-white">
                  Journal de modération
                </h2>
                <div className="rounded-3xl bg-[#111115] border border-zinc-800 divide-y divide-zinc-800/80 overflow-hidden">
                  {state.moderationLog.slice(0, 12).map((entry) => (
                    <div
                      key={entry.id}
                      className="px-4 py-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-white">
                          {moderationActionLabel(entry.action)}{' '}
                          <span className="text-amber-400">• {entry.targetName}</span>
                        </p>
                        {(entry.detail || entry.reason) && (
                          <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                            {entry.detail}
                            {entry.reason ? ` (${entry.reason})` : ''}
                          </p>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold text-zinc-500 shrink-0">
                        {formatRelativeTimeFr(entry.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </>
      )}

      {/* ================================================================== */}
      {/* COMMENTS THREAD DRAWER / MODAL                                     */}
      {/* ================================================================== */}
      {activeCommentsPost && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setCommentsPostId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 overflow-hidden animate-pop-in"
          >
            {/* Drawer Header */}
            <div className="px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-xl font-extrabold uppercase text-white">
                  Commentaires ({activeCommentsPost.comments.length})
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                {isCoach && (
                  <button
                    onClick={() => {
                      onToggleLockComments(activeCommentsPost.id);
                      showToast(
                        activeCommentsPost.commentsLocked
                          ? 'Commentaires ouverts'
                          : 'Commentaires verrouillés'
                      );
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase flex items-center gap-1 border ${
                      activeCommentsPost.commentsLocked
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-zinc-900 border-zinc-700 text-zinc-300'
                    }`}
                  >
                    {activeCommentsPost.commentsLocked ? (
                      <>
                        <Unlock className="w-3 h-3" /> Ouvrir
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3" /> Verrouiller
                      </>
                    )}
                  </button>
                )}
                <button
                  onClick={() => setCommentsPostId(null)}
                  className="w-8 h-8 rounded-full bg-zinc-900 text-zinc-400 flex items-center justify-center"
                  aria-label="Fermer les commentaires"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Post Summary Recap */}
            <div className="px-4 py-2.5 bg-zinc-950/70 border-b border-zinc-800/80 text-xs text-zinc-400 shrink-0">
              <span className="font-extrabold text-white mr-1.5">
                {activeCommentsPost.authorName}
              </span>
              <span className="line-clamp-2">{activeCommentsPost.content}</span>
            </div>

            {/* Comments List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {activeCommentsPost.comments.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <MessageCircle className="w-7 h-7 text-zinc-600 mx-auto" />
                  <p className="text-xs font-bold text-zinc-400">
                    Aucun commentaire pour l’instant
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Sois le premier à encourager ou répondre.
                  </p>
                </div>
              ) : (
                activeCommentsPost.comments.map((cmt) => {
                  const canDelete = isCoach || cmt.authorId === USER_SELF_ID;
                  const cmtRestriction = getMemberRestriction(state, cmt.authorId);

                  return (
                    <div key={cmt.id} className="flex items-start gap-2.5">
                      <AthleteAvatar
                        name={cmt.authorName}
                        avatarUrl={
                          cmt.authorId === USER_SELF_ID
                            ? state.profile.avatarUrl
                            : cmt.authorAvatarUrl
                        }
                        avatarPreset={cmt.authorAvatarPreset}
                        rankCode={cmt.authorRankCode}
                        size="xs"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div
                          className={`rounded-2xl px-3.5 py-2.5 border ${
                            cmt.isCoach
                              ? 'bg-amber-500/10 border-amber-500/35'
                              : 'bg-zinc-950 border-zinc-800/90'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-extrabold text-white truncate">
                                {cmt.authorId === USER_SELF_ID
                                  ? `${state.profile.name} (Toi)`
                                  : cmt.authorName}
                              </span>
                              {cmt.isCoach ? (
                                <span className="px-1.5 py-[1px] rounded bg-amber-500 text-zinc-950 text-[8px] font-black uppercase">
                                  Coach
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-zinc-500">
                                  {cmt.authorRankCode}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-zinc-500 shrink-0">
                              {formatRelativeTimeFr(cmt.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-200 leading-relaxed mt-1 whitespace-pre-line">
                            {cmt.content}
                          </p>
                        </div>

                        {/* Comment micro-actions */}
                        <div className="flex items-center gap-3 pl-2 text-[11px] font-bold text-zinc-500">
                          <button
                            onClick={() => {
                              vibrate(8);
                              onToggleLikeComment(activeCommentsPost.id, cmt.id);
                            }}
                            className={`flex items-center gap-1 transition ${
                              cmt.likedByUser ? 'text-rose-400' : 'hover:text-zinc-200'
                            }`}
                          >
                            <Heart
                              className={`w-3 h-3 ${cmt.likedByUser ? 'fill-rose-400' : ''}`}
                            />
                            <span>{cmt.likes > 0 ? cmt.likes : 'J’aime'}</span>
                          </button>

                          {canDelete && (
                            <button
                              onClick={() => {
                                onDeleteComment(activeCommentsPost.id, cmt.id);
                                showToast('Commentaire supprimé');
                              }}
                              className="hover:text-rose-400 flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" /> Supprimer
                            </button>
                          )}

                          {isCoach && !cmt.isCoach && (
                            <>
                              {!cmtRestriction.isMuted && !cmtRestriction.isBanned && (
                                <button
                                  onClick={() =>
                                    openSanctionModal(
                                      'mute',
                                      cmt.authorId,
                                      cmt.authorName,
                                      cmt.authorAvatarPreset,
                                      cmt.authorRankCode,
                                      cmt.authorAvatarUrl
                                    )
                                  }
                                  className="text-amber-400/90 hover:text-amber-300 flex items-center gap-1"
                                >
                                  <MessageSquareOff className="w-3 h-3" /> Muter
                                </button>
                              )}
                              {!cmtRestriction.isBanned && (
                                <button
                                  onClick={() =>
                                    openSanctionModal(
                                      'ban',
                                      cmt.authorId,
                                      cmt.authorName,
                                      cmt.authorAvatarPreset,
                                      cmt.authorRankCode,
                                      cmt.authorAvatarUrl
                                    )
                                  }
                                  className="text-rose-400/90 hover:text-rose-300 flex items-center gap-1"
                                >
                                  <UserX className="w-3 h-3" /> Retirer
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Comment Input (Enforces Coach locks & Mutes) */}
            <div className="p-3.5 border-t border-zinc-800 bg-[#0D0D11] shrink-0">
              {(() => {
                const cmtCheck = canCurrentActorComment(state, activeCommentsPost, nowMs);
                if (!cmtCheck.allowed) {
                  return (
                    <div className="rounded-2xl bg-zinc-950 border border-rose-500/30 px-3.5 py-2.5 flex items-center gap-2 text-xs text-zinc-400">
                      {cmtCheck.code === 'slow_mode' ? (
                        <Clock className="w-4 h-4 text-sky-400 shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                      <span>{cmtCheck.reason}</span>
                    </div>
                  );
                }
                return (
                  <form onSubmit={handleSubmitComment} className="space-y-1.5">
                    {isCoach && activeCommentsPost.commentsLocked && (
                      <p className="text-[10px] font-bold text-amber-400 flex items-center gap-1 px-1">
                        <Lock className="w-3 h-3" /> Verrouillé pour les membres — tu peux répondre en tant que Coach
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      <AthleteAvatar
                        name={isCoach ? COACH_NAME : state.profile.name}
                        avatarUrl={isCoach ? COACH_AVATAR_URL : state.profile.avatarUrl}
                        avatarPreset={isCoach ? 'coach' : state.profile.avatarPreset}
                        rankCode={isCoach ? 'S PRIME' : userRank.current.code}
                        size="xs"
                      />
                      <input
                        type="text"
                        value={commentInput}
                        onChange={(e) => setCommentInput(e.target.value)}
                        placeholder={
                          isCoach
                            ? 'Répondre en tant que Coach ZE...'
                            : 'Ajouter un commentaire...'
                        }
                        className="flex-1 px-3.5 py-2.5 rounded-full bg-zinc-950 border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        disabled={!commentInput.trim()}
                        className="w-9 h-9 rounded-full bg-amber-500 disabled:opacity-40 text-zinc-950 flex items-center justify-center shrink-0 active:scale-95 transition"
                        aria-label="Envoyer le commentaire"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </form>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* COACH SANCTION MODAL (MUTE OR KICK / BAN)                          */}
      {/* ================================================================== */}
      {sanctionTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSanctionTarget(null)}
        >
          <form
            onSubmit={handleConfirmSanction}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 p-5 space-y-4 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
                {sanctionTarget.mode === 'mute' ? (
                  <>
                    <MessageSquareOff className="w-5 h-5 text-amber-400" />
                    Empêcher d’écrire
                  </>
                ) : (
                  <>
                    <Ban className="w-5 h-5 text-rose-400" />
                    Retirer du Club
                  </>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setSanctionTarget(null)}
                className="w-8 h-8 rounded-full bg-zinc-900 text-zinc-400 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Member Preview */}
            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center gap-3">
              <AthleteAvatar
                name={sanctionTarget.memberName}
                avatarUrl={sanctionTarget.avatarUrl}
                avatarPreset={sanctionTarget.avatarPreset}
                rankCode={sanctionTarget.rankCode}
                size="sm"
              />
              <div>
                <p className="text-sm font-extrabold text-white">
                  {sanctionTarget.memberName}
                </p>
                <p className="text-[11px] text-zinc-400">
                  {sanctionTarget.mode === 'mute'
                    ? 'Ne pourra plus publier ni commenter.'
                    : 'Sera exclu de la communauté et du classement.'}
                </p>
              </div>
            </div>

            {/* Duration selector for Mute */}
            {sanctionTarget.mode === 'mute' && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                  Durée du silence
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: '24h', label: '24 heures' },
                      { id: '7d', label: '7 jours' },
                      { id: 'permanent', label: 'Définitif' },
                    ] as const
                  ).map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => setMuteDuration(opt.id)}
                      className={`py-2 rounded-xl border text-xs font-extrabold transition ${
                        muteDuration === opt.id
                          ? 'bg-amber-500 text-zinc-950 border-amber-400'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Reason Chips + Input */}
            <div className="space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                Motif (affiché au membre)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(sanctionTarget.mode === 'mute' ? MUTE_REASONS : BAN_REASONS).map(
                  (r) => (
                    <button
                      type="button"
                      key={r}
                      onClick={() => setSanctionReason(r)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                        sanctionReason === r
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                      }`}
                    >
                      {r}
                    </button>
                  )
                )}
              </div>
              <input
                type="text"
                value={sanctionReason}
                onChange={(e) => setSanctionReason(e.target.value)}
                placeholder="Motif personnalisé..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Purge Content Option for Ban */}
            {sanctionTarget.mode === 'ban' && (
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={purgeOnBan}
                  onChange={(e) => setPurgeOnBan(e.target.checked)}
                  className="accent-rose-500 w-4 h-4 rounded"
                />
                <span className="text-xs font-semibold text-zinc-300">
                  Supprimer aussi ses publications et commentaires
                </span>
              </label>
            )}

            <button
              type="submit"
              className={`w-full py-3 rounded-full font-extrabold text-xs uppercase tracking-wider active:scale-95 transition ${
                sanctionTarget.mode === 'mute'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-rose-500 text-white'
              }`}
            >
              {sanctionTarget.mode === 'mute'
                ? 'Confirmer le blocage'
                : 'Confirmer le retrait'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
