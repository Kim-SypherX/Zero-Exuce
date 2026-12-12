import React, { useMemo, useState } from 'react';
import {
  ShieldAlert,
  Flame,
  Swords,
  Plus,
  Check,
  ChevronRight,
  Lock,
  Unlock,
  X,
  Trash2,
  Play,
  Users,
  Zap,
  Heart,
  BellRing,
  Share2,
  Trophy,
  Clock,
  Sparkles,
  Calendar,
  ShoppingBag,
} from 'lucide-react';
import {
  AppState,
  AscensionTrialSpec,
  FriendDuel,
  FriendQuest,
  RankCode,
  RankLetter,
  WorkoutTemplate,
} from '../types';
import {
  ACTIVE_COMMUNITY_RAID,
  PROGRAMS,
} from '../data/programs';
import { EXERCISES, EXERCISE_MAP } from '../data/exercises';
import {
  computeSmartStreak,
  getDefaultDailyFlash,
  getEffectiveRankDays,
  getRankTierByCode,
  getStreakRank,
  todayISO,
  uid,
} from '../engine/trainingEngine';
import { AthleteAvatar } from './AthleteAvatar';
import { RankBadgeSvg } from './RankBadgeSvg';
import { AscensionTrialCard } from './AscensionTrialCard';
import { computeAscensionGateStatus } from '../engine/ascensionQuests';
import { playPRCue, playSetCompleteCue, vibrate } from '../utils/audio';

interface DiscoverViewProps {
  state: AppState;
  prefillChallenge?: {
    name: string;
    rankCode: RankCode;
    avatarPreset: string;
    avatarUrl?: string;
  } | null;
  onClearPrefillChallenge?: () => void;
  onSelectWorkout: (tpl: WorkoutTemplate, coverImage?: string) => void;
  onStartAscensionTrial?: (trial: AscensionTrialSpec) => void;
  onOpenAntiExcuse: () => void;
  onSaveCustomTemplate: (tpl: WorkoutTemplate) => void;
  onDeleteCustomTemplate: (id: string) => void;
  onAddDuel: (duel: FriendDuel) => void;
  onAddQuest: (quest: FriendQuest) => void;
  onContributeQuest: (questId: string, amount: number) => void;
  onNudgeQuestMember: (questId: string, participantId: string) => void;
  onCompleteDailyFlash: () => void;
  onRespectMember: (memberId: string) => void;
  onJoinCoachChallenge: (challengeId: string) => void;
  onLogCoachChallengeProgress: (challengeId: string) => void;
  onOpenShop: () => void;
}

const FUN_STAKES = [
  'Le perdant fait 50 burpees',
  'Shake protéiné offert',
  '100 pompes filmées',
  'Zéro sucre pendant 48h',
  'Badge Vainqueur 7 jours',
];

