import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Timer,
  Swords,
  MessageSquare,
  ShoppingBag,
  BarChart2,
  User,
  Flame,
  WifiOff,
} from 'lucide-react';
import {
  ActiveWorkout,
  AppState,
  AscensionTrialSpec,
  BodyMeasurement,
  CoachChallenge,
  CoachCredentials,
  CoachProduct,
  CoachWorkout,
  CommunityChannel,
  CommunitySettings,
  CompletedWorkout,
  ExcuseType,
  FocusWorkoutCard,
  FriendDuel,
  FriendQuest,
  ModerationLogEntry,
  ProgressPhoto,
  RankCode,
  RankRulesConfig,
  RankUpBannerEvent,
  UserProfile,
  WorkoutTemplate,
} from './types';
import { createSeedState } from './data/seedState';
import {
  createActiveWorkoutFromTemplate,
  finalizeWorkout,
  formatRankDays,
  getDefaultDailyFlash,
  getEffectiveRankDays,
  getStreakRank,
  normalizeRankCode,
  todayISO,
  uid,
} from './engine/trainingEngine';
import {
  applyWorkoutRankProgression,
  createInitialRankDiscipline,
  evaluateWeeklyDiscipline,
  evaluateWorkoutIntegrity,
  getISOWeekKey,
  mergeRankRulesConfig,
} from './engine/rankMechanics';
import {
  cloneDefaultAscensionTrials,
  computeAscensionGateStatus,
  mergeAscensionTrials,
} from './engine/ascensionQuests';
import { unlockWorkoutAudio } from './utils/workoutCoachAudio';
import {
  MuteDuration,
  USER_SELF_ID,
  addCommentState,
  banMemberState,
  createCommunityPostState,
  deleteCommentState,
  deleteCommunityPostState,
  muteMemberState,
  toggleLikeCommentState,
  toggleLikePostState,
  toggleLockCommentsState,
  togglePinPostState,
  unbanMemberState,
  unmuteMemberState,
  updateCommunitySettingsState,
} from './engine/communityEngine';
import {
  deleteCoachChallengeState,
  deleteCoachProductState,
  deleteCoachWorkoutState,
  deleteFocusWorkoutState,
  joinCoachChallengeState,
  logCoachChallengeProgressState,
  resetFocusWorkoutsState,
  toggleCoachChallengeActiveState,
  toggleProductStockState,
  upsertCoachChallengeState,
  upsertCoachProductState,
  upsertCoachWorkoutState,
  upsertFocusWorkoutState,
} from './engine/coachAdminEngine';
import { ROUTE_EVENT, isCoachPortalRoute } from './engine/coachAuth';
import { FOCUS_WORKOUTS } from './data/bodyFocusWorkouts';
import { isSupabaseConfigured } from './lib/supabase';
import {
  cheerRankUpRemote,
  clearMemberIdentity,
  coachBanMemberRemote,
  coachDeleteChallengeRemote,
  coachDeleteCommentRemote,
  coachDeleteFocusWorkoutRemote,
  coachDeletePostRemote,
  coachDeleteProductRemote,
  coachDeleteWorkoutRemote,
  coachMuteMemberRemote,
  coachPublishCommentRemote,
  coachPublishPostRemote,
  coachResetFocusWorkoutsRemote,
  coachToggleChallengeActiveRemote,
  coachToggleLockCommentsRemote,
  coachTogglePinPostRemote,
  coachToggleProductStockRemote,
  coachUnbanMemberRemote,
  coachUnmuteMemberRemote,
  coachUpdateAscensionTrialsRemote,
  coachUpdateClubSettingsRemote,
  coachUpdateRankRulesRemote,
  coachUpsertChallengeRemote,
  coachUpsertFocusWorkoutRemote,
  coachUpsertProductRemote,
  coachUpsertWorkoutRemote,
  fetchCoachModerationLogs,
  fetchSharedClubSnapshot,
  getStoredCoachToken,
  getStoredMemberIdentity,
  joinOrProgressChallengeRemote,
  memberAddCommentRemote,
  memberCreatePostRemote,
  memberDeleteOwnCommentRemote,
  memberDeleteOwnPostRemote,
  publishRankUpRemote,
  registerMemberRemote,
  respectMemberRemote,
  subscribeToClubRealtime,
  syncMemberProfileRemote,
  toggleCommentLikeRemote,
  togglePostLikeRemote,
} from './lib/supabaseService';
import { BrandLogo } from './components/BrandLogo';
import { WelcomeOnboardingView } from './components/WelcomeOnboardingView';
import { TrainingHomeView } from './components/TrainingHomeView';
import { DiscoverView } from './components/DiscoverView';
import { CommunityView } from './components/CommunityView';
import { ShopView } from './components/ShopView';
import { ReportView } from './components/ReportView';

const CoachPortalApp = lazy(() =>
  import('./components/CoachPortalApp').then((m) => ({ default: m.CoachPortalApp }))
);
import { SettingsView } from './components/SettingsView';
import { WorkoutPreviewScreen } from './components/WorkoutPreviewScreen';
import { GuidedWorkoutPlayer } from './components/GuidedWorkoutPlayer';
import { AntiExcuseModal } from './components/AntiExcuseModal';
import { ShareCardModal } from './components/ShareCardModal';
import { RankUpCelebrationModal } from './components/RankUpCelebrationModal';
import { RankBadgeSvg } from './components/RankBadgeSvg';
import { AthleteAvatar } from './components/AthleteAvatar';

const STORAGE_KEY = 'zero_excuse_pwa_state_v4';
const LEGACY_STORAGE_KEY = 'zero_excuse_pwa_state_v3';

type MainTab = 'training' | 'discover' | 'community' | 'shop' | 'report' | 'settings';

