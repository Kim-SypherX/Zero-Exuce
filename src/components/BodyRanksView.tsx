import React, { useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  Play,
  Plus,
  Camera,
  Check,
  X,
  Scale,
  Lock,
  Flame,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  AppState,
  AscensionTrialSpec,
  BodyMeasurement,
  MuscleGroup,
  ProgressPhoto,
  WorkoutTemplate,
} from '../types';
import { EXERCISES, MUSCLE_LABELS } from '../data/exercises';
import {
  RANK_GROUPS,
  computeBalanceReport,
  computeLiftRanks,
  computeMilestones,
  computeMuscleHeatmap,
  formatRankDays,
  getEffectiveRankDays,
  todayISO,
  uid,
} from '../engine/trainingEngine';
import { mergeRankRulesConfig } from '../engine/rankMechanics';
import { computeAscensionGateStatus } from '../engine/ascensionQuests';
import { MuscleBodyMap } from './MuscleBodyMap';
import { VectorGlyph } from './Icons';
import { RankBadgeSvg } from './RankBadgeSvg';
import { AthleteAvatar } from './AthleteAvatar';
import { AscensionTrialCard } from './AscensionTrialCard';

interface BodyRanksViewProps {
  state: AppState;
  initialView?: 'anatomy' | 'ranks';
  onStartMuscleFocus: (template: WorkoutTemplate) => void;
  onStartAscensionTrial?: (trial: AscensionTrialSpec) => void;
  onAddMeasurement: (m: BodyMeasurement) => void;
  onAddProgressPhoto: (p: ProgressPhoto) => void;
  onSimulateStreakDay?: () => void;
}

const STATUS_DOT = {
  rebuilding: { label: 'Reconstruction', dot: 'bg-rose-500', text: 'text-rose-400' },
  recovering: { label: 'Récupération', dot: 'bg-amber-500', text: 'text-amber-400' },
  optimal: { label: 'Prêt', dot: 'bg-emerald-500', text: 'text-emerald-400' },
  neglected: { label: 'À réveiller', dot: 'bg-zinc-500', text: 'text-zinc-400' },
};