const QUEST_PRESETS: {
  id: string;
  title: string;
  type: FriendQuest['type'];
  target: number;
  unit: string;
  stepAmount: number;
  deadlineHours: number;
  rewardXp: number;
  rewardLabel: string;
}[] = [
  {
    id: 'qp-pushups',
    title: '300 Pompes en Équipe',
    type: 'pushups',
    target: 300,
    unit: 'pompes',
    stepAmount: 25,
    deadlineHours: 48,
    rewardXp: 180,
    rewardLabel: '+180 XP & Badge Frères d’Acier',
  },
  {
    id: 'qp-sessions',
    title: '6 Séances Zéro Excuse',
    type: 'sessions',
    target: 6,
    unit: 'séances',
    stepAmount: 1,
    deadlineHours: 72,
    rewardXp: 220,
    rewardLabel: '+220 XP & +1 Bouclier Série',
  },
  {
    id: 'qp-tonnage',
    title: '20 Tonnes Cumulées',
    type: 'tonnage',
    target: 20000,
    unit: 'kg',
    stepAmount: 2500,
    deadlineHours: 72,
    rewardXp: 240,
    rewardLabel: '+240 XP & Aura Force',
  },
  {
    id: 'qp-minutes',
    title: '120 min d’Effort Pur',
    type: 'minutes',
    target: 120,
    unit: 'min',
    stepAmount: 15,
    deadlineHours: 48,
    rewardXp: 170,
    rewardLabel: '+170 XP & Badge Endurance',
  },
];

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  state,
  prefillChallenge,
  onClearPrefillChallenge,
  onSelectWorkout,
  onStartAscensionTrial,
  onOpenAntiExcuse,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
  onAddDuel,
  onAddQuest,
  onContributeQuest,
  onNudgeQuestMember,
  onCompleteDailyFlash,
  onRespectMember,
  onJoinCoachChallenge,
  onLogCoachChallengeProgress,
  onOpenShop,
}) => {
  const [subTab, setSubTab] = useState<'arena' | 'programs'>('arena');
  const [rankFilter, setRankFilter] = useState<'ALL' | RankLetter>('ALL');
  const [toast, setToast] = useState<string | null>(null);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customExIds, setCustomExIds] = useState<string[]>(['bench_press', 'pullups', 'goblet_squat']);

  const [duelOpen, setDuelOpen] = useState(false);
  const [opponent, setOpponent] = useState('');
  const [opponentPreset, setOpponentPreset] = useState('kader');
  const [opponentAvatarUrl, setOpponentAvatarUrl] = useState<string | undefined>(undefined);
  const [opponentRankCode, setOpponentRankCode] = useState<RankCode>('B');
  const [metric, setMetric] = useState<'streak' | 'consistency' | 'progression'>('streak');
  const [stake, setStake] = useState(FUN_STAKES[0]);

  const [questOpen, setQuestOpen] = useState(false);
  const [questPresetIdx, setQuestPresetIdx] = useState(0);
  const [selectedFriends, setSelectedFriends] = useState<string[]>(['sq-kader']);
  const [customFriendName, setCustomFriendName] = useState('');

  React.useEffect(() => {
    if (prefillChallenge) {
      setSubTab('arena');
      setOpponent(prefillChallenge.name);
      setOpponentRankCode(prefillChallenge.rankCode);
      setOpponentPreset(prefillChallenge.avatarPreset);
      setOpponentAvatarUrl(prefillChallenge.avatarUrl);
      setDuelOpen(true);
      onClearPrefillChallenge?.();
    }
  }, [prefillChallenge, onClearPrefillChallenge]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const today = todayISO();
  const dailyFlash = state.dailyFlashByDate[today] ?? getDefaultDailyFlash(today);

  const consecutiveDays = useMemo(
    () => getEffectiveRankDays(state.profile, state.workouts, state.restDays),
    [state.profile, state.workouts, state.restDays]
  );

  const ascensionGate = useMemo(
    () => computeAscensionGateStatus(consecutiveDays, state.rankDiscipline, state.ascensionTrials),
    [consecutiveDays, state.rankDiscipline, state.ascensionTrials]
  );
  const userRank = useMemo(
    () => ({
      current: ascensionGate.effectiveTier,
      next: ascensionGate.nextTier,
      daysToNext: ascensionGate.daysRemaining,
      progressPct: ascensionGate.progressPct,
    }),
    [ascensionGate]
  );
  const activeRedemption =
    state.rankDiscipline?.activeRedemptionQuest &&
    !state.rankDiscipline.activeRedemptionQuest.completed &&
    !state.rankDiscipline.activeRedemptionQuest.failed
      ? state.rankDiscipline.activeRedemptionQuest
      : null;

  const userWeeklyKg = useMemo(() => {
    const cutoff = Date.now() - 7 * 86400000;
    return state.workouts
      .filter((w) => new Date(w.finishedAt).getTime() >= cutoff)
      .reduce((acc, w) => acc + w.totalVolumeKg, 0);
  }, [state.workouts]);

  const streak = useMemo(
    () => computeSmartStreak(state.workouts, state.restDays, state.profile),
    [state.workouts, state.restDays, state.profile]
  );

  // Full live Leaderboard combining Club Squad + current User sorted by consecutiveDays!
  const leaderboard = useMemo(() => {
    const userRow = {
      id: 'user-self',
      name: state.profile.name,
      handle: state.profile.handle,
      avatarUrl: state.profile.avatarUrl,
      avatarPreset: state.profile.avatarPreset ?? 'alex',
      consecutiveDays,
      weeklySessions: streak.thisWeekSessions,
      respects: 42,
      cheeredByUser: false,
      statusNote: `Objectif ${userRank.next ? `Rang ${userRank.next.code}` : 'Aura S PRIME'}`,
      isUser: true,
      isCoach: false,
      rank: userRank.current,
    };

    const others = state.squad
      .filter((m) => !m.isBanned)
      .map((m) => ({
        ...m,
        rank: getStreakRank(m.consecutiveDays).current,
      }));

    return (state.profile.isBanned ? others : [userRow, ...others]).sort(
      (a, b) => b.consecutiveDays - a.consecutiveDays
    );
  }, [state.squad, state.profile, consecutiveDays, streak.thisWeekSessions, userRank]);

  const filteredLeaderboard = useMemo(() => {
    if (rankFilter === 'ALL') return leaderboard;
    return leaderboard.filter((m) => m.rank.letter === rankFilter);
  }, [leaderboard, rankFilter]);

  const totalRaidKg = ACTIVE_COMMUNITY_RAID.baseCommunityKg + userWeeklyKg;
  const bossDamagePct = Math.min(100, Math.round((totalRaidKg / ACTIVE_COMMUNITY_RAID.targetKg) * 100));

  const openDuelFor = (name: string, rankCode: RankCode, preset: string, avatarUrl?: string) => {
    setOpponent(name);
    setOpponentRankCode(rankCode);
    setOpponentPreset(preset);
    setOpponentAvatarUrl(avatarUrl);
    setDuelOpen(true);
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || customExIds.length === 0) return;
    onSaveCustomTemplate({
      id: uid('custom_tpl'),
      name: customName.trim(),
      subtitle: `${customExIds.length} exercices`,
      focus: 'Perso',
      estimatedMin: customExIds.length * 6,
      environment: 'gym',
      isCustom: true,
      exercises: customExIds.map((id) => ({
        exerciseId: id,
        sets: 2,
        repsMin: 10,
        repsMax: 12,
        restSec: EXERCISE_MAP[id]?.defaultRestSec ?? 45,
      })),
    });
    setCustomName('');
    setBuilderOpen(false);
  };

  const handleCreateDuel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opponent.trim()) return;
    const consistencyPct = Math.min(100, Math.round((streak.thisWeekSessions / Math.max(1, streak.weeklyGoal)) * 100));
    const oppSquad = state.squad.find((m) => m.name.toLowerCase() === opponent.trim().toLowerCase());
    const oppRankCode = oppSquad ? getStreakRank(oppSquad.consecutiveDays).current.code : opponentRankCode;

    onAddDuel({
      id: uid('duel'),
      opponentName: opponent.trim(),
      opponentRank: oppRankCode,
      opponentRankCode: oppRankCode,
      opponentAvatarPreset: oppSquad?.avatarPreset ?? opponentPreset,
      opponentAvatarUrl: oppSquad?.avatarUrl ?? opponentAvatarUrl,
      stake,
      metric,
      metricLabel:
        metric === 'streak'
          ? 'Jours d’affilée'
          : metric === 'consistency'
          ? 'Constance Hebdo'
          : 'Surcharge %',
      userScore:
        metric === 'streak'
          ? consecutiveDays
          : metric === 'consistency'
          ? consistencyPct
          : 6.2,
      opponentScore:
        metric === 'streak'
          ? oppSquad?.consecutiveDays ?? Math.max(2, consecutiveDays)
          : metric === 'consistency'
          ? 65
          : 5.4,
      unit: metric === 'streak' ? 'j' : '%',
      daysLeft: 7,
    });
    playSetCompleteCue();
    showToast(`Défi lancé contre ${opponent.trim()} !`);
    setOpponent('');
    setDuelOpen(false);
  };

  const handleCreateQuest = (e: React.FormEvent) => {
    e.preventDefault();
    const preset = QUEST_PRESETS[questPresetIdx];
    const participants: FriendQuest['participants'] = [
      {
        id: 'user',
        name: state.profile.name,
        avatarUrl: state.profile.avatarUrl,
        avatarPreset: state.profile.avatarPreset ?? 'alex',
        rankCode: userRank.current.code,
        contribution: 0,
        isUser: true,
      },
    ];

    for (const fId of selectedFriends) {
      const m = state.squad.find((s) => s.id === fId);
      if (m) {
        participants.push({
          id: m.id,
          name: m.name,
          avatarUrl: m.avatarUrl,
          avatarPreset: m.avatarPreset,
          rankCode: getStreakRank(m.consecutiveDays).current.code,
          contribution: Math.round(preset.target * 0.12),
        });
      }
    }

    if (customFriendName.trim()) {
      participants.push({
        id: uid('friend'),
        name: customFriendName.trim(),
        avatarPreset: 'tarek',
        rankCode: 'E+',
        contribution: 0,
      });
    }

    if (participants.length < 2) return;

    onAddQuest({
      id: uid('quest'),
      title: preset.title,
      type: preset.type,
      target: preset.target,
      unit: preset.unit,
      stepAmount: preset.stepAmount,
      deadlineHours: preset.deadlineHours,
      rewardXp: preset.rewardXp,
      rewardLabel: preset.rewardLabel,
      participants,
    });
    playPRCue();
    showToast(`Quête « ${preset.title} » lancée !`);
    setCustomFriendName('');
    setQuestOpen(false);
  };

  const handleShareQuestInvite = async (q: FriendQuest) => {
    const text = `ZERO EXCUSE — Rejoins ma quête "${q.title}" (${q.target} ${q.unit} en ${q.deadlineHours}h) ! Zéro excuse, on valide ensemble.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: q.title, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      showToast('Invitation copiée dans le presse-papiers !');
    } catch {
      showToast('Prêt à partager avec tes amis !');
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Subtle Live Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs shadow-2xl flex items-center gap-1.5 animate-pop-in">
          <Sparkles className="w-3.5 h-3.5" /> {toast}
        </div>
      )}

      {/* Clean 2-Segment Toggle keeping each view airy & scannable */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
        <button
          onClick={() => setSubTab('arena')}
          className={`py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition ${
            subTab === 'arena' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Arène & Quêtes
        </button>
        <button
          onClick={() => setSubTab('programs')}
          className={`py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition ${
            subTab === 'programs' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Programmes
        </button>
      </div>

      {subTab === 'arena' ? (
        <div className="space-y-6">
          {/* QUÊTE DE RECONQUÊTE (Affichée dès perte de rang après 3 absences consécutives) */}
          {activeRedemption && (
            <section className="rounded-3xl bg-gradient-to-br from-rose-500/20 via-[#191116] to-[#111115] border border-rose-500/50 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[10px] font-black uppercase tracking-wider text-rose-300">
                    <ShieldAlert className="w-3 h-3" /> Quête de Reconquête • {activeRedemption.durationDays} jours
                  </span>
                  <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                    {activeRedemption.title}
                  </h2>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {activeRedemption.description}
                  </p>
                </div>
                <RankBadgeSvg code={activeRedemption.lostRankCode} size="sm" />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-zinc-400">Progression vérifiée</span>
                  <span className="text-amber-300">
                    {activeRedemption.completedSessions} / {activeRedemption.targetSessions} séances
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-zinc-950 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                    style={{
                      width: `${Math.round(
                        (activeRedemption.completedSessions / Math.max(1, activeRedemption.targetSessions)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </section>
          )}

          {/* QUÊTE D'ASCENSION POUR PASSER AU RANG SUPÉRIEUR */}
          {onStartAscensionTrial && (
            <AscensionTrialCard
              gate={ascensionGate}
              attemptsCount={
                ascensionGate.trial
                  ? state.rankDiscipline?.trialAttemptsByTarget?.[ascensionGate.trial.toCode] ?? 0
                  : 0
              }
              onStartTrial={onStartAscensionTrial}
            />
          )}

          {/* 0. DÉFIS OFFICIELS LANCÉS PAR COACH ZE (Noël, Fin d'Année, Abdos 1 Mois...) */}
          {state.coachChallenges.filter((c) => c.isActive).length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" /> Défis Officiels Coach
                </h2>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                  {state.coachChallenges.filter((c) => c.isActive).length} en cours
                </span>
              </div>

              <div className="space-y-3">
                {state.coachChallenges
                  .filter((c) => c.isActive)
                  .map((ch) => {
                    const pct = Math.min(
                      100,
                      Math.round((ch.userProgress / Math.max(1, ch.targetValue)) * 100)
                    );
                    const done = ch.userCompleted || ch.userProgress >= ch.targetValue;
                    const linkedCoachWk = ch.linkedWorkoutId
                      ? state.coachWorkouts.find((w) => w.id === ch.linkedWorkoutId)
                      : undefined;
                    const linkedFocusWk =
                      !linkedCoachWk && ch.linkedWorkoutId
                        ? state.focusWorkouts.find((w) => w.id === ch.linkedWorkoutId)
                        : undefined;
                    const linkedWorkout = linkedCoachWk ?? linkedFocusWk;
                    const linkedCover = linkedCoachWk?.coverImage ?? linkedFocusWk?.thumbnail;
                    const borderTone =
                      ch.theme === 'crimson'
                        ? 'border-rose-500/45 from-rose-500/15'
                        : ch.theme === 'emerald'
                        ? 'border-emerald-500/45 from-emerald-500/15'
                        : ch.theme === 'sky'
                        ? 'border-sky-500/45 from-sky-500/15'
                        : 'border-amber-500/45 from-amber-500/15';

                    return (
                      <div
                        key={ch.id}
                        className={`rounded-3xl bg-gradient-to-br ${borderTone} via-[#131317] to-[#111115] border p-4 space-y-3`}
                      >
                        <div className="flex items-start gap-3">
                          <img
                            src={ch.coverImage || '/images/coach/coach-hero.jpg'}
                            alt={ch.title}
                            className="w-16 h-16 rounded-2xl object-cover object-top shrink-0 border border-white/10"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" /> {ch.durationDays} jours
                              </span>
                              <span>•</span>
                              <span className="text-zinc-300">{ch.participantsCount} inscrits</span>
                            </div>
                            <h3 className="font-display text-xl font-extrabold uppercase text-white leading-tight mt-0.5">
                              {ch.title}
                            </h3>
                            <p className="text-[11px] text-zinc-300 mt-0.5 line-clamp-2">
                              {ch.subtitle}
                            </p>
                          </div>
                        </div>

                        {ch.userJoined && (
                          <div className="space-y-1">
                            <div className="h-2 rounded-full bg-zinc-950 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  done
                                    ? 'bg-emerald-400'
                                    : 'bg-gradient-to-r from-amber-400 to-rose-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[11px] font-bold">
                              <span className="text-white">
                                {ch.userProgress.toLocaleString('fr-FR')} /{' '}
                                {ch.targetValue.toLocaleString('fr-FR')} {ch.unitLabel}
                              </span>
                              <span className={done ? 'text-emerald-400' : 'text-amber-400'}>
                                {done ? 'Défi accompli' : `${pct}%`}
                              </span>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                          <span className="text-[11px] font-bold text-amber-300">
                            {ch.rewardLabel}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {linkedWorkout && (
                              <button
                                onClick={() => onSelectWorkout(linkedWorkout, linkedCover)}
                                className="px-3 py-1.5 rounded-full bg-zinc-950 border border-zinc-700 text-[11px] font-extrabold text-zinc-200 hover:text-amber-300 flex items-center gap-1"
                              >
                                <Play className="w-3 h-3 fill-current" /> Séance
                              </button>
                            )}
                            {!ch.userJoined ? (
                              <button
                                onClick={() => {
                                  playSetCompleteCue();
                                  onJoinCoachChallenge(ch.id);
                                  showToast(`Inscrit au défi « ${ch.title} » !`);
                                }}
                                className="px-3.5 py-1.5 rounded-full bg-amber-500 text-zinc-950 text-[11px] font-extrabold uppercase active:scale-95 transition"
                              >
                                Rejoindre
                              </button>
                            ) : !done ? (
                              <button
                                onClick={() => {
                                  if (ch.userProgress + ch.stepAmount >= ch.targetValue) {
                                    playPRCue();
                                    showToast(`Défi terminé ! +${ch.rewardXp} XP`);
                                  } else {
                                    playSetCompleteCue();
                                    showToast(`+${ch.stepAmount} ${ch.unitLabel} validés !`);
                                  }
                                  onLogCoachChallengeProgress(ch.id);
                                }}
                                className="px-3.5 py-1.5 rounded-full bg-amber-500 text-zinc-950 text-[11px] font-extrabold uppercase active:scale-95 transition"
                              >
                                +{ch.stepAmount} {ch.unitLabel}
                              </button>
                            ) : (
                              <span className="px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-extrabold uppercase flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Validé
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </section>
          )}

          {/* 1. MISSION FLASH DU JOUR (24h Daily Bounty) */}
          <section
            className={`rounded-3xl border p-4 flex items-center justify-between gap-3 transition ${
              dailyFlash.completed
                ? 'bg-emerald-500/10 border-emerald-500/40'
                : 'bg-gradient-to-r from-amber-500/15 via-[#151418] to-[#111115] border-amber-500/40'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                  dailyFlash.completed
                    ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-400'
                    : 'bg-amber-500/20 border-amber-500/45 text-amber-400'
                }`}
              >
                {dailyFlash.completed ? <Check className="w-5 h-5 stroke-[3]" /> : <Zap className="w-5 h-5 fill-amber-400" />}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                  Mission Flash • +{dailyFlash.bonusXp} XP
                </p>
                <p className="text-sm font-extrabold text-white truncate">{dailyFlash.title}</p>
                <p className="text-[11px] text-zinc-400 truncate">{dailyFlash.targetLabel}</p>
              </div>
            </div>
            <button
              onClick={() => {
                if (!dailyFlash.completed) {
                  playSetCompleteCue();
                  onCompleteDailyFlash();
                  showToast(`+${dailyFlash.bonusXp} XP validés !`);
                }
              }}
              disabled={dailyFlash.completed}
              className={`px-3.5 py-2 rounded-full text-xs font-extrabold uppercase shrink-0 transition ${
                dailyFlash.completed
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500 text-zinc-950 hover:bg-amber-400 active:scale-95'
              }`}
            >
              {dailyFlash.completed ? 'Validée' : 'Valider'}
            </button>
          </section>

          {/* 2. QUÊTES ENTRE AMIS (Co-op Quests!) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                Quêtes entre Amis
              </h2>
              <button
                onClick={() => setQuestOpen(true)}
                className="px-3 py-1.5 rounded-full bg-amber-500 text-zinc-950 text-xs font-extrabold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Quête
              </button>
            </div>

            <div className="space-y-3">
              {state.friendQuests.map((q) => {
                const total = q.participants.reduce((acc, p) => acc + p.contribution, 0);
                const pct = Math.min(100, Math.round((total / Math.max(1, q.target)) * 100));
                const done = q.completed || total >= q.target;

                return (
                  <div
                    key={q.id}
                    className={`rounded-3xl border p-4 space-y-3 ${
                      done
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'bg-[#111115] border-zinc-800/90'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {done ? 'Quête accomplie' : `${q.deadlineHours}h restantes`} • {q.rewardLabel}
                        </span>
                        <h3 className="font-display text-xl font-extrabold uppercase text-white mt-0.5">
                          {q.title}
                        </h3>
                      </div>
                      <button
                        onClick={() => handleShareQuestInvite(q)}
                        className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-amber-400 shrink-0"
                        title="Inviter un ami"
                        aria-label="Inviter un ami"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Team Progress Bar */}
                    <div className="space-y-1">
                      <div className="h-2 rounded-full bg-zinc-950 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            done ? 'bg-emerald-400' : 'bg-gradient-to-r from-amber-400 to-rose-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] font-bold">
                        <span className="text-white">
                          {total.toLocaleString('fr-FR')} / {q.target.toLocaleString('fr-FR')} {q.unit}
                        </span>
                        <span className={done ? 'text-emerald-400' : 'text-amber-400'}>{pct}%</span>
                      </div>
                    </div>

                    {/* Teammates strip with live Ranks + Nudge */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                        {q.participants.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center gap-1.5 pr-2 pl-1 py-1 rounded-full bg-zinc-950 border border-zinc-800/90 shrink-0"
                          >
                            <AthleteAvatar
                              name={p.name}
                              avatarUrl={p.isUser ? state.profile.avatarUrl : p.avatarUrl}
                              avatarPreset={p.isUser ? state.profile.avatarPreset : p.avatarPreset}
                              rankCode={p.isUser ? userRank.current.code : p.rankCode}
                              size="xs"
                            />
                            <div className="leading-tight">
                              <p className="text-[10px] font-bold text-white">{p.isUser ? 'Toi' : p.name}</p>
                              <p className="text-[9px] text-zinc-400 font-semibold">
                                {p.contribution.toLocaleString('fr-FR')} {q.unit}
                              </p>
                            </div>
                            {!p.isUser && !done && (
                              <button
                                onClick={() => {
                                  vibrate(15);
                                  onNudgeQuestMember(q.id, p.id);
                                  showToast(`Rappel envoyé à ${p.name} !`);
                                }}
                                className={`ml-0.5 w-6 h-6 rounded-full flex items-center justify-center ${
                                  p.nudged
                                    ? 'bg-amber-500/20 text-amber-400'
                                    : 'bg-zinc-900 text-zinc-400 hover:text-amber-400'
                                }`}
                                title={`Motiver ${p.name}`}
                              >
                                <BellRing className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {!done && (
                        <button
                          onClick={() => {
                            if (total + q.stepAmount >= q.target) {
                              playPRCue();
                              showToast(`Quête validée ! +${q.rewardXp} XP`);
                            } else {
                              playSetCompleteCue();
                              showToast(`+${q.stepAmount} ${q.unit} ajoutés !`);
                            }
                            onContributeQuest(q.id, q.stepAmount);
                          }}
                          className="px-3 py-2 rounded-xl bg-amber-500 text-zinc-950 font-extrabold text-[11px] uppercase shrink-0 active:scale-95 transition"
                        >
                          +{q.stepAmount}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. DÉFIS 1v1 À ENJEU (Friendly Stakes Duels) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                Défis 1v1
              </h2>
              <button
                onClick={() => setDuelOpen(true)}
                className="px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs font-bold text-amber-400 flex items-center gap-1"
              >
                <Swords className="w-3.5 h-3.5" /> Défier
              </button>
            </div>

            <div className="space-y-2.5">
              {state.duels.slice(0, 3).map((d) => {
                const oppCode: RankCode = d.opponentRankCode ?? 'B+';
                const totalScore = Math.max(1, d.userScore + d.opponentScore);
                const userPct = Math.round((d.userScore / totalScore) * 100);

                return (
                  <div
                    key={d.id}
                    className="rounded-3xl bg-[#111115] border border-zinc-800/90 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold text-zinc-400">
                      <span className="uppercase tracking-wider text-amber-400">{d.metricLabel}</span>
                      <span>{d.daysLeft}j restants</span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AthleteAvatar
                          name={state.profile.name}
                          avatarUrl={state.profile.avatarUrl}
                          avatarPreset={state.profile.avatarPreset}
                          rankCode={userRank.current.code}
                          size="sm"
                          showRankTag
                        />
                        <div>
                          <p className="text-[11px] font-bold text-zinc-300">Toi</p>
                          <p className="font-display text-2xl font-extrabold text-amber-400 leading-none">
                            {d.userScore}{d.unit}
                          </p>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded-full bg-zinc-950 border border-zinc-800 text-[10px] font-black text-zinc-500">
                        VS
                      </span>

                      <div className="flex items-center gap-2 text-right">
                        <div>
                          <p className="text-[11px] font-bold text-zinc-300 truncate max-w-[85px]">{d.opponentName}</p>
                          <p className="font-display text-2xl font-extrabold text-white leading-none">
                            {d.opponentScore}{d.unit}
                          </p>
                        </div>
                        <AthleteAvatar
                          name={d.opponentName}
                          avatarUrl={d.opponentAvatarUrl}
                          avatarPreset={d.opponentAvatarPreset ?? 'kader'}
                          rankCode={oppCode}
                          size="sm"
                          showRankTag
                        />
                      </div>
                    </div>

                    {/* Tug of war progress bar */}
                    <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden flex">
                      <div className="bg-amber-400 h-full" style={{ width: `${userPct}%` }} />
                      <div className="bg-zinc-600 h-full flex-1" />
                    </div>

                    {d.stake && (
                      <div className="flex items-center gap-1.5 text-[11px] text-rose-300 font-semibold">
                        <Trophy className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span>Enjeu : {d.stake}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4. CLASSEMENT DU CLUB — TOUS LES PARTICIPANTS & RANGS VISIBLES */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                Classement Club
              </h2>
              <span className="text-[11px] font-bold text-zinc-500">
                {leaderboard.length} actifs
              </span>
            </div>

            {/* Clean Rank Letter Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(['ALL', 'S', 'A', 'B', 'E'] as const).map((f) => {
                const active = rankFilter === f;
                const badgeColor =
                  f === 'S'
                    ? '#FBBF24'
                    : f === 'A'
                    ? '#FB7185'
                    : f === 'B'
                    ? '#38BDF8'
                    : f === 'E'
                    ? '#D4D4D8'
                    : '#F59E0B';
                return (
                  <button
                    key={f}
                    onClick={() => setRankFilter(f)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold uppercase border shrink-0 transition ${
                      active
                        ? 'bg-zinc-900 text-white'
                        : 'bg-[#121216] border-zinc-800/90 text-zinc-400 hover:text-white'
                    }`}
                    style={active ? { borderColor: badgeColor, color: badgeColor } : undefined}
                  >
                    {f === 'ALL' ? 'Tous' : `Rang ${f}`}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              {filteredLeaderboard.map((m, idx) => {
                const globalPos = leaderboard.findIndex((x) => x.id === m.id) + 1;
                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-2xl border flex items-center gap-3 ${
                      m.isUser
                        ? 'bg-amber-500/10 border-amber-400/50'
                        : 'bg-[#111115] border-zinc-800/80'
                    }`}
                  >
                    <span
                      className={`w-5 text-center font-display text-lg font-extrabold shrink-0 ${
                        globalPos === 1
                          ? 'text-amber-400'
                          : globalPos === 2
                          ? 'text-zinc-200'
                          : globalPos === 3
                          ? 'text-rose-400'
                          : 'text-zinc-500'
                      }`}
                    >
                      {globalPos}
                    </span>

                    <AthleteAvatar
                      name={m.name}
                      avatarUrl={m.avatarUrl}
                      avatarPreset={m.avatarPreset}
                      rankCode={m.rank.code}
                      size="sm"
                      pulseRing={m.rank.letter === 'S' || m.isUser}
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold text-white truncate">
                          {m.isUser ? `${m.name} (Toi)` : m.name}
                        </p>
                        {m.isCoach && (
                          <span className="px-1.5 py-[1px] rounded bg-amber-500 text-zinc-950 text-[9px] font-black uppercase">
                            Coach
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate flex items-center gap-2">
                        <span className="text-rose-400 font-bold">{m.consecutiveDays}j d’affilée</span>
                        <span className="text-zinc-600">•</span>
                        <span className="truncate">{m.statusNote}</span>
                      </p>
                    </div>

                    <RankBadgeSvg code={m.rank.code} size="sm" />

                    {!m.isUser && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => {
                            if (!m.cheeredByUser) {
                              playSetCompleteCue();
                              onRespectMember(m.id);
                              showToast(`Bravo envoyé à ${m.name} !`);
                            }
                          }}
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${
                            m.cheeredByUser
                              ? 'bg-rose-500/20 border-rose-500/50 text-rose-400'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-rose-400'
                          }`}
                          title={`Féliciter ${m.name}`}
                          aria-label={`Féliciter ${m.name}`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${m.cheeredByUser ? 'fill-rose-400' : ''}`} />
                        </button>
                        <button
                          onClick={() => openDuelFor(m.name, m.rank.code, m.avatarPreset, m.avatarUrl)}
                          className="w-8 h-8 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-amber-400 flex items-center justify-center transition"
                          title={`Défier ${m.name}`}
                          aria-label={`Défier ${m.name}`}
                        >
                          <Swords className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    {m.isUser && idx >= 0 && (
                      <span className="text-[10px] font-extrabold uppercase text-amber-400 px-2">
                        Toi
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 5. RAID BOSS COMMUNAUTAIRE */}
          <section className="rounded-3xl bg-[#111115] border border-zinc-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-400 flex items-center gap-1">
                  <Flame className="w-3 h-3" /> {ACTIVE_COMMUNITY_RAID.title} • {ACTIVE_COMMUNITY_RAID.endsInDays}j
                </span>
                <h3 className="font-display text-xl font-extrabold uppercase text-white mt-0.5">
                  {ACTIVE_COMMUNITY_RAID.bossName}
                </h3>
              </div>
              <div className="text-right">
                <span className="font-display text-2xl font-extrabold text-amber-400">{bossDamagePct}%</span>
                <p className="text-[10px] text-zinc-500 flex items-center justify-end gap-1">
                  <Users className="w-3 h-3" /> {ACTIVE_COMMUNITY_RAID.participantsCount}
                </p>
              </div>
            </div>
            <div className="h-2 rounded-full bg-zinc-950 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400"
                style={{ width: `${bossDamagePct}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-zinc-400">
              <span>Ta contribution : <strong className="text-white">{userWeeklyKg.toLocaleString('fr-FR')} kg</strong></span>
              <span>{(totalRaidKg / 1000).toFixed(0)}k / 500k kg</span>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. ANTI-EXCUSE BANNER */}
          <button
            onClick={onOpenAntiExcuse}
            className="w-full rounded-3xl bg-gradient-to-r from-rose-600/25 via-[#181216] to-[#111115] border border-rose-500/40 p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display text-xl font-extrabold uppercase text-white">
                  Mode Anti-Excuse
                </p>
                <p className="text-xs text-zinc-400">
                  20 min • Pas de salle • Fatigué • 5 min
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-rose-400 shrink-0" />
          </button>

          {/* 2. PROGRAMMES HYBRIDES */}
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-extrabold uppercase text-white">
              Programmes Hybrides
            </h2>
            <div className="-mx-4 px-4 overflow-x-auto no-scrollbar flex gap-3">
              {PROGRAMS.map((prog) => (
                <button
                  key={prog.id}
                  onClick={() => onSelectWorkout(prog.templates[0], prog.coverImage)}
                  className="relative shrink-0 w-56 h-36 rounded-2xl overflow-hidden border border-zinc-800 text-left flex flex-col justify-end p-3.5 active:scale-[0.98] transition"
                >
                  <img
                    src={prog.coverImage}
                    alt={prog.name}
                    className={`absolute inset-0 w-full h-full object-cover opacity-55 ${prog.coverImage.includes('coach-') ? 'object-top' : 'object-center'}`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/60 to-transparent" />
                  <div className="relative z-10">
                    <span className="text-[10px] font-extrabold uppercase text-amber-400">
                      {prog.daysPerWeek}j / sem
                    </span>
                    <p className="font-display text-xl font-extrabold uppercase text-white leading-tight">
                      {prog.name}
                    </p>
                    <p className="text-[11px] text-zinc-300 truncate">{prog.tagline}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* 3. MES ROUTINES PERSO */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                Mes Routines
              </h2>
              <button
                onClick={() => setBuilderOpen(true)}
                className="px-3 py-1.5 rounded-full bg-amber-500 text-zinc-950 text-xs font-extrabold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Créer
              </button>
            </div>

            {state.customTemplates.length === 0 ? (
              <button
                onClick={() => setBuilderOpen(true)}
                className="w-full py-4 rounded-2xl border border-dashed border-zinc-800 text-xs font-semibold text-zinc-400 hover:text-white"
              >
                + Créer ma séance sur mesure
              </button>
            ) : (
              <div className="space-y-2">
                {state.customTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-3.5 rounded-2xl bg-[#111115] border border-zinc-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{tpl.name}</p>
                      <p className="text-xs text-zinc-400">{tpl.exercises.length} exercices</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => onDeleteCustomTemplate(tpl.id)}
                        className="w-9 h-9 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-500 hover:text-rose-400 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onSelectWorkout(tpl, '/images/coach/coach-tee.jpg')}
                        className="w-9 h-9 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center"
                      >
                        <Play className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. LIEN RAPIDE VERS LA BOUTIQUE ZEX NUTRITION */}
          <button
            onClick={onOpenShop}
            className="w-full rounded-3xl bg-gradient-to-r from-amber-500/15 via-[#141418] to-[#111115] border border-amber-500/40 p-4 flex items-center justify-between gap-3 text-left hover:border-amber-400 transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                  ZEX Nutrition & Tenues
                </p>
                <p className="text-sm font-extrabold text-white truncate">
                  Voir les produits du Coach ({state.shopProducts.filter((p) => p.inStock).length} dispo)
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-amber-400 shrink-0" />
          </button>
        </div>
      )}

      {/* Custom Routine Builder Sheet */}
      {builderOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleCreateCustom}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 max-h-[85vh] flex flex-col animate-pop-in"
          >
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold uppercase text-white">Nouvelle Routine</h3>
              <button type="button" onClick={() => setBuilderOpen(false)} className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Nom de la séance..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
              />
              <div className="space-y-1.5">
                {EXERCISES.map((ex) => {
                  const picked = customExIds.includes(ex.id);
                  return (
                    <button
                      type="button"
                      key={ex.id}
                      onClick={() =>
                        setCustomExIds((prev) =>
                          prev.includes(ex.id) ? prev.filter((x) => x !== ex.id) : [...prev, ex.id]
                        )
                      }
                      className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs flex items-center justify-between ${
                        picked ? 'bg-amber-500/15 border-amber-500/50 text-white' : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                      }`}
                    >
                      <span className="truncate font-semibold">{ex.name}</span>
                      {picked && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="p-4 border-t border-zinc-800">
              <button type="submit" className="w-full py-3 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider">
                Sauvegarder ({customExIds.length} exos)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Co-op Friend Quest Sheet */}
      {questOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleCreateQuest}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 max-h-[88vh] flex flex-col animate-pop-in"
          >
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold uppercase text-white">
                Lancer une Quête entre Amis
              </h3>
              <button type="button" onClick={() => setQuestOpen(false)} className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">1. Mission</p>
                <div className="grid grid-cols-2 gap-2">
                  {QUEST_PRESETS.map((qp, idx) => (
                    <button
                      type="button"
                      key={qp.id}
                      onClick={() => setQuestPresetIdx(idx)}
                      className={`p-3 rounded-2xl border text-left transition ${
                        questPresetIdx === idx
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-300'
                      }`}
                    >
                      <p className="text-xs font-extrabold leading-tight">{qp.title}</p>
                      <p className="text-[10px] text-zinc-400 mt-1">
                        {qp.deadlineHours}h • +{qp.rewardXp} XP
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  2. Choisir ton escouade (1 à 3 amis)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {state.squad.filter((m) => !m.isBanned).slice(0, 6).map((m) => {
                    const picked = selectedFriends.includes(m.id);
                    const mRank = getStreakRank(m.consecutiveDays).current;
                    return (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() =>
                          setSelectedFriends((prev) =>
                            prev.includes(m.id)
                              ? prev.filter((x) => x !== m.id)
                              : prev.length < 3
                              ? [...prev, m.id]
                              : prev
                          )
                        }
                        className={`p-2 rounded-2xl border flex items-center gap-2 text-left ${
                          picked
                            ? 'bg-amber-500/15 border-amber-400'
                            : 'bg-zinc-950 border-zinc-800'
                        }`}
                      >
                        <AthleteAvatar
                          name={m.name}
                          avatarUrl={m.avatarUrl}
                          avatarPreset={m.avatarPreset}
                          rankCode={mRank.code}
                          size="xs"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-white truncate">{m.name}</p>
                          <p className="text-[10px] font-extrabold" style={{ color: mRank.color }}>
                            {mRank.code}
                          </p>
                        </div>
                        {picked && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={customFriendName}
                  onChange={(e) => setCustomFriendName(e.target.value)}
                  placeholder="Ou inviter un autre ami par pseudo..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                />
              </div>
            </div>

            <div className="p-4 border-t border-zinc-800">
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider"
              >
                Lancer la Quête
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New 1v1 Duel Sheet with Fun Friendly Stakes */}
      {duelOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleCreateDuel}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 p-5 space-y-4 animate-pop-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold uppercase text-white">Défier un ami</h3>
              <button type="button" onClick={() => setDuelOpen(false)} className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              required
              value={opponent}
              onChange={(e) => setOpponent(e.target.value)}
              placeholder="Pseudo du partenaire (ex: Kader_SW)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
            />

            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as 'streak' | 'consistency' | 'progression')}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
            >
              <option value="streak">Jours d’affilée (Série)</option>
              <option value="consistency">Constance Hebdo (%)</option>
              <option value="progression">Progression Surcharge (%)</option>
            </select>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Enjeu amical (gage)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {FUN_STAKES.map((st) => (
                  <button
                    type="button"
                    key={st}
                    onClick={() => setStake(st)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                      stake === st
                        ? 'bg-rose-500/15 border-rose-500/60 text-rose-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" className="w-full py-3 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider">
              Lancer le duel 1v1
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
