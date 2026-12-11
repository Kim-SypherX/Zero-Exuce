import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  RefreshCw,
  Plus,
  Trash2,
  StickyNote,
  Info,
  Trophy,
  X,
  Search,
  Timer,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import {
  ActiveWorkout,
  CompletedWorkout,
  Exercise,
  SetLog,
  UserProfile,
} from '../types';
import { EXERCISE_MAP, EXERCISES, MUSCLE_LABELS } from '../data/exercises';
import {
  detectSetPR,
  effectiveLoadKg,
  getExerciseHistory,
  suggestNextTarget,
  uid,
} from '../engine/trainingEngine';
import {
  playPRCue,
  playRestFinishedCue,
  playSetCompleteCue,
  vibrate,
} from '../utils/audio';

interface WorkoutLoggerViewProps {
  activeWorkout: ActiveWorkout;
  previousWorkouts: CompletedWorkout[];
  profile: UserProfile;
  pinnedNotes: Record<string, string>;
  onUpdateWorkout: (updated: ActiveWorkout) => void;
  onSavePinnedNote: (exerciseId: string, note: string) => void;
  onFinishWorkout: () => void;
  onMinimize: () => void;
  onDiscardWorkout: () => void;
}

export const WorkoutLoggerView: React.FC<WorkoutLoggerViewProps> = ({
  activeWorkout,
  previousWorkouts,
  profile,
  pinnedNotes,
  onUpdateWorkout,
  onSavePinnedNote,
  onFinishWorkout,
  onMinimize,
  onDiscardWorkout,
}) => {
  const [elapsedSec, setElapsedSec] = useState(() =>
    Math.max(0, Math.floor((Date.now() - new Date(activeWorkout.startedAt).getTime()) / 1000))
  );
  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [restTotal, setRestTotal] = useState<number>(90);
  const [swapTargetAexId, setSwapTargetAexId] = useState<string | null>(null);
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [openCoachId, setOpenCoachId] = useState<string | null>(null);
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const [prBanner, setPrBanner] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSec(
        Math.max(0, Math.floor((Date.now() - new Date(activeWorkout.startedAt).getTime()) / 1000))
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeWorkout.startedAt]);

  useEffect(() => {
    if (restRemaining <= 0) return;
    const id = window.setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          playRestFinishedCue();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRemaining > 0]);

  const liveStats = useMemo(() => {
    let completedSets = 0;
    let totalSets = 0;
    let totalVolume = 0;
    for (const aex of activeWorkout.exercises) {
      const ex = EXERCISE_MAP[aex.exerciseId];
      for (const s of aex.sets) {
        totalSets += 1;
        if (s.completed) {
          completedSets += 1;
          if (!s.isWarmup && ex) {
            totalVolume += effectiveLoadKg(ex, s.weightKg, profile.bodyweightKg) * (ex.loadType === 'timed' ? 0 : s.reps);
          }
        }
      }
    }
    return { completedSets, totalSets, totalVolume: Math.round(totalVolume) };
  }, [activeWorkout, profile.bodyweightKg]);

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const updateSet = (aexId: string, setId: string, patch: Partial<SetLog>, startRestOnComplete = false) => {
    const targetAex = activeWorkout.exercises.find((e) => e.id === aexId);
    const ex = targetAex ? EXERCISE_MAP[targetAex.exerciseId] : undefined;
    const hist = ex ? getExerciseHistory(ex.id, previousWorkouts, profile.bodyweightKg) : null;

    const updatedExercises = activeWorkout.exercises.map((aex) => {
      if (aex.id !== aexId) return aex;
      return {
        ...aex,
        sets: aex.sets.map((s) => {
          if (s.id !== setId) return s;
          const nextSet: SetLog = { ...s, ...patch };
          if (patch.completed && ex && hist) {
            const prs = detectSetPR(ex, nextSet, hist, profile.bodyweightKg);
            nextSet.isPR = prs.length > 0;
            nextSet.prTypes = prs;
            if (prs.length > 0) {
              playPRCue();
              setPrBanner(`Nouveau PR : ${ex.name}`);
              setTimeout(() => setPrBanner(null), 3000);
            } else {
              playSetCompleteCue();
            }
          }
          return nextSet;
        }),
      };
    });

    onUpdateWorkout({ ...activeWorkout, exercises: updatedExercises });

    if (startRestOnComplete && patch.completed && targetAex) {
      setRestTotal(targetAex.restSec);
      setRestRemaining(targetAex.restSec);
    }
  };

  const addSetToExercise = (aexId: string) => {
    vibrate(12);
    const updated = activeWorkout.exercises.map((aex) => {
      if (aex.id !== aexId) return aex;
      const last = aex.sets[aex.sets.length - 1];
      const newSet: SetLog = {
        id: uid('set'),
        weightKg: last?.weightKg ?? 20,
        reps: last?.reps ?? aex.targetRepsMin,
        rpe: last?.rpe ?? 8,
        completed: false,
      };
      return { ...aex, sets: [...aex.sets, newSet] };
    });
    onUpdateWorkout({ ...activeWorkout, exercises: updated });
  };

  const removeSetFromExercise = (aexId: string, setId: string) => {
    const updated = activeWorkout.exercises.map((aex) => {
      if (aex.id !== aexId || aex.sets.length <= 1) return aex;
      return { ...aex, sets: aex.sets.filter((s) => s.id !== setId) };
    });
    onUpdateWorkout({ ...activeWorkout, exercises: updated });
  };

  const handleSwapExercise = (aexId: string, newEx: Exercise) => {
    vibrate(20);
    const hist = getExerciseHistory(newEx.id, previousWorkouts, profile.bodyweightKg);
    const suggestion = suggestNextTarget(newEx, hist, 8, 12, activeWorkout.readinessAtStart ?? 80);
    const updated = activeWorkout.exercises.map((aex) => {
      if (aex.id !== aexId) return aex;
      return {
        ...aex,
        originalExerciseId: aex.originalExerciseId ?? aex.exerciseId,
        exerciseId: newEx.id,
        restSec: newEx.defaultRestSec,
        sets: aex.sets.map((s) =>
          s.completed ? s : { ...s, weightKg: suggestion.weightKg, reps: suggestion.reps }
        ),
      };
    });
    onUpdateWorkout({ ...activeWorkout, exercises: updated });
    setSwapTargetAexId(null);
    setSearchQuery('');
  };

  const handleAddExercise = (newEx: Exercise) => {
    vibrate(20);
    const hist = getExerciseHistory(newEx.id, previousWorkouts, profile.bodyweightKg);
    const suggestion = suggestNextTarget(newEx, hist, 8, 12, activeWorkout.readinessAtStart ?? 80);
    const sets: SetLog[] = Array.from({ length: 3 }).map(() => ({
      id: uid('set'),
      weightKg: suggestion.weightKg,
      reps: suggestion.reps,
      rpe: 8,
      completed: false,
    }));
    onUpdateWorkout({
      ...activeWorkout,
      exercises: [
        ...activeWorkout.exercises,
        {
          id: uid('aex'),
          exerciseId: newEx.id,
          targetSets: 3,
          targetRepsMin: 8,
          targetRepsMax: 12,
          restSec: newEx.defaultRestSec,
          sets,
        },
      ],
    });
    setShowAddExercise(false);
    setSearchQuery('');
  };

  const swapSourceAex = swapTargetAexId
    ? activeWorkout.exercises.find((e) => e.id === swapTargetAexId)
    : null;
  const swapSourceEx = swapSourceAex ? EXERCISE_MAP[swapSourceAex.exerciseId] : null;

  const swapCandidates = useMemo(() => {
    if (!swapSourceEx) return [];
    const q = searchQuery.trim().toLowerCase();
    return EXERCISES.filter((e) => e.id !== swapSourceEx.id)
      .filter((e) => !q || e.name.toLowerCase().includes(q) || MUSCLE_LABELS[e.primaryMuscle].toLowerCase().includes(q))
      .sort((a, b) => (a.primaryMuscle === swapSourceEx.primaryMuscle ? 0 : 1) - (b.primaryMuscle === swapSourceEx.primaryMuscle ? 0 : 1));
  }, [swapSourceEx, searchQuery]);

  const addCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EXERCISES.filter(
      (e) => !q || e.name.toLowerCase().includes(q) || MUSCLE_LABELS[e.primaryMuscle].toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const progressPct =
    liveStats.totalSets > 0 ? Math.round((liveStats.completedSets / liveStats.totalSets) * 100) : 0;

  return (
    <div className="fixed inset-0 z-40 bg-[#09090B] flex flex-col overflow-hidden">
      {/* Clean Top Bar */}
      <header className="shrink-0 bg-[#111115]/95 backdrop-blur border-b border-zinc-800 px-4 py-3">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={onMinimize}
              className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white"
              aria-label="Réduire"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <div className="text-center min-w-0">
              <h1 className="font-display text-lg font-extrabold uppercase text-white truncate">
                {activeWorkout.name}
              </h1>
              <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-400">
                <span className="flex items-center gap-1 text-amber-400 font-bold">
                  <Clock className="w-3 h-3" /> {formatClock(elapsedSec)}
                </span>
                <span>{liveStats.totalVolume.toLocaleString('fr-FR')} kg</span>
                <span>{liveStats.completedSets}/{liveStats.totalSets}</span>
              </div>
            </div>
            <button
              onClick={() => {
                vibrate(35);
                onFinishWorkout();
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider"
            >
              Finir
            </button>
          </div>
          <div className="h-1 w-full rounded-full bg-zinc-900 mt-3 overflow-hidden">
            <div className="h-full bg-amber-400 transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </header>

      {/* PR Toast */}
      {prBanner && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider shadow-2xl animate-pop-in flex items-center gap-2">
          <Trophy className="w-4 h-4" /> {prBanner}
        </div>
      )}

      {/* Exercises Stream */}
      <main className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 pb-32">
        <div className="max-w-2xl mx-auto space-y-4">
          {activeWorkout.exercises.map((aex) => {
            const ex = EXERCISE_MAP[aex.exerciseId];
            if (!ex) return null;
            const hist = getExerciseHistory(ex.id, previousWorkouts, profile.bodyweightKg);
            const suggestion = suggestNextTarget(
              ex,
              hist,
              aex.targetRepsMin,
              aex.targetRepsMax,
              activeWorkout.readinessAtStart ?? 80
            );
            const pinnedNote = pinnedNotes[ex.id] ?? '';
            const coachOpen = openCoachId === aex.id;
            const noteOpen = openNoteId === aex.id;
            const inc = ex.defaultIncrementKg || 1.25;

            return (
              <section key={aex.id} className="rounded-3xl bg-[#111115] border border-zinc-800/80 p-4 space-y-3">
                {/* Title + Minimal Icon Actions */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-xl font-extrabold uppercase text-white truncate">
                      {ex.name}
                    </h2>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      <span className="text-emerald-400 font-semibold">{suggestion.label}</span>
                      <span> • {aex.restSec}s</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setOpenNoteId(noteOpen ? null : aex.id)}
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                        pinnedNote
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-white'
                      }`}
                      title="Note épinglée"
                    >
                      <StickyNote className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setOpenCoachId(coachOpen ? null : aex.id)}
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                        coachOpen
                          ? 'bg-zinc-800 border-zinc-700 text-white'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-white'
                      }`}
                      title="Technique"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setSwapTargetAexId(aex.id);
                        setSearchQuery('');
                      }}
                      className="w-8 h-8 rounded-xl bg-zinc-950 border border-zinc-800 text-amber-400 hover:bg-zinc-900 flex items-center justify-center"
                      title="Swap (machine occupée)"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Pinned note */}
                {(pinnedNote || noteOpen) && (
                  <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25">
                    {noteOpen ? (
                      <div className="flex gap-2">
                        <input
                          value={pinnedNote}
                          onChange={(e) => onSavePinnedNote(ex.id, e.target.value)}
                          placeholder="Note technique persistante..."
                          className="flex-1 bg-transparent text-xs text-white focus:outline-none"
                        />
                        <button onClick={() => setOpenNoteId(null)} className="text-xs font-bold text-amber-400">
                          OK
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-amber-200/90">{pinnedNote}</p>
                    )}
                  </div>
                )}

                {/* Coach cues */}
                {coachOpen && (
                  <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-1.5 text-xs text-zinc-300">
                    {ex.instructions.map((step, i) => (
                      <p key={i}>{i + 1}. {step}</p>
                    ))}
                    <p className="text-rose-300 pt-1">
                      <strong>À éviter :</strong> {ex.coachMistake}
                    </p>
                  </div>
                )}

                {/* Clean Set Grid */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-12 gap-1.5 px-1 text-[10px] font-bold uppercase text-zinc-500">
                    <div className="col-span-1 text-center">#</div>
                    <div className="col-span-5 text-center">
                      {ex.loadType === 'weighted' ? 'KG' : ex.loadType === 'bodyweight_plus' ? '+KG' : 'TYPE'}
                    </div>
                    <div className="col-span-3 text-center">
                      {ex.loadType === 'timed' ? 'SEC' : 'REPS'}
                    </div>
                    <div className="col-span-3 text-center">OK</div>
                  </div>

                  {aex.sets.map((s, setIdx) => {
                    const prev = hist.lastSessionSets[setIdx];
                    return (
                      <div
                        key={s.id}
                        className={`grid grid-cols-12 gap-1.5 items-center py-1.5 px-1.5 rounded-2xl border transition ${
                          s.completed
                            ? s.isPR
                              ? 'bg-amber-500/15 border-amber-400/50'
                              : 'bg-emerald-500/10 border-emerald-500/30'
                            : 'bg-zinc-950/70 border-zinc-900'
                        }`}
                      >
                        <div className="col-span-1 text-center text-xs font-bold text-zinc-400">
                          {setIdx + 1}
                        </div>

                        <div className="col-span-5 flex items-center justify-center gap-1">
                          {ex.loadType === 'weighted' || ex.loadType === 'bodyweight_plus' ? (
                            <>
                              <button
                                onClick={() =>
                                  updateSet(aex.id, s.id, {
                                    weightKg: Math.max(0, Math.round((s.weightKg - inc) * 100) / 100),
                                  })
                                }
                                className="w-7 h-8 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs font-bold"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={s.weightKg}
                                onChange={(e) =>
                                  updateSet(aex.id, s.id, { weightKg: Math.max(0, parseFloat(e.target.value) || 0) })
                                }
                                className="w-14 h-8 rounded-lg bg-zinc-900 border border-zinc-800 text-center text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                              />
                              <button
                                onClick={() =>
                                  updateSet(aex.id, s.id, {
                                    weightKg: Math.round((s.weightKg + inc) * 100) / 100,
                                  })
                                }
                                className="w-7 h-8 rounded-lg bg-zinc-900 border border-zinc-800 text-amber-400 text-xs font-bold"
                              >
                                +
                              </button>
                            </>
                          ) : (
                            <span className="text-xs font-semibold text-zinc-500">
                              {ex.loadType === 'timed' ? 'Gainage' : 'PDC'}
                            </span>
                          )}
                        </div>

                        <div className="col-span-3 flex flex-col items-center">
                          <input
                            type="number"
                            min="1"
                            value={s.reps}
                            onChange={(e) =>
                              updateSet(aex.id, s.id, { reps: Math.max(0, parseInt(e.target.value, 10) || 0) })
                            }
                            className="w-14 h-8 rounded-lg bg-zinc-900 border border-zinc-800 text-center text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                          />
                          {prev && (
                            <span className="text-[9px] text-zinc-600">
                              {prev.weightKg > 0 ? `${prev.weightKg}x` : ''}{prev.reps}
                            </span>
                          )}
                        </div>

                        <div className="col-span-3 flex items-center justify-center gap-1">
                          <button
                            onClick={() =>
                              updateSet(aex.id, s.id, { completed: !s.completed }, !s.completed)
                            }
                            className={`w-9 h-9 rounded-xl flex items-center justify-center transition active:scale-90 ${
                              s.completed
                                ? 'bg-emerald-500 text-zinc-950'
                                : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                            }`}
                            aria-label="Valider série"
                          >
                            <Check className="w-4 h-4 stroke-[3]" />
                          </button>
                          {aex.sets.length > 1 && !s.completed && (
                            <button
                              onClick={() => removeSetFromExercise(aex.id, s.id)}
                              className="p-1 text-zinc-600 hover:text-rose-400"
                              aria-label="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  onClick={() => addSetToExercise(aex.id)}
                  className="w-full py-2 rounded-xl bg-zinc-950 hover:bg-zinc-900 border border-zinc-900 text-xs font-bold text-zinc-400 hover:text-amber-400 flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Série
                </button>
              </section>
            );
          })}

          <div className="flex gap-2.5 pt-1">
            <button
              onClick={() => {
                setShowAddExercise(true);
                setSearchQuery('');
              }}
              className="flex-1 py-3 rounded-2xl bg-[#111115] border border-zinc-800 text-xs font-bold text-zinc-300 flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4 text-amber-400" /> Exercice
            </button>
            <button
              onClick={onDiscardWorkout}
              className="px-4 py-3 rounded-2xl bg-[#111115] border border-zinc-800 text-xs font-bold text-zinc-500 hover:text-rose-400"
            >
              Annuler
            </button>
          </div>
        </div>
      </main>

      {/* Compact Floating Rest Timer */}
      <div className="fixed bottom-0 inset-x-0 z-40 px-3 pb-safe pt-2 bg-gradient-to-t from-[#09090B] via-[#09090B]/95 to-transparent">
        <div className="max-w-2xl mx-auto">
          {restRemaining > 0 ? (
            <div className="p-3 rounded-2xl bg-[#141419] border border-amber-500/45 flex items-center justify-between gap-3 shadow-2xl">
              <div className="flex items-center gap-3">
                <span className="font-display text-2xl font-extrabold text-amber-400 w-14 text-center">
                  {formatClock(restRemaining)}
                </span>
                <div className="w-24 sm:w-36 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-1000"
                    style={{ width: `${Math.min(100, (restRemaining / Math.max(1, restTotal)) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setRestRemaining((r) => Math.max(0, r - 15))}
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-900 text-xs font-bold text-zinc-300"
                >
                  -15s
                </button>
                <button
                  onClick={() => {
                    setRestRemaining((r) => r + 15);
                    setRestTotal((t) => Math.max(t, restRemaining + 15));
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-900 text-xs font-bold text-amber-400"
                >
                  +15s
                </button>
                <button
                  onClick={() => setRestRemaining(0)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 text-zinc-950 text-xs font-extrabold"
                >
                  Go
                </button>
              </div>
            </div>
          ) : (
            <div className="px-3.5 py-2.5 rounded-2xl bg-[#111115] border border-zinc-800/90 flex items-center justify-between text-xs">
              <span className="text-zinc-500 flex items-center gap-1.5">
                <Timer className="w-3.5 h-3.5 text-amber-400" /> Repos auto
              </span>
              <div className="flex gap-1.5">
                {[60, 90, 120].map((sec) => (
                  <button
                    key={sec}
                    onClick={() => {
                      setRestTotal(sec);
                      setRestRemaining(sec);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 text-zinc-300 font-bold"
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Swap / Add Exercise Sheet */}
      {(swapTargetAexId || showAddExercise) && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 max-h-[82vh] flex flex-col animate-pop-in">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold uppercase text-white">
                {swapTargetAexId ? 'Remplacer (aujourd’hui)' : 'Ajouter un exercice'}
              </h3>
              <button
                onClick={() => {
                  setSwapTargetAexId(null);
                  setShowAddExercise(false);
                }}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-zinc-800">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {(swapTargetAexId ? swapCandidates : addCandidates).map((cand) => (
                <button
                  key={cand.id}
                  onClick={() =>
                    swapTargetAexId ? handleSwapExercise(swapTargetAexId, cand) : handleAddExercise(cand)
                  }
                  className="w-full text-left px-3.5 py-3 rounded-2xl bg-zinc-950 hover:bg-zinc-900 border border-zinc-800/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{cand.name}</p>
                    <p className="text-[11px] text-zinc-400">
                      {MUSCLE_LABELS[cand.primaryMuscle]} • {cand.equipment.join(', ')}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-600 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