export const BodyRanksView: React.FC<BodyRanksViewProps> = ({
  state,
  initialView = 'anatomy',
  onStartMuscleFocus,
  onStartAscensionTrial,
  onAddMeasurement,
  onAddProgressPhoto,
}) => {
  const [view, setView] = useState<'anatomy' | 'ranks'>(initialView);
  const [bodySide, setBodySide] = useState<'front' | 'back'>('front');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup>('chest');
  const [physiqueSheet, setPhysiqueSheet] = useState(false);

  React.useEffect(() => {
    setView(initialView);
  }, [initialView]);

  const latestMeas = state.measurements[state.measurements.length - 1];
  const [weightInput, setWeightInput] = useState(String(latestMeas?.weightKg ?? state.profile.bodyweightKg));
  const [armsInput, setArmsInput] = useState(String(latestMeas?.armsCm ?? ''));
  const [waistInput, setWaistInput] = useState(String(latestMeas?.waistCm ?? ''));

  const [ghostOpacity, setGhostOpacity] = useState(0.35);
  const [compareSlider, setCompareSlider] = useState(50);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const heatmap = useMemo(() => computeMuscleHeatmap(state.workouts), [state.workouts]);
  const balance = useMemo(() => computeBalanceReport(heatmap), [heatmap]);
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
  const discipline = state.rankDiscipline;
  const activeRedemption =
    discipline?.activeRedemptionQuest &&
    !discipline.activeRedemptionQuest.completed &&
    !discipline.activeRedemptionQuest.failed
      ? discipline.activeRedemptionQuest
      : null;
  const missedThisWeek = discipline?.missedConsecutiveThisWeek ?? 0;
  const fastCountThisWeek = discipline?.fastVerifiedDatesThisWeek?.length ?? 0;
  const liftRanks = useMemo(
    () => computeLiftRanks(state.workouts, state.profile.bodyweightKg),
    [state.workouts, state.profile.bodyweightKg]
  );
  const milestones = useMemo(
    () => computeMilestones(state.workouts, state.profile.bodyweightKg),
    [state.workouts, state.profile.bodyweightKg]
  );

  const selStatus = heatmap[selectedMuscle];
  const selMeta = STATUS_DOT[selStatus.status];

  const handleLaunchFocus = (m: MuscleGroup) => {
    const candidates = EXERCISES.filter((e) => e.primaryMuscle === m).slice(0, 3);
    if (candidates.length === 0) return;
    const tpl: WorkoutTemplate = {
      id: `focus-${m}`,
      name: `Focus ${MUSCLE_LABELS[m]}`,
      subtitle: 'Express 20 min',
      focus: MUSCLE_LABELS[m],
      estimatedMin: 20,
      environment: 'gym',
      exercises: candidates.map((c) => ({
        exerciseId: c.id,
        sets: 3,
        repsMin: 8,
        repsMax: 12,
        restSec: c.defaultRestSec,
      })),
    };
    onStartMuscleFocus(tpl);
  };

  const handleSaveMeasurement = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weightInput);
    if (!w || w < 30 || w > 250) return;
    onAddMeasurement({
      id: uid('meas'),
      date: todayISO(),
      weightKg: w,
      armsCm: parseFloat(armsInput) || undefined,
      waistCm: parseFloat(waistInput) || undefined,
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onAddProgressPhoto({
          id: uid('photo'),
          date: todayISO(),
          label: `#${state.progressPhotos.length + 1}`,
          dataUrl: reader.result,
          weightKg: state.profile.bodyweightKg,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Clean Header + 2-segment switch */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold uppercase text-white">Corps</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPhysiqueSheet(true)}
            className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-amber-400"
            title="Poids & Photos Ghost Overlay"
            aria-label="Poids et photos"
          >
            <Camera className="w-4 h-4" />
          </button>
          <div className="inline-flex p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
            <button
              onClick={() => setView('anatomy')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                view === 'anatomy' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Anatomie
            </button>
            <button
              onClick={() => setView('ranks')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                view === 'ranks' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Rangs
            </button>
          </div>
        </div>
      </div>

      {view === 'anatomy' ? (
        <div className="space-y-4">
          {/* Center-stage SVG Body Map with breathing negative space */}
          <section className="rounded-3xl bg-[#111115] border border-zinc-800/80 p-5 relative">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" /> Chaud</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Prêt</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-zinc-600" /> Froid</span>
              </div>
              <button
                onClick={() => setBodySide((s) => (s === 'front' ? 'back' : 'front'))}
                className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-200 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                {bodySide === 'front' ? 'Dos' : 'Face'}
              </button>
            </div>

            <div className="py-2">
              <MuscleBodyMap
                heatmap={heatmap}
                side={bodySide}
                selectedMuscle={selectedMuscle}
                onSelectMuscle={setSelectedMuscle}
              />
            </div>

            {/* Minimal Selected Muscle Dock */}
            <div className="mt-4 pt-4 border-t border-zinc-800/80 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${selMeta.dot}`} />
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${selMeta.text}`}>
                    {selMeta.label} • {selStatus.readinessPct}%
                  </span>
                </div>
                <h2 className="font-display text-2xl font-extrabold uppercase text-white mt-0.5">
                  {MUSCLE_LABELS[selectedMuscle]}
                </h2>
                <p className="text-xs text-zinc-400">{selStatus.weeklySets} séries / 7j</p>
              </div>
              <button
                onClick={() => handleLaunchFocus(selectedMuscle)}
                className="px-4 py-2.5 rounded-2xl bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5 shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Focus
              </button>
            </div>
          </section>

          {/* Compact Balance Bar */}
          <section className="rounded-2xl bg-[#111115] border border-zinc-800/80 p-4 space-y-2.5">
            <div className="flex justify-between text-[11px] font-bold">
              <span className="text-amber-300">Poussée {balance.pushSets}s</span>
              <span className="text-zinc-500">Équilibre 7j</span>
              <span className="text-sky-300">Tirage {balance.pullSets}s</span>
            </div>
            <div className="h-2 rounded-full bg-zinc-900 overflow-hidden flex">
              <div
                className="bg-amber-400 h-full"
                style={{
                  width: `${
                    balance.pushSets + balance.pullSets > 0
                      ? (balance.pushSets / (balance.pushSets + balance.pullSets)) * 100
                      : 50
                  }%`,
                }}
              />
              <div className="bg-sky-400 h-full flex-1" />
            </div>
          </section>
        </div>
      ) : (
        /* RANKS E -> B -> A -> S (3 LEVELS EACH) & MILESTONES */
        <div className="space-y-4">
          {/* Hero Consistency Rank Card */}
          <section
            className="rounded-3xl bg-[#111115] border p-5 space-y-4 relative overflow-hidden"
            style={{ borderColor: `${streakRank.current.color}55` }}
          >
            <div
              className="absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl opacity-20 pointer-events-none"
              style={{ backgroundColor: streakRank.current.color }}
            />
            <div className="relative flex items-center gap-4">
              <div className="relative shrink-0">
                <RankBadgeSvg code={streakRank.current.code} size="lg" />
              </div>
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-zinc-400">
                      Aura {streakRank.current.title} • {streakRank.current.stageLabel}
                    </p>
                    <h2
                      className="font-display text-3xl font-extrabold uppercase leading-none mt-0.5"
                      style={{ color: streakRank.current.color }}
                    >
                      Rang {streakRank.current.code}
                    </h2>
                  </div>
                  <AthleteAvatar
                    name={state.profile.name}
                    avatarUrl={state.profile.avatarUrl}
                    avatarPreset={state.profile.avatarPreset}
                    rankCode={streakRank.current.code}
                    size="sm"
                  />
                </div>

                {/* 3-Level Step Pips */}
                <div className="flex items-center gap-1.5 pt-0.5">
                  {([1, 2, 3] as const).map((lvl) => (
                    <div
                      key={lvl}
                      className="flex-1 h-2 rounded-full transition"
                      style={{
                        backgroundColor:
                          lvl <= streakRank.current.level ? streakRank.current.color : '#23232A',
                      }}
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between text-[11px] pt-0.5">
                  <span className="font-extrabold text-rose-400 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 fill-rose-500" /> {formatRankDays(consecutiveDays)} cumulés
                  </span>
                  <span className="text-zinc-400 font-semibold">
                    {streakRank.next
                      ? `${formatRankDays(streakRank.daysToNext)} avant ${streakRank.next.code}`
                      : 'Rang Maximum Atteint'}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom progress bar + Shield count */}
            <div className="relative pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] text-zinc-400 min-w-0">
                <span className="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-emerald-400 font-bold flex items-center gap-1 shrink-0">
                  <Shield className="w-3 h-3" /> {state.profile.streakShields} bouclier{state.profile.streakShields > 1 ? 's' : ''}
                </span>
                <span className="truncate">
                  {streakRank.isPromotionGate
                    ? `Épreuve de passage vers Rang ${streakRank.next?.letter} !`
                    : streakRank.current.perk}
                </span>
              </div>
            </div>
          </section>

          {/* Ascension Promotion Trial Quest (harder than current rank!) */}
          {onStartAscensionTrial && (
            <AscensionTrialCard
              gate={ascensionGate}
              attemptsCount={
                ascensionGate.trial
                  ? discipline?.trialAttemptsByTarget?.[ascensionGate.trial.toCode] ?? 0
                  : 0
              }
              onStartTrial={onStartAscensionTrial}
            />
          )}

          {/* Active Redemption Quest Card (if demoted this week) */}
          {activeRedemption && (
            <section className="rounded-2xl bg-gradient-to-br from-rose-500/20 via-[#171115] to-[#111115] border border-rose-500/50 p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-[9.5px] font-black uppercase tracking-wider text-rose-300">
                    <ShieldAlert className="w-3 h-3" /> Quête de Reconquête • {activeRedemption.durationDays} jours
                  </span>
                  <h3 className="font-display text-xl font-extrabold uppercase text-white">
                    {activeRedemption.title}
                  </h3>
                  <p className="text-xs text-zinc-300 leading-snug">
                    {activeRedemption.description}
                  </p>
                </div>
                <RankBadgeSvg code={activeRedemption.lostRankCode} size="sm" />
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 rounded-full bg-zinc-950 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-amber-400"
                    style={{
                      width: `${Math.round(
                        (activeRedemption.completedSessions / Math.max(1, activeRedemption.targetSessions)) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="text-xs font-extrabold text-amber-300">
                  {activeRedemption.completedSessions}/{activeRedemption.targetSessions} séances
                </span>
              </div>
            </section>
          )}

          {/* Discipline, Speed Bonus & Anti-Cheat Rules Panel */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#111115] border border-zinc-800/80 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 fill-amber-400" /> Bonus Vitesse (-{speedDaysLabel}j)
                </span>
                <span className="text-[10px] font-black text-emerald-400">
                  {discipline?.speedBonusClaimedThisWeek
                    ? 'Acquis'
                    : `${fastCountThisWeek}/${rules.speedBonusSessionsPerWeek} cette sem.`}
                </span>
              </div>
              <div
                className="grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, rules.speedBonusSessionsPerWeek)}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: Math.max(1, rules.speedBonusSessionsPerWeek) }, (_, i) => i + 1).map(
                  (slot) => (
                    <div
                      key={slot}
                      className={`h-1.5 rounded-full ${
                        slot <= fastCountThisWeek || discipline?.speedBonusClaimedThisWeek
                          ? 'bg-emerald-400'
                          : 'bg-zinc-800'
                      }`}
                    />
                  )
                )}
              </div>
              <p className="text-[10.5px] text-zinc-400 leading-snug">
                Termine {rules.speedBonusSessionsPerWeek} séance{rules.speedBonusSessionsPerWeek > 1 ? 's' : ''}/semaine plus vite que prévu ({rules.speedMinRatioPct}–{rules.speedMaxRatioPct}% du temps) avec contrôle Anti-Triche ≥ 85% pour gagner {speedDaysLabel}j d’avance.
              </p>
            </div>

            <div className="rounded-2xl bg-[#111115] border border-zinc-800/80 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> Discipline Hebdo
                </span>
                <span
                  className={`text-[10px] font-black ${
                    missedThisWeek >= Math.max(1, rules.missedSessionsDemotionThreshold - 1)
                      ? 'text-rose-400'
                      : missedThisWeek === 1
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {missedThisWeek}/{rules.missedSessionsDemotionThreshold} manquées
                </span>
              </div>
              <div
                className="grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, rules.missedSessionsDemotionThreshold)}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: Math.max(1, rules.missedSessionsDemotionThreshold) }, (_, i) => i + 1).map(
                  (slot) => (
                    <div
                      key={slot}
                      className={`h-1.5 rounded-full ${
                        slot <= missedThisWeek ? 'bg-rose-500' : 'bg-zinc-800'
                      }`}
                    />
                  )
                )}
              </div>
              <p className="text-[10.5px] text-zinc-400 leading-snug">
                À partir de {rules.missedSessionsDemotionThreshold} séances successives manquées dans la même semaine, tu redescends au rang précédent (Quête de reconquête en {rules.redemptionLowDays === rules.redemptionHighDays ? `${rules.redemptionLowDays}j` : `${rules.redemptionLowDays}–${rules.redemptionHighDays}j`}).
              </p>
            </div>
          </section>

          {/* Complete 4-Rank × 3-Level Roadmap (E -> B -> A -> S) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                Échelle des Rangs (E → B → A → S)
              </h3>
              <span className="text-[10px] font-bold text-zinc-500">
                3 niveaux par rang
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {RANK_GROUPS.map((grp) => {
                const isCurrentGroup = streakRank.current.letter === grp.letter;
                const isClearedGroup = streakRank.current.index > grp.levels[2].index;
                const displayCode = isCurrentGroup
                  ? streakRank.current.code
                  : grp.levels[2].code;

                return (
                  <div
                    key={grp.letter}
                    className={`rounded-2xl p-3 border space-y-2.5 transition ${
                      isCurrentGroup
                        ? 'bg-[#15151C]'
                        : isClearedGroup
                        ? 'bg-[#111115] border-emerald-500/35'
                        : 'bg-[#0F0F13] border-zinc-800/80 opacity-85'
                    }`}
                    style={
                      isCurrentGroup
                        ? { borderColor: grp.color, boxShadow: `0 0 18px ${grp.glowColor}` }
                        : undefined
                    }
                  >
                    <div className="flex items-center gap-2.5">
                      <RankBadgeSvg code={displayCode} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="font-display text-lg font-extrabold uppercase leading-none"
                            style={{ color: grp.color }}
                          >
                            Rang {grp.letter}
                          </span>
                          {isClearedGroup && <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[3]" />}
                        </div>
                        <p className="text-[10px] font-bold text-zinc-400 truncate">
                          {grp.title} • {grp.durationLabel}
                        </p>
                      </div>
                    </div>

                    {/* 3 Distinct Aura Tier Chips (Base, +, PRIME) */}
                    <div className="grid grid-cols-3 gap-1">
                      {grp.levels.map((lvl) => {
                        const reached = streakRank.current.index >= lvl.index;
                        const active = streakRank.current.code === lvl.code;
                        return (
                          <div
                            key={lvl.code}
                            className={`rounded-lg py-1 px-0.5 text-center text-[9.5px] font-black border ${
                              active
                                ? 'bg-zinc-950 text-white'
                                : reached
                                ? 'bg-zinc-900/90 text-zinc-200 border-zinc-700'
                                : 'bg-zinc-950/60 text-zinc-600 border-zinc-800/70'
                            }`}
                            style={
                              active
                                ? { borderColor: lvl.color, color: lvl.color }
                                : undefined
                            }
                          >
                            <div className="truncate">{lvl.tierTag}</div>
                            <div className="text-[8px] font-semibold opacity-75 truncate">
                              {lvl.durationLabel}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <p className="text-[10px] text-zinc-400 leading-snug line-clamp-1">
                      {grp.perk}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 6 Strength-to-BW Lifts — Crisp 2-col Grid */}
          <section className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
              Rangs de Force (Ratio Poids du Corps)
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {liftRanks.map((lr) => (
                <div key={lr.key} className="rounded-2xl bg-[#111115] border border-zinc-800/80 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-white truncate">{lr.label}</span>
                    <span
                      className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800"
                      style={{ color: lr.tier.color }}
                    >
                      {lr.tier.short}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="font-display text-xl font-extrabold text-amber-400">
                      {lr.ratioDisplay}
                    </span>
                    <span className="text-[10px] text-zinc-500">{lr.metricDisplay}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${lr.pct}%`, backgroundColor: lr.tier.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Milestones Compact Strip */}
          <section className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
              Jalons Hybrides
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {milestones.map((ms) => (
                <div
                  key={ms.id}
                  className={`p-3 rounded-2xl border flex items-center gap-2.5 ${
                    ms.achieved
                      ? 'bg-emerald-500/10 border-emerald-500/35'
                      : 'bg-[#111115] border-zinc-800/80'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      ms.achieved ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {ms.achieved ? (
                      <Check className="w-4 h-4 stroke-[3]" />
                    ) : (
                      <VectorGlyph name={ms.iconKey} className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{ms.title}</p>
                    <p className="text-[10px] text-zinc-400">{ms.targetLabel}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* MEASUREMENTS & GHOST OVERLAY PHOTOS BOTTOM SHEET */}
      {physiqueSheet && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 max-h-[88vh] flex flex-col animate-pop-in">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-xl font-extrabold uppercase text-white">
                  Poids & Photos Privées
                </h3>
              </div>
              <button
                onClick={() => setPhysiqueSheet(false)}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-5 overflow-y-auto">
              {/* Weight Form */}
              <form onSubmit={handleSaveMeasurement} className="space-y-2.5">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Poids kg"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                    required
                  />
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Bras cm"
                    value={armsInput}
                    onChange={(e) => setArmsInput(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                  />
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Taille cm"
                    value={waistInput}
                    onChange={(e) => setWaistInput(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Enregistrer ({latestMeas?.weightKg ?? state.profile.bodyweightKg} kg)
                </button>
              </form>

              {/* Ghost Overlay Photos */}
              <div className="space-y-3 pt-3 border-t border-zinc-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-emerald-400" /> Ghost Overlay (100 % local)
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-amber-400 flex items-center gap-1"
                  >
                    <Camera className="w-3.5 h-3.5" /> Photo
                  </button>
                </div>

                {state.progressPhotos.length >= 2 ? (
                  <div className="space-y-2.5">
                    <div className="relative w-full aspect-[3/4] max-w-[220px] mx-auto rounded-2xl overflow-hidden border border-zinc-700 bg-black">
                      <img
                        src={state.progressPhotos[state.progressPhotos.length - 1].dataUrl}
                        alt="Après"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 overflow-hidden" style={{ width: `${compareSlider}%` }}>
                        <img
                          src={state.progressPhotos[0].dataUrl}
                          alt="Avant"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <img
                        src={state.progressPhotos[0].dataUrl}
                        alt="Ghost"
                        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                        style={{ opacity: ghostOpacity }}
                      />
                      <div className="absolute top-0 bottom-0 w-0.5 bg-amber-400" style={{ left: `${compareSlider}%` }} />
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={compareSlider}
                      onChange={(e) => setCompareSlider(Number(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                    <input
                      type="range"
                      min="0"
                      max="0.7"
                      step="0.05"
                      value={ghostOpacity}
                      onChange={(e) => setGhostOpacity(Number(e.target.value))}
                      className="w-full accent-rose-500"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 text-center py-4">
                    Ajoute 2 photos pour comparer Avant / Après avec calque transparent.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
