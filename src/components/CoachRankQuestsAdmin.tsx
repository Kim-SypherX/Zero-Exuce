import React, { useMemo, useRef, useState } from 'react';
import {
  Swords,
  ShieldAlert,
  Zap,
  Clock,
  ShieldCheck,
  Pencil,
  Play,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Check,
  X,
  Search,
  RotateCcw,
  ImagePlus,
  Flame,
} from 'lucide-react';
import {
  AscensionTrialSpec,
  RankLetter,
  RankRulesConfig,
  RoutineExerciseSpec,
  WorkoutTemplate,
} from '../types';
import { EXERCISES, EXERCISE_MAP, MUSCLE_LABELS } from '../data/exercises';
import {
  DEFAULT_RANK_RULES_CONFIG,
  mergeRankRulesConfig,
  renderRedemptionTemplate,
} from '../engine/rankMechanics';
import { RankBadgeSvg } from './RankBadgeSvg';
import { ExerciseFigureSvg } from './ExerciseFigureSvg';
import { playSetCompleteCue } from '../utils/audio';

interface CoachRankQuestsAdminProps {
  trials: AscensionTrialSpec[];
  rulesConfig: RankRulesConfig;
  onSaveTrial: (trial: AscensionTrialSpec) => void;
  onResetTrials: () => void;
  onSaveRulesConfig: (rules: RankRulesConfig) => void;
  onPreviewWorkout: (tpl: WorkoutTemplate, coverImage?: string) => void;
}

const COVER_PRESETS = [
  { label: 'Coach Hero', url: '/images/coach/coach-hero.jpg' },
  { label: 'Street Outdoor', url: '/images/coach/coach-outdoor.jpg' },
  { label: 'Coach Polo', url: '/images/coach/coach-polo.jpg' },
  { label: 'Coach Seated', url: '/images/coach/coach-seated.jpg' },
  { label: 'Pecs', url: '/images/focus/coach-chest-1.jpg' },
  { label: 'Développé', url: '/images/focus/coach-bench-press.jpg' },
  { label: 'Abdos', url: '/images/focus/coach-abs-2.jpg' },
  { label: 'Bras', url: '/images/focus/coach-arm-3.jpg' },
  { label: 'Épaules / Dos', url: '/images/focus/coach-shoulder-3.jpg' },
  { label: 'Jambes', url: '/images/focus/coach-leg-1.jpg' },
];