function loadState(): AppState {
  const seed = createSeedState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (parsed && parsed.profile && Array.isArray(parsed.workouts)) {
        const rawFeed =
          Array.isArray(parsed.rankUpFeed) && parsed.rankUpFeed.length > 0
            ? parsed.rankUpFeed
            : seed.rankUpFeed;
        const normalizedFeed = rawFeed.map((ev) => ({
          ...ev,
          fromCode: normalizeRankCode(ev.fromCode),
          toCode: normalizeRankCode(ev.toCode),
        }));
        const hasCoachCard = normalizedFeed.some((e) => e.id === 'ru-coach-s3');
        const finalFeed = hasCoachCard
          ? normalizedFeed
          : [seed.rankUpFeed[0], ...normalizedFeed];

        const rawQuests =
          Array.isArray(parsed.friendQuests) && parsed.friendQuests.length > 0
            ? parsed.friendQuests
            : seed.friendQuests;

        const rawPosts =
          Array.isArray(parsed.communityPosts) && parsed.communityPosts.length > 0
            ? parsed.communityPosts
            : seed.communityPosts;

        const needsRankV2Migration = typeof parsed.profile.rankDays !== 'number';
        const cleanedWorkouts = needsRankV2Migration
          ? parsed.workouts.filter((w) => !w.id.startsWith('w-seed-'))
          : parsed.workouts;
        const cleanedRestDays =
          needsRankV2Migration && cleanedWorkouts.length === 0
            ? []
            : Array.isArray(parsed.restDays)
            ? parsed.restDays
            : [];
        const migratedRankDays = needsRankV2Migration
          ? cleanedWorkouts.length > 0
            ? new Set(cleanedWorkouts.map((w) => w.finishedAt.slice(0, 10))).size
            : 0
          : parsed.profile.rankDays ?? 0;
        const migratedXp =
          needsRankV2Migration && cleanedWorkouts.length === 0 && (parsed.profile.xp ?? 0) >= 2000
            ? 0
            : parsed.profile.xp ?? 0;
        const migratedHighest = needsRankV2Migration
          ? getStreakRank(migratedRankDays).current.code
          : normalizeRankCode(parsed.profile.highestRankCode);
        const mergedRankDiscipline = {
          ...createInitialRankDiscipline(),
          ...(parsed.rankDiscipline ?? {}),
        };

        return {
          ...seed,
          ...parsed,
          workouts: cleanedWorkouts,
          restDays: cleanedRestDays,
          profile: {
            ...seed.profile,
            ...parsed.profile,
            rankDays: migratedRankDays,
            xp: migratedXp,
            highestRankCode: migratedHighest,
            joinedAt:
              needsRankV2Migration && cleanedWorkouts.length === 0
                ? todayISO()
                : parsed.profile.joinedAt || todayISO(),
          },
          rankDiscipline: mergedRankDiscipline,
          squad: Array.isArray(parsed.squad) && parsed.squad.length > 0 ? parsed.squad : seed.squad,
          rankUpFeed: finalFeed,
          duels: (parsed.duels ?? seed.duels).map((d) => ({
            ...d,
            opponentRank: normalizeRankCode(d.opponentRankCode ?? d.opponentRank),
            opponentRankCode: normalizeRankCode(d.opponentRankCode ?? d.opponentRank),
          })),
          friendQuests: rawQuests.map((q) => ({
            ...q,
            participants: q.participants.map((p) => ({
              ...p,
              rankCode: normalizeRankCode(p.rankCode),
            })),
          })),
          dailyFlashByDate: parsed.dailyFlashByDate ?? seed.dailyFlashByDate,
          communityPosts: rawPosts.map((p) => ({
            ...p,
            authorRankCode: normalizeRankCode(p.authorRankCode),
            comments: Array.isArray(p.comments)
              ? p.comments.map((c) => ({
                  ...c,
                  authorRankCode: normalizeRankCode(c.authorRankCode),
                }))
              : [],
          })),
          moderationLog: Array.isArray(parsed.moderationLog)
            ? parsed.moderationLog
            : seed.moderationLog,
          communitySettings: {
            ...seed.communitySettings,
            ...(parsed.communitySettings ?? {}),
          },
          isCoachAdminView: Boolean(parsed.isCoachAdminView),
          shopProducts:
            Array.isArray(parsed.shopProducts) && parsed.shopProducts.length > 0
              ? parsed.shopProducts
              : seed.shopProducts,
          shopWhatsappPhone:
            parsed.shopWhatsappPhone && parsed.shopWhatsappPhone !== '+221 77 000 00 00'
              ? parsed.shopWhatsappPhone
              : seed.shopWhatsappPhone,
          coachChallenges:
            Array.isArray(parsed.coachChallenges) && parsed.coachChallenges.length > 0
              ? parsed.coachChallenges
              : seed.coachChallenges,
          coachWorkouts:
            Array.isArray(parsed.coachWorkouts) && parsed.coachWorkouts.length > 0
              ? parsed.coachWorkouts
              : seed.coachWorkouts,
          focusWorkouts:
            Array.isArray(parsed.focusWorkouts) && parsed.focusWorkouts.length > 0
              ? parsed.focusWorkouts
              : seed.focusWorkouts,
          ascensionTrials: mergeAscensionTrials(parsed.ascensionTrials),
          rankRulesConfig: mergeRankRulesConfig(parsed.rankRulesConfig),
          coachAuth:
            parsed.coachAuth && parsed.coachAuth.username && parsed.coachAuth.passwordHash
              ? parsed.coachAuth
              : seed.coachAuth,
          hasCreatedAccount: Boolean(parsed.hasCreatedAccount),
        };
      }
    }
    // Graceful migration from v3 keeping user's custom name & workouts
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<AppState>;
      if (legacy && legacy.profile && Array.isArray(legacy.workouts)) {
        return {
          ...seed,
          profile: { ...seed.profile, ...legacy.profile },
          pinnedNotes: legacy.pinnedNotes ?? seed.pinnedNotes,
          customTemplates: legacy.customTemplates ?? seed.customTemplates,
          measurements: legacy.measurements ?? seed.measurements,
          progressPhotos: legacy.progressPhotos ?? seed.progressPhotos,
        };
      }
    }
  } catch {
    // fallback
  }
  return seed;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [onCoachPortal, setOnCoachPortal] = useState<boolean>(() => isCoachPortalRoute());
  const [tab, setTab] = useState<MainTab>('training');
  const [reportTarget, setReportTarget] = useState<{
    section: 'history' | 'body';
    bodyView: 'anatomy' | 'ranks';
  }>({ section: 'history', bodyView: 'anatomy' });

  const [prefillChallenge, setPrefillChallenge] = useState<{
    name: string;
    rankCode: RankCode;
    avatarPreset: string;
    avatarUrl?: string;
  } | null>(null);

  const [previewWorkout, setPreviewWorkout] = useState<{
    template: WorkoutTemplate;
    coverImage: string;
    ascensionTrial?: AscensionTrialSpec;
  } | null>(null);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [antiExcuseOpen, setAntiExcuseOpen] = useState(false);
  const [shareModalWorkout, setShareModalWorkout] = useState<{
    workout: CompletedWorkout;
    justFinished: boolean;
  } | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    fromCode: RankCode;
    toCode: RankCode;
    streakDays: number;
  } | null>(null);

  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  // --- LIVE SUPABASE SYNC & REALTIME SUBSCRIPTION ---
  const refreshFromSupabase = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const identity = getStoredMemberIdentity();
    const snap = await fetchSharedClubSnapshot(identity?.memberId);
    if (!snap) return;

    setState((prev) => {
      // Preserve local optimistic liked/cheered flags so hearts stay highlighted on reload
      const likedPostIds = new Set(
        prev.communityPosts.filter((p) => p.likedByUser).map((p) => p.id)
      );
      const likedCommentIds = new Set(
        prev.communityPosts.flatMap((p) =>
          p.comments.filter((c) => c.likedByUser).map((c) => c.id)
        )
      );
      const cheeredRankIds = new Set(
        prev.rankUpFeed.filter((e) => e.cheeredByUser).map((e) => e.id)
      );
      const cheeredSquadIds = new Set(
        prev.squad.filter((m) => m.cheeredByUser).map((m) => m.id)
      );

      return {
        ...prev,
        profile: snap.selfRestriction
          ? {
              ...prev.profile,
              isMuted: snap.selfRestriction.isMuted,
              mutedUntil: snap.selfRestriction.mutedUntil,
              muteReason: snap.selfRestriction.muteReason,
              isBanned: snap.selfRestriction.isBanned,
              banReason: snap.selfRestriction.banReason,
              bannedAt: snap.selfRestriction.bannedAt,
            }
          : prev.profile,
        squad: snap.squad.map((m) => ({
          ...m,
          cheeredByUser: cheeredSquadIds.has(m.id),
        })),
        focusWorkouts:
          snap.focusWorkouts.length > 0 ? snap.focusWorkouts : prev.focusWorkouts,
        coachWorkouts: snap.coachWorkouts,
        coachChallenges: snap.coachChallenges,
        shopProducts: snap.shopProducts.length > 0 ? snap.shopProducts : prev.shopProducts,
        shopWhatsappPhone: snap.shopWhatsappPhone,
        communitySettings: snap.communitySettings,
        ascensionTrials: snap.ascensionTrials
          ? mergeAscensionTrials(snap.ascensionTrials)
          : prev.ascensionTrials,
        rankRulesConfig: snap.rankRulesConfig
          ? mergeRankRulesConfig(snap.rankRulesConfig)
          : prev.rankRulesConfig,
        communityPosts: snap.communityPosts.map((p) => ({
          ...p,
          likedByUser: likedPostIds.has(p.id),
          comments: p.comments.map((c) => ({
            ...c,
            likedByUser: likedCommentIds.has(c.id),
          })),
        })),
        rankUpFeed: snap.rankUpFeed.map((e) => ({
          ...e,
          cheeredByUser: cheeredRankIds.has(e.id),
        })),
      };
    });

    const coachToken = getStoredCoachToken();
    if (coachToken && isCoachPortalRoute()) {
      const logs = await fetchCoachModerationLogs(coachToken);
      if (logs) {
        setState((prev) => ({ ...prev, moderationLog: logs }));
      }
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void refreshFromSupabase();
    const unsubscribe = subscribeToClubRealtime(() => {
      void refreshFromSupabase();
    });
    return () => {
      unsubscribe();
    };
  }, [refreshFromSupabase]);

  // Silently register existing pre-Supabase athletes so they get a live member token
  useEffect(() => {
    if (!isSupabaseConfigured || !state.hasCreatedAccount || onCoachPortal) return;
    const days = Math.floor(
      getEffectiveRankDays(state.profile, state.workouts, state.restDays)
    );
    if (!getStoredMemberIdentity()) {
      void registerMemberRemote(state.profile, days).then(() => {
        void refreshFromSupabase();
      });
    } else {
      void syncMemberProfileRemote({ consecutiveDays: days, xp: state.profile.xp });
    }
  }, [state.hasCreatedAccount, onCoachPortal]);

  // Evaluate weekly discipline (missed sessions threshold -> -1 rank + Redemption Quest)
  useEffect(() => {
    if (!state.hasCreatedAccount || onCoachPortal) return;
    const evalRes = evaluateWeeklyDiscipline({
      profile: state.profile,
      workouts: state.workouts,
      restDays: state.restDays,
      discipline: state.rankDiscipline ?? createInitialRankDiscipline(),
      rulesConfig: state.rankRulesConfig,
      customTrials: state.ascensionTrials,
    });

    const curDays = getEffectiveRankDays(state.profile, state.workouts, state.restDays);
    const prevDisc = state.rankDiscipline;
    const changed =
      evalRes.demoted ||
      evalRes.nextRankDays !== curDays ||
      !prevDisc ||
      prevDisc.currentWeekKey !== evalRes.rankDiscipline.currentWeekKey ||
      prevDisc.missedConsecutiveThisWeek !== evalRes.rankDiscipline.missedConsecutiveThisWeek ||
      prevDisc.lastEvaluatedDate !== evalRes.rankDiscipline.lastEvaluatedDate ||
      prevDisc.activeRedemptionQuest?.failed !== evalRes.rankDiscipline.activeRedemptionQuest?.failed;

    if (changed) {
      setState((prev) => ({
        ...prev,
        rankDiscipline: evalRes.rankDiscipline,
        profile: {
          ...prev.profile,
          rankDays: evalRes.nextRankDays,
        },
      }));
      if (evalRes.demoted) {
        void syncMemberProfileRemote({
          consecutiveDays: Math.floor(evalRes.nextRankDays),
          statusNote: `Quête de reconquête active : Rang ${evalRes.demotedFrom}`,
        });
      }
    }
  }, [
    state.hasCreatedAccount,
    onCoachPortal,
    state.workouts.length,
    state.restDays.length,
    state.rankRulesConfig,
    state.ascensionTrials,
  ]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onRouteChange = () => {
      const isCoach = isCoachPortalRoute();
      setOnCoachPortal(isCoach);
      if (!isCoach) {
        setState((prev) => (prev.isCoachAdminView ? { ...prev, isCoachAdminView: false } : prev));
      }
    };
    const onStorageSync = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setState(loadState());
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener(ROUTE_EVENT, onRouteChange);
    window.addEventListener('storage', onStorageSync);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener(ROUTE_EVENT, onRouteChange);
      window.removeEventListener('storage', onStorageSync);
    };
  }, []);

  const handleInstallPWA = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  const consecutiveDays = useMemo(
    () => getEffectiveRankDays(state.profile, state.workouts, state.restDays),
    [state.profile, state.workouts, state.restDays]
  );

  const ascensionGate = useMemo(
    () => computeAscensionGateStatus(consecutiveDays, state.rankDiscipline, state.ascensionTrials),
    [consecutiveDays, state.rankDiscipline, state.ascensionTrials]
  );
  const streakRank = useMemo(
    () => ({
      current: ascensionGate.effectiveTier,
      next: ascensionGate.nextTier,
      daysToNext: ascensionGate.daysRemaining,
      progressPct: ascensionGate.progressPct,
      isPromotionGate: ascensionGate.effectiveTier.level === 3 && ascensionGate.nextTier !== null,
    }),
    [ascensionGate]
  );

  const defaultBaseTemplate = previewWorkout?.template ?? state.focusWorkouts[7] ?? state.focusWorkouts[0];

  const handleOpenRanks = () => {
    setReportTarget({ section: 'body', bodyView: 'ranks' });
    setTab('report');
  };

  const handleQuickChallenge = (
    memberName: string,
    rankCode: RankCode,
    avatarPreset: string,
    avatarUrl?: string
  ) => {
    setPrefillChallenge({ name: memberName, rankCode, avatarPreset, avatarUrl });
    setTab('discover');
  };

  const handleOpenPreview = (tpl: WorkoutTemplate, coverImage?: string) => {
    setPreviewWorkout({
      template: tpl,
      coverImage: coverImage || '/images/coach/coach-hero.jpg',
    });
  };

  const handleStartAscensionTrial = (trial: AscensionTrialSpec) => {
    unlockWorkoutAudio(trial.bossWorkout.exercises.map((e) => e.exerciseId));
    setPreviewWorkout({
      template: trial.bossWorkout,
      coverImage: trial.coverImage,
      ascensionTrial: trial,
    });
  };

  const handleStartGuidedWorkout = (
    template: WorkoutTemplate,
    options?: { excuseMode?: ExcuseType; ascensionTrial?: AscensionTrialSpec }
  ) => {
    // Unlock Web Audio + preload real neural French male Coach voice clips inside user tap
    unlockWorkoutAudio(template.exercises.map((e) => e.exerciseId));
    const trial = options?.ascensionTrial ?? previewWorkout?.ascensionTrial;
    const baseActive = createActiveWorkoutFromTemplate(
      template,
      state.workouts,
      state.profile.bodyweightKg,
      {
        programId: state.profile.activeProgramId,
        excuseMode: options?.excuseMode,
      }
    );
    const active: ActiveWorkout = trial
      ? {
          ...baseActive,
          ascensionTrialTarget: trial.toCode,
          ascensionTrialTitle: trial.title,
          ascensionTimeLimitMin: trial.timeLimitMin,
          ascensionMinIntegrity: trial.minIntegrityScore,
        }
      : baseActive;
    setState((prev) => ({ ...prev, activeWorkout: active }));
    setPreviewWorkout(null);
    setPlayerOpen(true);
  };

  const handleUpdateActiveWorkout = (updated: ActiveWorkout) => {
    setState((prev) => ({ ...prev, activeWorkout: updated }));
  };

  // Helper to create 24h Dashboard Spotlight Rank-Up banner when crossing a level/rank threshold
  const buildUserPromotionBanner = (
    profile: UserProfile,
    fromCode: RankCode,
    toCode: RankCode,
    nextDays: number
  ): RankUpBannerEvent => {
    const toTier = getStreakRank(nextDays).current;
    const now = Date.now();
    return {
      id: uid('ru_user'),
      memberId: 'user-self',
      name: profile.name,
      handle: profile.handle,
      avatarUrl: profile.avatarUrl,
      avatarPreset: profile.avatarPreset ?? 'alex',
      fromCode,
      toCode,
      toLetter: toTier.letter,
      toLevel: toTier.level,
      streakDays: nextDays,
      promotedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 24 * 3600000).toISOString(),
      cheers: 1,
      cheeredByUser: false,
      isUser: true,
    };
  };

  const handleFinishWorkout = (finalWorkout: ActiveWorkout) => {
    const activeRules = mergeRankRulesConfig(state.rankRulesConfig);
    const speedDaysLabel = String(activeRules.speedBonusDaysReduction).replace('.', ',');
    const integrity = evaluateWorkoutIntegrity(finalWorkout, activeRules);
    const baseCompleted = finalizeWorkout(
      finalWorkout,
      state.workouts,
      state.profile.bodyweightKg
    );
    const completed: CompletedWorkout = {
      ...baseCompleted,
      integrity,
    };

    const outcome = applyWorkoutRankProgression({
      profile: state.profile,
      previousWorkouts: state.workouts,
      restDays: state.restDays,
      discipline: state.rankDiscipline ?? createInitialRankDiscipline(),
      completedWorkout: completed,
      ascensionTrialTarget: finalWorkout.ascensionTrialTarget,
      customTrials: state.ascensionTrials,
      rulesConfig: activeRules,
    });
    if (outcome.ascensionResult) {
      completed.ascensionResult = outcome.ascensionResult;
    }

    // Enrich micro-wins with verified integrity / ascension / speed bonus / redemption info
    const extraWins: string[] = [];
    if (outcome.ascensionResult) {
      if (outcome.ascensionResult.passed) {
        extraWins.push(
          `Épreuve Boss ${outcome.ascensionResult.toCode} vaincue (${outcome.ascensionResult.actualMin} min / ${outcome.ascensionResult.timeLimitMin} min)`
        );
      } else {
        extraWins.push(
          `Épreuve Boss ${outcome.ascensionResult.toCode} non validée : ${outcome.ascensionResult.failureReasons[0]}`
        );
      }
    }
    if (outcome.earnedSpeedBonus) {
      extraWins.push(`Bonus Vitesse débloqué : -${speedDaysLabel}j sur le temps de passage de rang`);
    } else if (integrity.eligibleForSpeedBonus) {
      extraWins.push(
        `Séance Éclair vérifiée (${outcome.fastSessionsCountThisWeek}/${activeRules.speedBonusSessionsPerWeek} cette semaine -> -${speedDaysLabel}j)`
      );
    }
    if (outcome.redemptionCompleted && outcome.restoredRankCode) {
      extraWins.push(`Quête de Reconquête réussie : Rang ${outcome.restoredRankCode} retrouvé`);
    } else if (outcome.redemptionProgressed && outcome.nextDiscipline.activeRedemptionQuest) {
      const rq = outcome.nextDiscipline.activeRedemptionQuest;
      extraWins.push(
        `Reconquête ${rq.lostRankCode} : ${rq.completedSessions}/${rq.targetSessions} séances validées`
      );
    }
    if (outcome.rejectedForCheat) {
      extraWins.push(`Intégrité ${integrity.score}% : séance non comptabilisée pour le rang`);
    }
    completed.microWins = [...extraWins, ...completed.microWins].slice(0, 4);

    const nextWorkouts = [...state.workouts, completed];
    const nextDays = outcome.nextRankDays;
    const prevRankCode = outcome.prevRankCode;
    const nextRank = computeAscensionGateStatus(
      nextDays,
      outcome.nextDiscipline,
      state.ascensionTrials
    ).effectiveTier;
    const rankedUp = outcome.rankedUp;
    const crossedMajorRank = outcome.crossedMajorRank;

    setState((prev) => {
      const updatedQuests = prev.friendQuests.map((q) => {
        if (q.completed) return q;
        const delta =
          q.type === 'sessions'
            ? 1
            : q.type === 'tonnage'
            ? completed.totalVolumeKg
            : q.type === 'minutes'
            ? completed.durationMin
            : 25;
        const participants = q.participants.map((p) =>
          p.isUser ? { ...p, contribution: p.contribution + delta, rankCode: nextRank.code } : p
        );
        const total = participants.reduce((a, p) => a + p.contribution, 0);
        return { ...q, participants, completed: total >= q.target };
      });

      let challengeBonusXp = 0;
      const updatedCoachChallenges = prev.coachChallenges.map((ch) => {
        if (!ch.isActive || !ch.userJoined || ch.userCompleted) return ch;
        const delta =
          ch.goalType === 'minutes'
            ? completed.durationMin
            : ch.goalType === 'sessions' || ch.goalType === 'days'
            ? 1
            : 0;
        if (delta <= 0) return ch;
        const nextProg = Math.min(ch.targetValue, ch.userProgress + delta);
        const justDone = nextProg >= ch.targetValue;
        if (justDone) challengeBonusXp += ch.rewardXp;
        return { ...ch, userProgress: nextProg, userCompleted: justDone };
      });

      const nextFeed = rankedUp
        ? [
            buildUserPromotionBanner(prev.profile, prevRankCode, nextRank.code, Math.floor(nextDays)),
            ...prev.rankUpFeed.filter((e) => !e.isUser),
          ]
        : prev.rankUpFeed;

      return {
        ...prev,
        activeWorkout: null,
        workouts: nextWorkouts,
        rankDiscipline: outcome.nextDiscipline,
        friendQuests: updatedQuests,
        coachChallenges: updatedCoachChallenges,
        rankUpFeed: nextFeed,
        profile: {
          ...prev.profile,
          rankDays: nextDays,
          xp:
            prev.profile.xp +
            (outcome.rejectedForCheat ? 0 : completed.xpEarned) +
            (rankedUp ? 120 : 0) +
            (outcome.earnedSpeedBonus ? 100 : 0) +
            outcome.ascensionRewardXp +
            challengeBonusXp,
          streakShields: prev.profile.streakShields + (crossedMajorRank ? 1 : 0),
          highestRankCode:
            nextRank.index >
            computeAscensionGateStatus(
              getEffectiveRankDays(prev.profile, prev.workouts, prev.restDays),
              prev.rankDiscipline,
              prev.ascensionTrials
            ).effectiveTier.index
              ? nextRank.code
              : prev.profile.highestRankCode ?? nextRank.code,
        },
      };
    });

    setPlayerOpen(false);
    if (rankedUp) {
      setPendingPromotion({
        fromCode: prevRankCode,
        toCode: nextRank.code,
        streakDays: Math.floor(nextDays),
      });
      void publishRankUpRemote({
        fromCode: prevRankCode,
        toCode: nextRank.code,
        toLetter: nextRank.letter,
        toLevel: nextRank.level,
        streakDays: Math.floor(nextDays),
      }).then(() => refreshFromSupabase());
    } else {
      setShareModalWorkout({ workout: completed, justFinished: true });
    }
    void syncMemberProfileRemote({
      consecutiveDays: Math.floor(nextDays),
      xp: state.profile.xp + (outcome.rejectedForCheat ? 0 : completed.xpEarned) + (rankedUp ? 120 : 0),
      statusNote: outcome.earnedSpeedBonus
        ? `Bonus vitesse -${speedDaysLabel}j débloqué (${completed.name})`
        : `Séance « ${completed.name} » validée (${integrity.score}% intégrité)`,
    });
    for (const ch of state.coachChallenges) {
      if (!ch.isActive || !ch.userJoined || ch.userCompleted) continue;
      const delta =
        ch.goalType === 'minutes'
          ? completed.durationMin
          : ch.goalType === 'sessions' || ch.goalType === 'days'
          ? 1
          : 0;
      if (delta > 0) {
        void joinOrProgressChallengeRemote(ch.id, delta);
      }
    }
  };

  const handleDiscardWorkout = () => {
    setState((prev) => ({ ...prev, activeWorkout: null }));
    setPlayerOpen(false);
  };

  const handleSavePinnedNote = (exerciseId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      pinnedNotes: { ...prev.pinnedNotes, [exerciseId]: note },
    }));
  };

  const handleLogRestDay = () => {
    const t = todayISO();
    if (state.restDays.some((r) => r.date === t)) return;

    const weekKey = getISOWeekKey(t);
    const restDaysThisWeek = state.restDays.filter((r) => getISOWeekKey(r.date) === weekKey).length;
    const trainedToday = state.workouts.some((w) => w.finishedAt.slice(0, 10) === t);

    const prevDays = getEffectiveRankDays(state.profile, state.workouts, state.restDays);
    const baseDisc = state.rankDiscipline ?? createInitialRankDiscipline(t);
    const prevGate = computeAscensionGateStatus(prevDays, baseDisc, state.ascensionTrials);
    const prevRank = prevGate.effectiveTier;
    const nextRestDays = [...state.restDays, { date: t, xpEarned: 25, note: 'Repos validé' }];

    // Rest days protect against missed-day demotion; max 2 recovery days per week keep rank progression active
    // without allowing rest-day spamming to reach high ranks without training.
    const canAdvanceDay = !trainedToday && restDaysThisWeek < 2 && state.workouts.length > 0;
    const nextDays = canAdvanceDay ? Math.round((prevDays + 1) * 10) / 10 : prevDays;

    // Auto-promote on rest day ONLY if the Boss Ascension Trial & objectives for nextTier were ALREADY cleared!
    let nextDisc = {
      ...baseDisc,
      missedConsecutiveThisWeek: 0,
      missedDatesThisWeek: [],
      lastEvaluatedDate: t,
    };
    let gateAfter = computeAscensionGateStatus(nextDays, nextDisc, state.ascensionTrials);
    while (gateAfter.nextTier && gateAfter.daysReady && gateAfter.allTrialObjectivesMet) {
      const targetCode = gateAfter.nextTier.code;
      nextDisc = {
        ...nextDisc,
        unlockedRankCodes: nextDisc.unlockedRankCodes.includes(targetCode)
          ? nextDisc.unlockedRankCodes
          : [...nextDisc.unlockedRankCodes, targetCode],
        cleanSessionsSinceLastRank: 0,
        fastSessionsSinceLastRank: 0,
      };
      gateAfter = computeAscensionGateStatus(nextDays, nextDisc, state.ascensionTrials);
    }

    const nextRank = gateAfter.effectiveTier;
    const rankedUp = nextRank.index > prevRank.index;
    const crossedMajorRank = rankedUp && nextRank.letter !== prevRank.letter;

    setState((prev) => ({
      ...prev,
      restDays: nextRestDays,
      rankDiscipline: nextDisc,
      rankUpFeed: rankedUp
        ? [
            buildUserPromotionBanner(prev.profile, prevRank.code, nextRank.code, Math.floor(nextDays)),
            ...prev.rankUpFeed.filter((e) => !e.isUser),
          ]
        : prev.rankUpFeed,
      profile: {
        ...prev.profile,
        rankDays: nextDays,
        xp: prev.profile.xp + 25 + (rankedUp ? 120 : 0),
        streakShields: prev.profile.streakShields + (crossedMajorRank ? 1 : 0),
        highestRankCode: rankedUp ? nextRank.code : prev.profile.highestRankCode,
      },
    }));

    if (rankedUp) {
      setPendingPromotion({
        fromCode: prevRank.code,
        toCode: nextRank.code,
        streakDays: Math.floor(nextDays),
      });
    }
    void syncMemberProfileRemote({ consecutiveDays: Math.floor(nextDays) });
  };

  const handleCheerRankUp = (eventId: string) => {
    const already = state.rankUpFeed.find((e) => e.id === eventId)?.cheeredByUser;
    if (already) return;
    setState((prev) => ({
      ...prev,
      rankUpFeed: prev.rankUpFeed.map((e) =>
        e.id === eventId && !e.cheeredByUser
          ? { ...e, cheers: e.cheers + 1, cheeredByUser: true }
          : e
      ),
    }));
    void cheerRankUpRemote(eventId);
  };

  const handleRespectMember = (memberId: string) => {
    const already = state.squad.find((m) => m.id === memberId)?.cheeredByUser;
    if (already) return;
    setState((prev) => ({
      ...prev,
      squad: prev.squad.map((m) =>
        m.id === memberId && !m.cheeredByUser
          ? { ...m, respects: m.respects + 1, cheeredByUser: true }
          : m
      ),
    }));
    void respectMemberRemote(memberId);
  };

  const handleAddQuest = (quest: FriendQuest) => {
    setState((prev) => ({
      ...prev,
      friendQuests: [quest, ...prev.friendQuests],
    }));
  };

  const handleContributeQuest = (questId: string, amount: number) => {
    setState((prev) => {
      let bonusXp = 0;
      const friendQuests = prev.friendQuests.map((q) => {
        if (q.id !== questId || q.completed) return q;
        const participants = q.participants.map((p) =>
          p.isUser ? { ...p, contribution: p.contribution + amount } : p
        );
        const total = participants.reduce((a, p) => a + p.contribution, 0);
        const justDone = total >= q.target;
        if (justDone) bonusXp = q.rewardXp;
        return { ...q, participants, completed: justDone };
      });
      return {
        ...prev,
        friendQuests,
        profile: bonusXp > 0 ? { ...prev.profile, xp: prev.profile.xp + bonusXp } : prev.profile,
      };
    });
  };

  const handleNudgeQuestMember = (questId: string, participantId: string) => {
    setState((prev) => ({
      ...prev,
      friendQuests: prev.friendQuests.map((q) =>
        q.id !== questId
          ? q
          : {
              ...q,
              participants: q.participants.map((p) =>
                p.id === participantId ? { ...p, nudged: true } : p
              ),
            }
      ),
    }));
  };

  const handleCompleteDailyFlash = () => {
    const t = todayISO();
    setState((prev) => {
      const current = prev.dailyFlashByDate[t] ?? getDefaultDailyFlash(t);
      if (current.completed) return prev;
      return {
        ...prev,
        dailyFlashByDate: {
          ...prev.dailyFlashByDate,
          [t]: { ...current, completed: true },
        },
        profile: {
          ...prev.profile,
          xp: prev.profile.xp + current.bonusXp,
        },
      };
    });
  };

  const handleAddMeasurement = (m: BodyMeasurement) => {
    setState((prev) => ({
      ...prev,
      measurements: [...prev.measurements, m],
      profile: { ...prev.profile, bodyweightKg: m.weightKg },
    }));
  };

  const handleAddProgressPhoto = (p: ProgressPhoto) => {
    setState((prev) => ({
      ...prev,
      progressPhotos: [...prev.progressPhotos, p],
    }));
  };

  const handleSaveCustomTemplate = (tpl: WorkoutTemplate) => {
    setState((prev) => ({ ...prev, customTemplates: [tpl, ...prev.customTemplates] }));
  };

  const handleDeleteCustomTemplate = (id: string) => {
    setState((prev) => ({
      ...prev,
      customTemplates: prev.customTemplates.filter((t) => t.id !== id),
    }));
  };

  const handleAddDuel = (duel: FriendDuel) => {
    setState((prev) => ({ ...prev, duels: [duel, ...prev.duels] }));
  };

  // --- Community & Coach Moderation Handlers (Optimistic + Supabase RPC) ---
  const handleToggleCoachAdmin = (enabled: boolean) => {
    setState((prev) => ({ ...prev, isCoachAdminView: enabled }));
  };

  const handleHydrateModerationLogs = useCallback((logs: ModerationLogEntry[]) => {
    setState((prev) => ({ ...prev, moderationLog: logs }));
  }, []);

  const handleCreatePost = (input: {
    content: string;
    channel: CommunityChannel;
    imageUrl?: string;
    workoutTag?: string;
    pinImmediately?: boolean;
  }) => {
    setState((prev) => createCommunityPostState(prev, input));
    if (onCoachPortal && state.isCoachAdminView) {
      void coachPublishPostRemote(input).then(() => refreshFromSupabase());
    } else {
      void memberCreatePostRemote({
        ...input,
        rankCode: streakRank.current.code,
      }).then(() => refreshFromSupabase());
    }
  };

  const handleDeletePost = (postId: string) => {
    setState((prev) => deleteCommunityPostState(prev, postId));
    if (onCoachPortal && state.isCoachAdminView) {
      void coachDeletePostRemote(postId).then(() => refreshFromSupabase());
    } else {
      void memberDeleteOwnPostRemote(postId).then(() => refreshFromSupabase());
    }
  };

  const handleTogglePinPost = (postId: string) => {
    setState((prev) => togglePinPostState(prev, postId));
    if (onCoachPortal && state.isCoachAdminView) {
      void coachTogglePinPostRemote(postId).then(() => refreshFromSupabase());
    }
  };

  const handleToggleLockComments = (postId: string) => {
    setState((prev) => toggleLockCommentsState(prev, postId));
    if (onCoachPortal && state.isCoachAdminView) {
      void coachToggleLockCommentsRemote(postId).then(() => refreshFromSupabase());
    }
  };

  const handleToggleLikePost = (postId: string) => {
    const existing = state.communityPosts.find((p) => p.id === postId);
    const delta: 1 | -1 = existing?.likedByUser ? -1 : 1;
    setState((prev) => toggleLikePostState(prev, postId));
    void togglePostLikeRemote(postId, delta);
  };

  const handleAddComment = (postId: string, content: string) => {
    setState((prev) => addCommentState(prev, postId, content));
    if (onCoachPortal && state.isCoachAdminView) {
      void coachPublishCommentRemote(postId, content).then(() => refreshFromSupabase());
    } else {
      void memberAddCommentRemote(postId, content, streakRank.current.code).then(() =>
        refreshFromSupabase()
      );
    }
  };

  const handleDeleteComment = (postId: string, commentId: string) => {
    setState((prev) => deleteCommentState(prev, postId, commentId));
    if (onCoachPortal && state.isCoachAdminView) {
      void coachDeleteCommentRemote(commentId).then(() => refreshFromSupabase());
    } else {
      void memberDeleteOwnCommentRemote(commentId).then(() => refreshFromSupabase());
    }
  };

  const handleToggleLikeComment = (postId: string, commentId: string) => {
    const cmt = state.communityPosts
      .find((p) => p.id === postId)
      ?.comments.find((c) => c.id === commentId);
    const delta: 1 | -1 = cmt?.likedByUser ? -1 : 1;
    setState((prev) => toggleLikeCommentState(prev, postId, commentId));
    void toggleCommentLikeRemote(commentId, delta);
  };

  const handleMuteMember = (memberId: string, duration: MuteDuration, reason?: string) => {
    setState((prev) => muteMemberState(prev, memberId, duration, reason));
    void coachMuteMemberRemote(memberId, duration, reason).then(() => refreshFromSupabase());
  };

  const handleUnmuteMember = (memberId: string) => {
    setState((prev) => unmuteMemberState(prev, memberId));
    void coachUnmuteMemberRemote(memberId).then(() => refreshFromSupabase());
  };

  const handleBanMember = (memberId: string, reason?: string, purgeContent?: boolean) => {
    setState((prev) => banMemberState(prev, memberId, reason, purgeContent));
    void coachBanMemberRemote(memberId, reason, purgeContent).then(() =>
      refreshFromSupabase()
    );
  };

  const handleUnbanMember = (memberId: string) => {
    setState((prev) => unbanMemberState(prev, memberId));
    void coachUnbanMemberRemote(memberId).then(() => refreshFromSupabase());
  };

  const handleUpdateCommunitySettings = (patch: Partial<CommunitySettings>) => {
    setState((prev) => updateCommunitySettingsState(prev, patch));
    void coachUpdateClubSettingsRemote(patch).then(() => refreshFromSupabase());
  };

  // --- Studio Coach (Challenges, Workouts, Shop, Focus Corps) Handlers ---
  const handleSaveCoachChallenge = (
    challenge: Omit<
      CoachChallenge,
      'id' | 'createdAt' | 'participantsCount' | 'userJoined' | 'userProgress'
    > & { id?: string; announceInClub?: boolean }
  ) => {
    setState((prev) => upsertCoachChallengeState(prev, challenge));
    void coachUpsertChallengeRemote(challenge).then(() => refreshFromSupabase());
  };

  const handleToggleCoachChallengeActive = (challengeId: string) => {
    setState((prev) => toggleCoachChallengeActiveState(prev, challengeId));
    void coachToggleChallengeActiveRemote(challengeId).then(() => refreshFromSupabase());
  };

  const handleDeleteCoachChallenge = (challengeId: string) => {
    setState((prev) => deleteCoachChallengeState(prev, challengeId));
    void coachDeleteChallengeRemote(challengeId).then(() => refreshFromSupabase());
  };

  const handleJoinCoachChallenge = (challengeId: string) => {
    setState((prev) => joinCoachChallengeState(prev, challengeId));
    void joinOrProgressChallengeRemote(challengeId, 0).then(() => refreshFromSupabase());
  };

  const handleLogCoachChallengeProgress = (challengeId: string) => {
    const ch = state.coachChallenges.find((c) => c.id === challengeId);
    setState((prev) => logCoachChallengeProgressState(prev, challengeId));
    if (ch) {
      void joinOrProgressChallengeRemote(challengeId, ch.stepAmount).then(() =>
        refreshFromSupabase()
      );
    }
  };

  const handleSaveCoachWorkout = (
    workout: Omit<CoachWorkout, 'id' | 'isCoachOfficial' | 'updatedAt'> & { id?: string }
  ) => {
    setState((prev) => upsertCoachWorkoutState(prev, workout));
    void coachUpsertWorkoutRemote(workout).then(() => refreshFromSupabase());
  };

  const handleDeleteCoachWorkout = (workoutId: string) => {
    setState((prev) => deleteCoachWorkoutState(prev, workoutId));
    void coachDeleteWorkoutRemote(workoutId).then(() => refreshFromSupabase());
  };

  const handleSaveCoachProduct = (product: Omit<CoachProduct, 'id'> & { id?: string }) => {
    setState((prev) => upsertCoachProductState(prev, product));
    void coachUpsertProductRemote(product).then(() => refreshFromSupabase());
  };

  const handleToggleProductStock = (productId: string) => {
    setState((prev) => toggleProductStockState(prev, productId));
    void coachToggleProductStockRemote(productId).then(() => refreshFromSupabase());
  };

  const handleDeleteCoachProduct = (productId: string) => {
    setState((prev) => deleteCoachProductState(prev, productId));
    void coachDeleteProductRemote(productId).then(() => refreshFromSupabase());
  };

  const handleUpdateWhatsappPhone = (phone: string) => {
    setState((prev) => ({ ...prev, shopWhatsappPhone: phone }));
    void coachUpdateClubSettingsRemote({ shopWhatsappPhone: phone }).then(() =>
      refreshFromSupabase()
    );
  };

  const handleSaveFocusWorkout = (workout: Omit<FocusWorkoutCard, 'id'> & { id?: string }) => {
    setState((prev) => upsertFocusWorkoutState(prev, workout));
    void coachUpsertFocusWorkoutRemote(workout).then(() => refreshFromSupabase());
  };

  const handleDeleteFocusWorkout = (workoutId: string) => {
    setState((prev) => deleteFocusWorkoutState(prev, workoutId));
    void coachDeleteFocusWorkoutRemote(workoutId).then(() => refreshFromSupabase());
  };

  const handleResetFocusWorkouts = () => {
    setState((prev) => resetFocusWorkoutsState(prev));
    void coachResetFocusWorkoutsRemote(FOCUS_WORKOUTS).then(() => refreshFromSupabase());
  };

  const handleSaveAscensionTrial = (trial: AscensionTrialSpec) => {
    const currentList = mergeAscensionTrials(state.ascensionTrials);
    const nextList = currentList.map((item) =>
      item.toCode === trial.toCode ? trial : item
    );
    setState((prev) => ({ ...prev, ascensionTrials: nextList }));
    void coachUpdateAscensionTrialsRemote(nextList).then(() => refreshFromSupabase());
  };

  const handleResetAscensionTrials = () => {
    const defaults = cloneDefaultAscensionTrials();
    setState((prev) => ({ ...prev, ascensionTrials: defaults }));
    void coachUpdateAscensionTrialsRemote(defaults).then(() => refreshFromSupabase());
  };

  const handleSaveRankRulesConfig = (rules: RankRulesConfig) => {
    const merged = mergeRankRulesConfig(rules);
    setState((prev) => ({ ...prev, rankRulesConfig: merged }));
    void coachUpdateRankRulesRemote(merged).then(() => refreshFromSupabase());
  };

  const handleUpdateCoachAuth = (creds: CoachCredentials) => {
    setState((prev) => ({ ...prev, coachAuth: creds }));
  };

  const handleCompleteSignup = (patch: Partial<UserProfile>) => {
    const today = todayISO();
    const freshProfile: UserProfile = {
      ...state.profile,
      ...patch,
      rankDays: 0,
      bonusStreakDays: 0,
      highestRankCode: 'E',
      streakShields: 1,
      xp: 0,
      joinedAt: today,
    };
    setState((prev) => ({
      ...prev,
      workouts: [],
      restDays: [],
      measurements: [{ id: 'm-init', date: today, weightKg: freshProfile.bodyweightKg }],
      rankDiscipline: createInitialRankDiscipline(today),
      profile: freshProfile,
      hasCreatedAccount: true,
      hasCompletedOnboarding: true,
      friendQuests: prev.friendQuests.map((q) => ({
        ...q,
        participants: q.participants.map((p) =>
          p.isUser
            ? {
                ...p,
                name: freshProfile.name,
                avatarUrl: freshProfile.avatarUrl,
                avatarPreset: freshProfile.avatarPreset ?? 'alex',
                rankCode: 'E',
                contribution: 0,
              }
            : p
        ),
      })),
      rankUpFeed: prev.rankUpFeed.filter((ev) => !ev.isUser),
      communityPosts: prev.communityPosts.map((p) => ({
        ...p,
        ...(p.authorId === USER_SELF_ID
          ? {
              authorName: freshProfile.name,
              authorHandle: freshProfile.handle,
              authorAvatarUrl: freshProfile.avatarUrl,
              authorAvatarPreset: freshProfile.avatarPreset ?? 'alex',
              authorRankCode: 'E',
            }
          : {}),
        comments: p.comments.map((c) =>
          c.authorId === USER_SELF_ID
            ? {
                ...c,
                authorName: freshProfile.name,
                authorHandle: freshProfile.handle,
                authorAvatarUrl: freshProfile.avatarUrl,
                authorAvatarPreset: freshProfile.avatarPreset ?? 'alex',
                authorRankCode: 'E',
              }
            : c
        ),
      })),
    }));
    setTab('training');

    if (isSupabaseConfigured) {
      void registerMemberRemote(freshProfile, 0).then(() => refreshFromSupabase());
    }
  };

  const handleUpdateProfile = (patch: Partial<UserProfile>) => {
    setState((prev) => {
      const nextProfile = { ...prev.profile, ...patch };
      return {
        ...prev,
        profile: nextProfile,
        // Keep active 24h Dashboard Spotlight & Community posts synced with user's latest photo & name!
        rankUpFeed: prev.rankUpFeed.map((ev) =>
          ev.isUser
            ? {
                ...ev,
                name: nextProfile.name,
                avatarUrl: nextProfile.avatarUrl,
                avatarPreset: nextProfile.avatarPreset ?? 'alex',
              }
            : ev
        ),
        communityPosts: prev.communityPosts.map((p) => ({
          ...p,
          ...(p.authorId === USER_SELF_ID
            ? {
                authorName: nextProfile.name,
                authorAvatarUrl: nextProfile.avatarUrl,
                authorAvatarPreset: nextProfile.avatarPreset ?? 'alex',
              }
            : {}),
          comments: p.comments.map((c) =>
            c.authorId === USER_SELF_ID
              ? {
                  ...c,
                  authorName: nextProfile.name,
                  authorAvatarUrl: nextProfile.avatarUrl,
                  authorAvatarPreset: nextProfile.avatarPreset ?? 'alex',
                }
              : c
          ),
        })),
      };
    });
    void syncMemberProfileRemote(patch).then(() => refreshFromSupabase());
  };

  const primaryNavItems: {
    id: MainTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'training', label: 'Entraînement', shortLabel: 'Séances', icon: Timer },
    { id: 'discover', label: 'Arène', shortLabel: 'Arène', icon: Swords },
    { id: 'community', label: 'Club', shortLabel: 'Club', icon: MessageSquare },
    { id: 'shop', label: 'Boutique', shortLabel: 'Boutique', icon: ShoppingBag },
    { id: 'report', label: 'Rapport', shortLabel: 'Rapport', icon: BarChart2 },
  ];

  const desktopTitleMap: Record<MainTab, string> = {
    training: 'Entraînement',
    discover: 'Arène',
    community: 'Club',
    shop: 'Boutique',
    report: 'Rapport',
    settings: 'Profil & Réglages',
  };

  // =========================================================================
  // ISOLATED COACH PORTAL ROUTE (/coach or #/coach)
  // Completely separated from athlete navigation & gated by Coach credentials
  // =========================================================================
  if (onCoachPortal) {
    return (
      <>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#09090B] text-zinc-400 flex items-center justify-center text-xs font-bold uppercase tracking-widest">
              Chargement du Portail Coach...
            </div>
          }
        >
          <CoachPortalApp
            state={state}
            onUpdateCoachAuth={handleUpdateCoachAuth}
            onSaveFocusWorkout={handleSaveFocusWorkout}
            onDeleteFocusWorkout={handleDeleteFocusWorkout}
            onResetFocusWorkouts={handleResetFocusWorkouts}
            onSaveChallenge={handleSaveCoachChallenge}
            onToggleChallengeActive={handleToggleCoachChallengeActive}
            onDeleteChallenge={handleDeleteCoachChallenge}
            onSaveWorkout={handleSaveCoachWorkout}
            onDeleteWorkout={handleDeleteCoachWorkout}
            onPreviewWorkout={handleOpenPreview}
            onSaveProduct={handleSaveCoachProduct}
            onToggleProductStock={handleToggleProductStock}
            onDeleteProduct={handleDeleteCoachProduct}
            onUpdateWhatsappPhone={handleUpdateWhatsappPhone}
            onSaveAscensionTrial={handleSaveAscensionTrial}
            onResetAscensionTrials={handleResetAscensionTrials}
            onSaveRankRulesConfig={handleSaveRankRulesConfig}
            onCreatePost={handleCreatePost}
            onDeletePost={handleDeletePost}
            onTogglePinPost={handleTogglePinPost}
            onToggleLockComments={handleToggleLockComments}
            onToggleLikePost={handleToggleLikePost}
            onAddComment={handleAddComment}
            onDeleteComment={handleDeleteComment}
            onToggleLikeComment={handleToggleLikeComment}
            onMuteMember={handleMuteMember}
            onUnmuteMember={handleUnmuteMember}
            onBanMember={handleBanMember}
            onUnbanMember={handleUnbanMember}
            onUpdateCommunitySettings={handleUpdateCommunitySettings}
            onSetCoachAdminFlag={handleToggleCoachAdmin}
            onHydrateModerationLogs={handleHydrateModerationLogs}
          />
        </Suspense>

        {previewWorkout && (
          <WorkoutPreviewScreen
            template={previewWorkout.template}
            coverImage={previewWorkout.coverImage}
            onBack={() => setPreviewWorkout(null)}
            onStart={(customized) => handleStartGuidedWorkout(customized)}
            onOpenAntiExcuse={() => setAntiExcuseOpen(true)}
          />
        )}

        {playerOpen && state.activeWorkout && (
          <GuidedWorkoutPlayer
            activeWorkout={state.activeWorkout}
            previousWorkouts={state.workouts}
            profile={state.profile}
            pinnedNotes={state.pinnedNotes}
            onUpdateWorkout={handleUpdateActiveWorkout}
            onSavePinnedNote={handleSavePinnedNote}
            onFinishWorkout={handleFinishWorkout}
            onMinimize={() => setPlayerOpen(false)}
            onDiscardWorkout={handleDiscardWorkout}
          />
        )}
      </>
    );
  }

  // =========================================================================
  // WELCOME & INSTANT ACCOUNT CREATION (Shown once — zero login ever needed!)
  // =========================================================================
  if (!state.hasCreatedAccount) {
    return (
      <WelcomeOnboardingView
        initialProfile={state.profile}
        onCompleteSignup={handleCompleteSignup}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col lg:flex-row">
      {/* Desktop Side Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-[#0D0D11] border-r border-zinc-800/70 p-5 justify-between z-30">
        <div className="space-y-8">
          <BrandLogo size="md" />
          <nav className="space-y-1">
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full px-3.5 py-2.5 rounded-2xl text-sm font-bold flex items-center gap-3 transition ${
                    active
                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900/70'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}

            <div className="my-3 border-t border-zinc-800/80" />

            <button
              onClick={() => setTab('settings')}
              className={`w-full px-3.5 py-2.5 rounded-2xl text-sm font-bold flex items-center gap-3 transition ${
                tab === 'settings'
                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-900/70'
              }`}
            >
              <User className="w-4 h-4" />
              Profil & Réglages
            </button>
          </nav>
        </div>

        <button
          onClick={handleOpenRanks}
          className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 hover:border-amber-500/40 flex items-center justify-between text-xs transition"
        >
          <span className="flex items-center gap-1.5 font-bold text-rose-400">
            <Flame className="w-4 h-4 fill-rose-500" /> {formatRankDays(consecutiveDays)}
          </span>
          <span className="flex items-center gap-1.5">
            <RankBadgeSvg code={streakRank.current.code} size="xs" showLevelDots={false} />
            <span className="font-extrabold uppercase" style={{ color: streakRank.current.color }}>
              {streakRank.current.code}
            </span>
          </span>
        </button>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-60 flex flex-col min-h-screen">
        {/* Clean Top App Bar */}
        <header className="sticky top-0 z-30 bg-[#09090B]/92 backdrop-blur-md px-4 py-3.5 flex items-center justify-between max-w-xl lg:max-w-3xl w-full mx-auto">
          <div className="lg:hidden">
            <BrandLogo size="sm" />
          </div>
          <div className="hidden lg:block font-display text-2xl font-extrabold uppercase tracking-wide text-white">
            {desktopTitleMap[tab]}
          </div>

          <div className="flex items-center gap-2">
            {isOffline && <WifiOff className="w-4 h-4 text-zinc-500" />}
            <button
              onClick={handleOpenRanks}
              className="flex items-center gap-1 text-rose-400 font-extrabold text-sm"
              title="Jours d’affilée"
            >
              <Flame className="w-4 h-4 fill-rose-500 text-rose-500" />
              <span>{formatRankDays(consecutiveDays)}</span>
            </button>
            <button
              onClick={handleOpenRanks}
              className={`pl-1 pr-2 py-0.5 rounded-full border text-[10px] font-black uppercase flex items-center gap-1 transition ${streakRank.current.bgClass} ${streakRank.current.borderClass}`}
              style={{ color: streakRank.current.color }}
              title={`Rang ${streakRank.current.code} ${streakRank.current.title}`}
            >
              <RankBadgeSvg code={streakRank.current.code} size="xs" showLevelDots={false} className="!w-4 !h-4" />
              <span>{streakRank.current.code}</span>
            </button>
            <button
              onClick={() => setTab('settings')}
              className={`rounded-full p-0.5 transition ${
                tab === 'settings' ? 'ring-2 ring-amber-400' : 'opacity-90 hover:opacity-100'
              }`}
              title="Mon Profil & Réglages"
              aria-label="Mon Profil et Réglages"
            >
              <AthleteAvatar
                name={state.profile.name}
                avatarUrl={state.profile.avatarUrl}
                avatarPreset={state.profile.avatarPreset}
                rankCode={streakRank.current.code}
                size="xs"
              />
            </button>
          </div>
        </header>

        {/* Active Tab Body */}
        <main className="flex-1 w-full max-w-xl lg:max-w-3xl mx-auto px-4 pt-1 pb-24 lg:py-4 lg:px-8">
          {tab === 'training' && (
            <TrainingHomeView
              state={state}
              onSelectWorkout={handleOpenPreview}
              onStartAscensionTrial={handleStartAscensionTrial}
              onOpenAntiExcuse={() => setAntiExcuseOpen(true)}
              onResumeActive={() => setPlayerOpen(true)}
              onCheerRankUp={handleCheerRankUp}
              onOpenRanks={handleOpenRanks}
              onQuickChallenge={handleQuickChallenge}
            />
          )}

          {tab === 'discover' && (
            <DiscoverView
              state={state}
              prefillChallenge={prefillChallenge}
              onClearPrefillChallenge={() => setPrefillChallenge(null)}
              onSelectWorkout={handleOpenPreview}
              onStartAscensionTrial={handleStartAscensionTrial}
              onOpenAntiExcuse={() => setAntiExcuseOpen(true)}
              onSaveCustomTemplate={handleSaveCustomTemplate}
              onDeleteCustomTemplate={handleDeleteCustomTemplate}
              onAddDuel={handleAddDuel}
              onAddQuest={handleAddQuest}
              onContributeQuest={handleContributeQuest}
              onNudgeQuestMember={handleNudgeQuestMember}
              onCompleteDailyFlash={handleCompleteDailyFlash}
              onRespectMember={handleRespectMember}
              onJoinCoachChallenge={handleJoinCoachChallenge}
              onLogCoachChallengeProgress={handleLogCoachChallengeProgress}
              onOpenShop={() => setTab('shop')}
            />
          )}

          {tab === 'community' && (
            <CommunityView
              state={{ ...state, isCoachAdminView: false }}
              onToggleCoachAdmin={() => {}}
              onCreatePost={handleCreatePost}
              onDeletePost={handleDeletePost}
              onTogglePinPost={handleTogglePinPost}
              onToggleLockComments={handleToggleLockComments}
              onToggleLikePost={handleToggleLikePost}
              onAddComment={handleAddComment}
              onDeleteComment={handleDeleteComment}
              onToggleLikeComment={handleToggleLikeComment}
              onMuteMember={handleMuteMember}
              onUnmuteMember={handleUnmuteMember}
              onBanMember={handleBanMember}
              onUnbanMember={handleUnbanMember}
              onUpdateSettings={handleUpdateCommunitySettings}
            />
          )}

          {tab === 'shop' && <ShopView state={state} />}

          {tab === 'report' && (
            <ReportView
              state={state}
              initialSection={reportTarget.section}
              initialBodyView={reportTarget.bodyView}
              onLogRestDay={handleLogRestDay}
              onOpenShareCard={(w) => setShareModalWorkout({ workout: w, justFinished: false })}
              onStartMuscleFocus={(tpl) => handleOpenPreview(tpl, '/images/coach/coach-hero.jpg')}
              onStartAscensionTrial={handleStartAscensionTrial}
              onAddMeasurement={handleAddMeasurement}
              onAddProgressPhoto={handleAddProgressPhoto}
            />
          )}

          {tab === 'settings' && (
            <SettingsView
              state={state}
              canInstallPWA={!!installPrompt}
              onInstallPWA={handleInstallPWA}
              onUpdateProfile={handleUpdateProfile}
              onResetDemo={() => {
                clearMemberIdentity();
                setState(createSeedState());
                void refreshFromSupabase();
              }}
            />
          )}
        </main>

        {/* Clean 5-Tab Mobile Bottom Bar */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0D0D11]/95 backdrop-blur-lg border-t border-zinc-800/80 px-1.5 pt-2 pb-safe">
          <div className="grid grid-cols-5 max-w-md mx-auto">
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex flex-col items-center justify-center py-1 relative transition ${
                    active ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-bold mt-1 truncate max-w-full">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Fullscreen Workout Preview */}
      {previewWorkout && (
        <WorkoutPreviewScreen
          template={previewWorkout.template}
          coverImage={previewWorkout.coverImage}
          onBack={() => setPreviewWorkout(null)}
          onStart={(customized) => handleStartGuidedWorkout(customized)}
          onOpenAntiExcuse={() => setAntiExcuseOpen(true)}
        />
      )}

      {/* Fullscreen Guided Workout Player */}
      {playerOpen && state.activeWorkout && (
        <GuidedWorkoutPlayer
          activeWorkout={state.activeWorkout}
          previousWorkouts={state.workouts}
          profile={state.profile}
          pinnedNotes={state.pinnedNotes}
          onUpdateWorkout={handleUpdateActiveWorkout}
          onSavePinnedNote={handleSavePinnedNote}
          onFinishWorkout={handleFinishWorkout}
          onMinimize={() => setPlayerOpen(false)}
          onDiscardWorkout={handleDiscardWorkout}
        />
      )}

      {/* Anti-Excuse Modal */}
      <AntiExcuseModal
        open={antiExcuseOpen}
        onClose={() => setAntiExcuseOpen(false)}
        baseTemplate={defaultBaseTemplate}
        onLaunchExcuseWorkout={(excuse) =>
          handleStartGuidedWorkout(defaultBaseTemplate, { excuseMode: excuse })
        }
      />

      {/* Victory & Share Card Modal */}
      <ShareCardModal
        workout={shareModalWorkout?.workout ?? null}
        profile={state.profile}
        consecutiveDays={consecutiveDays}
        fastSessionsThisWeek={state.rankDiscipline?.fastVerifiedDatesThisWeek?.length ?? 0}
        speedBonusClaimedThisWeek={Boolean(state.rankDiscipline?.speedBonusClaimedThisWeek)}
        speedBonusSessionsPerWeek={state.rankRulesConfig.speedBonusSessionsPerWeek}
        speedBonusDaysReduction={state.rankRulesConfig.speedBonusDaysReduction}
        isJustFinished={shareModalWorkout?.justFinished}
        onClose={() => setShareModalWorkout(null)}
      />

      {/* Live Rank-Up Celebration Modal */}
      <RankUpCelebrationModal
        promotion={pendingPromotion}
        profile={state.profile}
        onClose={() => setPendingPromotion(null)}
        onViewDashboard={() => {
          setPendingPromotion(null);
          setTab('training');
        }}
      />
    </div>
  );
}

export default App;