export const CoachRankQuestsAdmin: React.FC<CoachRankQuestsAdminProps> = ({
  trials,
  rulesConfig,
  onSaveTrial,
  onResetTrials,
  onSaveRulesConfig,
  onPreviewWorkout,
}) => {
  const [subTab, setSubTab] = useState<'ascension' | 'redemption'>('ascension');
  const [rankFilter, setRankFilter] = useState<'all' | RankLetter>('all');
  const [toast, setToast] = useState<string | null>(null);

  // Editing Ascension Trial state
  const [editingTrial, setEditingTrial] = useState<AscensionTrialSpec | null>(null);
  const [showExercisePicker, setShowExercisePicker] = useState(false);
  const [exSearch, setExSearch] = useState('');
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  // Editing Redemption & Rules state
  const [draftRules, setDraftRules] = useState<RankRulesConfig>(() =>
    mergeRankRulesConfig(rulesConfig)
  );

  React.useEffect(() => {
    setDraftRules(mergeRankRulesConfig(rulesConfig));
  }, [rulesConfig]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const filteredTrials = useMemo(() => {
    if (rankFilter === 'all') return trials;
    return trials.filter((t) => t.toCode.startsWith(rankFilter));
  }, [trials, rankFilter]);

  const filteredCatalog = useMemo(() => {
    const q = exSearch.trim().toLowerCase();
    if (!q) return EXERCISES;
    return EXERCISES.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        MUSCLE_LABELS[e.primaryMuscle].toLowerCase().includes(q)
    );
  }, [exSearch]);

  const openTrialEditor = (trial: AscensionTrialSpec) => {
    setEditingTrial({
      ...trial,
      bossWorkout: {
        ...trial.bossWorkout,
        exercises: trial.bossWorkout.exercises.map((e) => ({ ...e })),
      },
    });
    setShowExercisePicker(false);
    setExSearch('');
  };

  const updateEditingExercise = (idx: number, patch: Partial<RoutineExerciseSpec>) => {
    setEditingTrial((prev) => {
      if (!prev) return prev;
      const nextList = prev.bossWorkout.exercises.map((e, i) =>
        i === idx ? { ...e, ...patch } : e
      );
      return {
        ...prev,
        bossWorkout: { ...prev.bossWorkout, exercises: nextList },
      };
    });
  };

  const moveEditingExercise = (idx: number, dir: -1 | 1) => {
    setEditingTrial((prev) => {
      if (!prev) return prev;
      const arr = [...prev.bossWorkout.exercises];
      const nextIdx = idx + dir;
      if (nextIdx < 0 || nextIdx >= arr.length) return prev;
      [arr[idx], arr[nextIdx]] = [arr[nextIdx], arr[idx]];
      return { ...prev, bossWorkout: { ...prev.bossWorkout, exercises: arr } };
    });
  };

  const removeEditingExercise = (idx: number) => {
    setEditingTrial((prev) => {
      if (!prev || prev.bossWorkout.exercises.length <= 1) return prev;
      const arr = prev.bossWorkout.exercises.filter((_, i) => i !== idx);
      return { ...prev, bossWorkout: { ...prev.bossWorkout, exercises: arr } };
    });
  };

  const addEditingExercise = (exerciseId: string) => {
    const ex = EXERCISE_MAP[exerciseId];
    const isTimed = ex?.loadType === 'timed';
    const newSpec: RoutineExerciseSpec = {
      exerciseId,
      sets: isTimed ? 2 : 3,
      repsMin: isTimed ? 40 : 12,
      repsMax: isTimed ? 40 : 12,
      restSec: 35,
      mode: isTimed ? 'timed' : 'reps',
    };
    setEditingTrial((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        bossWorkout: {
          ...prev.bossWorkout,
          exercises: [...prev.bossWorkout.exercises, newSpec],
        },
      };
    });
    setShowExercisePicker(false);
    setExSearch('');
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEditingTrial((prev) => (prev ? { ...prev, coverImage: reader.result as string } : prev));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCommitTrial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrial) return;
    const cleanTimeLimit = Math.max(5, Math.min(90, Math.round(editingTrial.timeLimitMin || 15)));
    const cleanIntegrity = Math.max(50, Math.min(98, Math.round(editingTrial.minIntegrityScore || 85)));
    const cleanEst = Math.max(5, cleanTimeLimit - 1);
    const cleaned: AscensionTrialSpec = {
      ...editingTrial,
      title: editingTrial.title.trim() || `Épreuve Rang ${editingTrial.toCode}`,
      difficultyLabel:
        editingTrial.difficultyLabel.trim() || `Difficulté ${editingTrial.toCode}`,
      briefing: editingTrial.briefing.trim() || 'Termine cette épreuve Boss sans sauter de série.',
      timeLimitMin: cleanTimeLimit,
      minIntegrityScore: cleanIntegrity,
      requiredCleanSessions: Math.max(0, Math.min(10, Math.round(editingTrial.requiredCleanSessions || 0))),
      requiredFastSessions: Math.max(0, Math.min(10, Math.round(editingTrial.requiredFastSessions || 0))),
      rewardXp: Math.max(50, Math.min(5000, Math.round(editingTrial.rewardXp || 200))),
      bossWorkout: {
        ...editingTrial.bossWorkout,
        name: `Boss ${editingTrial.toCode} — ${editingTrial.title.trim() || editingTrial.toCode}`,
        subtitle: `${editingTrial.bossWorkout.exercises.length} exercices • Limite ${cleanTimeLimit} min • Intégrité ≥ ${cleanIntegrity}%`,
        estimatedMin: cleanEst,
      },
    };
    onSaveTrial(cleaned);
    playSetCompleteCue();
    setEditingTrial(null);
    showToast(`Épreuve Boss ${cleaned.toCode} enregistrée en direct !`);
  };

  const handleCommitRules = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = mergeRankRulesConfig(draftRules);
    setDraftRules(normalized);
    onSaveRulesConfig(normalized);
    playSetCompleteCue();
    showToast('Règles de rattrapage, pertes de rang et vitesse synchronisées !');
  };

  const previewRedemptionTitle = renderRedemptionTemplate(draftRules.redemptionTitleTemplate, {
    rank: 'A',
    sessions: draftRules.redemptionHighSessions,
    days: draftRules.redemptionHighDays,
    integrity: draftRules.redemptionMinIntegrity,
  });
  const previewRedemptionDesc = renderRedemptionTemplate(draftRules.redemptionDescTemplate, {
    rank: 'A',
    sessions: draftRules.redemptionHighSessions,
    days: draftRules.redemptionHighDays,
    integrity: draftRules.redemptionMinIntegrity,
  });

  const sample15MinFloor = ((15 * draftRules.speedMinRatioPct) / 100).toFixed(1).replace('.', ',');
  const sample15MinCeil = ((15 * draftRules.speedMaxRatioPct) / 100).toFixed(1).replace('.', ',');

  return (
    <div className="space-y-5 pb-10">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs shadow-2xl flex items-center gap-1.5 animate-pop-in">
          <Check className="w-4 h-4 stroke-[3]" /> {toast}
        </div>
      )}

      {/* Sub-Navigation: Quêtes de Passage vs Rattrapage & Règles */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-zinc-950 border border-zinc-800/90">
        <button
          onClick={() => setSubTab('ascension')}
          className={`py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            subTab === 'ascension'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Swords className="w-3.5 h-3.5" /> Quêtes de Passage ({trials.length})
        </button>
        <button
          onClick={() => setSubTab('redemption')}
          className={`py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
            subTab === 'redemption'
              ? 'bg-amber-500 text-zinc-950'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" /> Rattrapage & Règles
        </button>
      </div>

      {/* ===================================================================== */}
      {/* SUB-TAB 1: QUÊTES DE PASSAGE DE RANG (11 ÉPREUVES BOSS)                */}
      {/* ===================================================================== */}
      {subTab === 'ascension' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                Épreuves de Passage de Rang
              </h2>
              <p className="text-xs text-zinc-400">
                Personnalise les exercices Boss, le chrono max, l’intégrité Anti-Triche et les prérequis pour chaque palier.
              </p>
            </div>
            <button
              onClick={() => {
                onResetTrials();
                showToast('11 Épreuves Boss restaurées par défaut.');
              }}
              className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] font-bold text-zinc-300 hover:text-amber-300 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Par défaut
            </button>
          </div>

          {/* Rank Letter Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'Tous (11)' },
                { id: 'E', label: 'Vers E+ / E PRIME' },
                { id: 'B', label: 'Vers Rang B' },
                { id: 'A', label: 'Vers Rang A' },
                { id: 'S', label: 'Vers Rang S' },
              ] as { id: 'all' | RankLetter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setRankFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold border whitespace-nowrap transition ${
                  rankFilter === f.id
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* List of 11 Ascension Trials */}
          <div className="space-y-2.5">
            {filteredTrials.map((trial) => (
              <div
                key={trial.id}
                className={`rounded-2xl bg-[#111115] border p-3.5 space-y-3 ${
                  trial.isMajorGate ? 'border-amber-500/40' : 'border-zinc-800/90'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="shrink-0">
                    <RankBadgeSvg code={trial.toCode} size="sm" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-black uppercase text-amber-400">
                        {trial.fromCode} → {trial.toCode}
                      </span>
                      {trial.isMajorGate && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/40 text-[9.5px] font-black uppercase text-rose-300">
                          Portail Majeur
                        </span>
                      )}
                      <span className="text-[10px] font-bold text-zinc-500">
                        +{trial.rewardXp} XP
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-extrabold uppercase text-white mt-0.5 truncate">
                      {trial.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400 mt-1">
                      <span>{trial.bossWorkout.exercises.length} exercices</span>
                      <span className="flex items-center gap-1 text-amber-300 font-bold">
                        <Clock className="w-3 h-3" /> Max {trial.timeLimitMin} min
                      </span>
                      <span className="flex items-center gap-1 text-emerald-400 font-bold">
                        <ShieldCheck className="w-3 h-3" /> ≥{trial.minIntegrityScore}%
                      </span>
                      {trial.requiredCleanSessions > 0 && (
                        <span>{trial.requiredCleanSessions} propres</span>
                      )}
                      {trial.requiredFastSessions > 0 && (
                        <span className="text-sky-300">{trial.requiredFastSessions} éclair</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-zinc-800/80">
                  <button
                    onClick={() => onPreviewWorkout(trial.bossWorkout, trial.coverImage)}
                    className="flex-1 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-200 hover:text-amber-300 flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" /> Tester le Boss
                  </button>
                  <button
                    onClick={() => openTrialEditor(trial)}
                    className="flex-1 py-2 rounded-xl bg-amber-500 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95 transition"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Personnaliser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-TAB 2: QUÊTES DE RATTRAPAGE & RÈGLES DE DISCIPLINE / VITESSE       */}
      {/* ===================================================================== */}
      {subTab === 'redemption' && (
        <form onSubmit={handleCommitRules} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                Quêtes de Rattrapage & Règles
              </h2>
              <p className="text-xs text-zinc-400">
                Règle la perte de rang, les conditions de rattrapage en 2–3 jours et le bonus de vitesse Anti-Triche.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDraftRules({ ...DEFAULT_RANK_RULES_CONFIG })}
              className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] font-bold text-zinc-300 hover:text-amber-300 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Valeurs par défaut
            </button>
          </div>

          {/* 1. Demotion Rule */}
          <section className="rounded-2xl bg-[#111115] border border-rose-500/35 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-rose-400" />
              <h3 className="font-display text-lg font-extrabold uppercase text-white">
                1. Déclenchement de la perte de rang
              </h3>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-200">
                  Absences successives dans la même semaine
                </p>
                <p className="text-[11px] text-zinc-400">
                  Au bout de ce nombre de séances manquées d’affilée, l’athlète redescend d’un rang.
                </p>
              </div>
              <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-xl p-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setDraftRules((r) => ({
                      ...r,
                      missedSessionsDemotionThreshold: Math.max(
                        2,
                        r.missedSessionsDemotionThreshold - 1
                      ),
                    }))
                  }
                  className="w-8 h-8 rounded-lg bg-zinc-900 text-zinc-200 font-bold"
                >
                  -
                </button>
                <span className="px-2.5 text-sm font-extrabold text-rose-400">
                  {draftRules.missedSessionsDemotionThreshold}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraftRules((r) => ({
                      ...r,
                      missedSessionsDemotionThreshold: Math.min(
                        6,
                        r.missedSessionsDemotionThreshold + 1
                      ),
                    }))
                  }
                  className="w-8 h-8 rounded-lg bg-zinc-900 text-amber-400 font-bold"
                >
                  +
                </button>
              </div>
            </div>
          </section>

          {/* 2. Redemption Quests (Rattrapage) */}
          <section className="rounded-2xl bg-[#111115] border border-amber-500/35 p-4 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <h3 className="font-display text-lg font-extrabold uppercase text-white">
                2. Quêtes de Rattrapage (Reconquête)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Rangs E & B */}
              <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 space-y-2.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-sky-400">
                  Rangs E & B
                </p>
                <label className="flex items-center justify-between text-xs text-zinc-300">
                  <span>Séances à valider</span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={draftRules.redemptionLowSessions}
                    onChange={(e) =>
                      setDraftRules((r) => ({
                        ...r,
                        redemptionLowSessions: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                      }))
                    }
                    className="w-16 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-center font-extrabold text-white"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-zinc-300">
                  <span>Délai max (jours)</span>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={draftRules.redemptionLowDays}
                    onChange={(e) =>
                      setDraftRules((r) => ({
                        ...r,
                        redemptionLowDays: Math.max(1, Math.min(7, Number(e.target.value) || 1)),
                      }))
                    }
                    className="w-16 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-center font-extrabold text-white"
                  />
                </label>
              </div>

              {/* Rangs A & S */}
              <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 space-y-2.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-rose-400">
                  Rangs A & S
                </p>
                <label className="flex items-center justify-between text-xs text-zinc-300">
                  <span>Séances à valider</span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={draftRules.redemptionHighSessions}
                    onChange={(e) =>
                      setDraftRules((r) => ({
                        ...r,
                        redemptionHighSessions: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                      }))
                    }
                    className="w-16 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-center font-extrabold text-white"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-zinc-300">
                  <span>Délai max (jours)</span>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={draftRules.redemptionHighDays}
                    onChange={(e) =>
                      setDraftRules((r) => ({
                        ...r,
                        redemptionHighDays: Math.max(1, Math.min(7, Number(e.target.value) || 1)),
                      }))
                    }
                    className="w-16 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-center font-extrabold text-white"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200">
                <span className="font-bold">Intégrité Anti-Triche min (%)</span>
                <input
                  type="number"
                  min={50}
                  max={98}
                  value={draftRules.redemptionMinIntegrity}
                  onChange={(e) =>
                    setDraftRules((r) => ({
                      ...r,
                      redemptionMinIntegrity: Math.max(50, Math.min(98, Number(e.target.value) || 75)),
                    }))
                  }
                  className="w-16 px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-center font-extrabold text-emerald-400"
                />
              </label>

              <label className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 cursor-pointer">
                <span className="font-bold">Exiger 0 série sautée</span>
                <input
                  type="checkbox"
                  checked={draftRules.redemptionRequireZeroSkips}
                  onChange={(e) =>
                    setDraftRules((r) => ({ ...r, redemptionRequireZeroSkips: e.target.checked }))
                  }
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
            </div>

            {/* Custom Title & Description Templates */}
            <div className="space-y-2.5">
              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-300">
                  Titre de la quête <span className="text-zinc-500 font-normal">(variable : {'{rank}'})</span>
                </span>
                <input
                  type="text"
                  value={draftRules.redemptionTitleTemplate}
                  onChange={(e) =>
                    setDraftRules((r) => ({ ...r, redemptionTitleTemplate: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-300">
                  Message affiché aux athlètes{' '}
                  <span className="text-zinc-500 font-normal">
                    ({'{' + 'rank}'}, {'{' + 'sessions}'}, {'{' + 'days}'}, {'{' + 'integrity}'})
                  </span>
                </span>
                <textarea
                  rows={2}
                  value={draftRules.redemptionDescTemplate}
                  onChange={(e) =>
                    setDraftRules((r) => ({ ...r, redemptionDescTemplate: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </label>

              {/* Live Athlete Preview */}
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-3 space-y-1">
                <p className="text-[9.5px] font-black uppercase tracking-wider text-rose-300">
                  Aperçu Athlète (exemple Rang A perdu)
                </p>
                <p className="text-xs font-extrabold text-white">{previewRedemptionTitle}</p>
                <p className="text-[11px] text-zinc-300">{previewRedemptionDesc}</p>
              </div>
            </div>
          </section>

          {/* 3. Weekly Speed Bonus & Anti-Cheat Speed Window */}
          <section className="rounded-2xl bg-[#111115] border border-emerald-500/35 p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display text-lg font-extrabold uppercase text-white">
                3. Bonus Vitesse & Fenêtre Anti-Triche
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-300">Séances Éclair / sem.</span>
                <input
                  type="number"
                  min={2}
                  max={7}
                  value={draftRules.speedBonusSessionsPerWeek}
                  onChange={(e) =>
                    setDraftRules((r) => ({
                      ...r,
                      speedBonusSessionsPerWeek: Math.max(2, Math.min(7, Number(e.target.value) || 4)),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-extrabold text-white"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-300">Jours réduits (bonus)</span>
                <input
                  type="number"
                  step={0.5}
                  min={0.5}
                  max={5}
                  value={draftRules.speedBonusDaysReduction}
                  onChange={(e) =>
                    setDraftRules((r) => ({
                      ...r,
                      speedBonusDaysReduction: Math.max(0.5, Math.min(5, Number(e.target.value) || 1.5)),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-extrabold text-emerald-400"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-300">Plancher Anti-Triche (%)</span>
                <input
                  type="number"
                  min={35}
                  max={70}
                  value={draftRules.speedMinRatioPct}
                  onChange={(e) =>
                    setDraftRules((r) => ({
                      ...r,
                      speedMinRatioPct: Math.max(35, Math.min(70, Number(e.target.value) || 50)),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-extrabold text-rose-300"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-300">Plafond Éclair (%)</span>
                <input
                  type="number"
                  min={70}
                  max={95}
                  value={draftRules.speedMaxRatioPct}
                  onChange={(e) =>
                    setDraftRules((r) => ({
                      ...r,
                      speedMaxRatioPct: Math.max(70, Math.min(95, Number(e.target.value) || 85)),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-extrabold text-amber-300"
                />
              </label>
            </div>

            <p className="text-[11px] text-zinc-400 bg-zinc-950 border border-zinc-800 rounded-xl p-2.5">
              Exemple pour une séance de <strong className="text-white">15 min</strong> : validée comme Éclair entre{' '}
              <strong className="text-emerald-400">{sample15MinFloor} min</strong> et{' '}
              <strong className="text-emerald-400">{sample15MinCeil} min</strong>. Sous{' '}
              <strong className="text-rose-400">{sample15MinFloor} min</strong> = rejeté par l’Anti-Triche.
            </p>
          </section>

          <button
            type="submit"
            className="w-full py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 active:scale-[0.99] transition"
          >
            <Check className="w-4 h-4 stroke-[3]" /> Enregistrer les règles en direct
          </button>
        </form>
      )}

      {/* ===================================================================== */}
      {/* MODAL ÉDITEUR D'UNE ÉPREUVE BOSS (TOUT PERSONNALISER)                 */}
      {/* ===================================================================== */}
      {editingTrial && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCommitTrial}
            className="w-full max-w-xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 flex flex-col overflow-hidden animate-pop-in"
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <RankBadgeSvg code={editingTrial.toCode} size="xs" />
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                    Quête de Passage • {editingTrial.fromCode} → {editingTrial.toCode}
                  </p>
                  <h3 className="font-display text-xl font-extrabold uppercase text-white truncate">
                    Personnaliser le Boss
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingTrial(null)}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Title, Difficulty & Briefing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-300">Nom de l’épreuve</span>
                  <input
                    type="text"
                    required
                    value={editingTrial.title}
                    onChange={(e) =>
                      setEditingTrial((p) => (p ? { ...p, title: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-300">Label difficulté</span>
                  <input
                    type="text"
                    value={editingTrial.difficultyLabel}
                    onChange={(e) =>
                      setEditingTrial((p) => (p ? { ...p, difficultyLabel: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-300">Briefing Coach affiché aux joueurs</span>
                <textarea
                  rows={2}
                  value={editingTrial.briefing}
                  onChange={(e) =>
                    setEditingTrial((p) => (p ? { ...p, briefing: e.target.value } : p))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </label>

              {/* Strict Conditions Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="block space-y-1 text-[11px]">
                  <span className="font-bold text-amber-300">Chrono max (min)</span>
                  <input
                    type="number"
                    min={5}
                    max={90}
                    value={editingTrial.timeLimitMin}
                    onChange={(e) =>
                      setEditingTrial((p) =>
                        p ? { ...p, timeLimitMin: Number(e.target.value) || 15 } : p
                      )
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-extrabold text-white"
                  />
                </label>
                <label className="block space-y-1 text-[11px]">
                  <span className="font-bold text-emerald-400">Intégrité min (%)</span>
                  <input
                    type="number"
                    min={50}
                    max={98}
                    value={editingTrial.minIntegrityScore}
                    onChange={(e) =>
                      setEditingTrial((p) =>
                        p ? { ...p, minIntegrityScore: Number(e.target.value) || 85 } : p
                      )
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-extrabold text-white"
                  />
                </label>
                <label className="block space-y-1 text-[11px]">
                  <span className="font-bold text-sky-300">Séances propres</span>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={editingTrial.requiredCleanSessions}
                    onChange={(e) =>
                      setEditingTrial((p) =>
                        p ? { ...p, requiredCleanSessions: Math.max(0, Number(e.target.value) || 0) } : p
                      )
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-extrabold text-white"
                  />
                </label>
                <label className="block space-y-1 text-[11px]">
                  <span className="font-bold text-rose-300">Séances Éclair</span>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    value={editingTrial.requiredFastSessions}
                    onChange={(e) =>
                      setEditingTrial((p) =>
                        p ? { ...p, requiredFastSessions: Math.max(0, Number(e.target.value) || 0) } : p
                      )
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-extrabold text-white"
                  />
                </label>
              </div>

              {/* XP & Cover Image */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-300">Récompense XP</span>
                  <input
                    type="number"
                    min={50}
                    max={5000}
                    step={10}
                    value={editingTrial.rewardXp}
                    onChange={(e) =>
                      setEditingTrial((p) =>
                        p ? { ...p, rewardXp: Number(e.target.value) || 200 } : p
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-extrabold text-amber-400"
                  />
                </label>
                <div className="space-y-1 text-xs">
                  <span className="font-bold text-zinc-300 block">Photo de fond</span>
                  <div className="flex items-center gap-2">
                    <img
                      src={editingTrial.coverImage}
                      alt="Cover"
                      className="w-9 h-9 rounded-lg object-cover object-top border border-zinc-700 shrink-0"
                    />
                    <select
                      value={
                        COVER_PRESETS.some((p) => p.url === editingTrial.coverImage)
                          ? editingTrial.coverImage
                          : ''
                      }
                      onChange={(e) => {
                        if (e.target.value) {
                          setEditingTrial((p) => (p ? { ...p, coverImage: e.target.value } : p));
                        }
                      }}
                      className="flex-1 px-2.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                    >
                      <option value="">Photo personnalisée</option>
                      {COVER_PRESETS.map((pr) => (
                        <option key={pr.url} value={pr.url}>
                          {pr.label}
                        </option>
                      ))}
                    </select>
                    <input
                      ref={coverInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleCoverUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => coverInputRef.current?.click()}
                      className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-700 flex items-center justify-center text-amber-400 shrink-0"
                      title="Importer une photo"
                    >
                      <ImagePlus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Boss Workout Exercises Builder */}
              <div className="space-y-2.5 pt-2 border-t border-zinc-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                    Exercices du Boss ({editingTrial.bossWorkout.exercises.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowExercisePicker((v) => !v)}
                    className="px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/50 text-amber-300 text-[11px] font-extrabold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Ajouter un exercice
                  </button>
                </div>

                {/* Searchable Catalog Picker */}
                {showExercisePicker && (
                  <div className="rounded-2xl bg-zinc-950 border border-amber-500/40 p-3 space-y-2.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={exSearch}
                        onChange={(e) => setExSearch(e.target.value)}
                        placeholder="Rechercher un exercice (pompes, squat, traction...)"
                        className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div className="max-h-44 overflow-y-auto space-y-1">
                      {filteredCatalog.map((ex) => (
                        <button
                          type="button"
                          key={ex.id}
                          onClick={() => addEditingExercise(ex.id)}
                          className="w-full px-2.5 py-2 rounded-xl bg-zinc-900/70 hover:bg-amber-500/15 border border-zinc-800 flex items-center justify-between gap-2 text-left"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{ex.name}</p>
                            <p className="text-[10px] text-zinc-500">
                              {MUSCLE_LABELS[ex.primaryMuscle]}
                            </p>
                          </div>
                          <Plus className="w-4 h-4 text-amber-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Existing Exercises List */}
                <div className="space-y-2">
                  {editingTrial.bossWorkout.exercises.map((spec, idx) => {
                    const ex = EXERCISE_MAP[spec.exerciseId];
                    const isTimed = spec.mode
                      ? spec.mode === 'timed'
                      : ex?.loadType === 'timed';
                    return (
                      <div
                        key={`${spec.exerciseId}-${idx}`}
                        className="rounded-2xl bg-zinc-950 border border-zinc-800 p-3 space-y-2.5"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-11 h-11 rounded-xl bg-[#15151C] border border-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
                            <ExerciseFigureSvg
                              exerciseId={spec.exerciseId}
                              animated={false}
                              size="sm"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-extrabold text-white truncate">
                              {ex?.name ?? spec.exerciseId}
                            </p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  updateEditingExercise(idx, {
                                    mode: isTimed ? 'reps' : 'timed',
                                    repsMin: isTimed ? 12 : 40,
                                    repsMax: isTimed ? 12 : 40,
                                  })
                                }
                                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border ${
                                  isTimed
                                    ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                                    : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                                }`}
                              >
                                {isTimed ? 'Mode Chrono (s)' : 'Mode Reps'}
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveEditingExercise(idx, -1)}
                              disabled={idx === 0}
                              className="w-7 h-7 rounded-lg bg-zinc-900 text-zinc-400 disabled:opacity-30 flex items-center justify-center"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveEditingExercise(idx, 1)}
                              disabled={idx === editingTrial.bossWorkout.exercises.length - 1}
                              className="w-7 h-7 rounded-lg bg-zinc-900 text-zinc-400 disabled:opacity-30 flex items-center justify-center"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeEditingExercise(idx)}
                              disabled={editingTrial.bossWorkout.exercises.length <= 1}
                              className="w-7 h-7 rounded-lg bg-rose-500/15 text-rose-400 disabled:opacity-30 flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <label className="text-[10px] text-zinc-400 space-y-0.5">
                            <span>Séries</span>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={spec.sets}
                              onChange={(e) =>
                                updateEditingExercise(idx, {
                                  sets: Math.max(1, Math.min(10, Number(e.target.value) || 1)),
                                })
                              }
                              className="w-full px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-extrabold text-white text-center"
                            />
                          </label>
                          <label className="text-[10px] text-zinc-400 space-y-0.5">
                            <span>{isTimed ? 'Secondes' : 'Répétitions'}</span>
                            <input
                              type="number"
                              min={isTimed ? 10 : 1}
                              max={isTimed ? 300 : 100}
                              value={spec.repsMin}
                              onChange={(e) => {
                                const v = Math.max(1, Number(e.target.value) || 1);
                                updateEditingExercise(idx, { repsMin: v, repsMax: v });
                              }}
                              className="w-full px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-extrabold text-amber-400 text-center"
                            />
                          </label>
                          <label className="text-[10px] text-zinc-400 space-y-0.5">
                            <span>Repos (s)</span>
                            <input
                              type="number"
                              min={10}
                              max={180}
                              step={5}
                              value={spec.restSec}
                              onChange={(e) =>
                                updateEditingExercise(idx, {
                                  restSec: Math.max(10, Math.min(180, Number(e.target.value) || 30)),
                                })
                              }
                              className="w-full px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-extrabold text-zinc-200 text-center"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-zinc-800 flex items-center gap-2.5 bg-[#0D0D11]">
              <button
                type="button"
                onClick={() => setEditingTrial(null)}
                className="px-4 py-3 rounded-2xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="flex-1 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4 stroke-[3]" /> Enregistrer l’Épreuve Boss
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
