import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  HelpCircle,
  Check,
  SkipBack,
  SkipForward,
  ChevronRight,
  ArrowLeftRight,
  Pause,
  Play,
  X,
  Trophy,
  StickyNote,
} from 'lucide-react';
import { ActiveWorkout, CompletedWorkout, UserProfile } from '../types';
import { EXERCISE_MAP, MUSCLE_LABELS } from '../data/exercises';
import { detectSetPR, getExerciseHistory } from '../engine/trainingEngine';
import { ExerciseFigureSvg } from './ExerciseFigureSvg';
import {
  playPRCue,
  playRestFinishedCue,
  playSetCompleteCue,
  vibrate,
} from '../utils/audio';

interface GuidedWorkoutPlayerProps {
  activeWorkout: ActiveWorkout;
  previousWorkouts: CompletedWorkout[];
  profile: UserProfile;
  pinnedNotes: Record<string, string>;
  onUpdateWorkout: (updated: ActiveWorkout) => void;
  onSavePinnedNote: (exerciseId: string, note: string) => void;
  onFinishWorkout: (finalWorkout: ActiveWorkout) => void;
  onMinimize: () => void;
  onDiscardWorkout: () => void;
}

type PlayerPhase = 'ready' | 'exercise' | 'rest';

export const GuidedWorkoutPlayer: React.FC<GuidedWorkoutPlayerProps> = ({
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
  // Flatten sets into a smooth guided step sequence while keeping full ActiveWorkout sync
  const steps = useMemo(() => {
    const arr: { exIdx: number; setIdx: number; totalSetsInEx: number }[] = [];
    activeWorkout.exercises.forEach((aex, exIdx) => {
      aex.sets.forEach((_, setIdx) => {
        arr.push({ exIdx, setIdx, totalSetsInEx: aex.sets.length });
      });
    });
    return arr;
  }, [activeWorkout.exercises]);

  const [stepIndex, setStepIndex] = useState(0);
  const [phase, setPhase] = useState<PlayerPhase>('ready');
  const [readySec, setReadySec] = useState(10);
  const [timerSec, setTimerSec] = useState(30);
  const [timerPaused, setTimerPaused] = useState(false);
  const [restSec, setRestSec] = useState(25);
  const [soundOn, setSoundOn] = useState(true);
  const [showAdjuster, setShowAdjuster] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [prToast, setPrToast] = useState<string | null>(null);

  const currentStep = steps[stepIndex] ?? steps[0];
  const currentAex = activeWorkout.exercises[currentStep?.exIdx ?? 0];
  const currentEx = currentAex ? EXERCISE_MAP[currentAex.exerciseId] : undefined;
  const currentSet = currentAex?.sets[currentStep?.setIdx ?? 0];

  const nextStep = steps[stepIndex + 1];
  const nextAex = nextStep ? activeWorkout.exercises[nextStep.exIdx] : undefined;
  const nextEx = nextAex ? EXERCISE_MAP[nextAex.exerciseId] : undefined;

  const isTimed = currentAex?.mode
    ? currentAex.mode === 'timed'
    : currentEx?.loadType === 'timed';
  const formatClock = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  const isWeighted = currentEx?.loadType === 'weighted' || currentEx?.loadType === 'bodyweight_plus';
  const inc = currentEx?.defaultIncrementKg || 1.25;

  // Ready-to-go countdown (10s)
  useEffect(() => {
    if (phase !== 'ready') return;
    const id = window.setInterval(() => {
      setReadySec((prev) => {
        if (prev <= 1) {
          if (soundOn) playSetCompleteCue();
          enterExercisePhase(stepIndex);
          return 10;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, stepIndex, soundOn]);

  // Timed exercise countdown
  useEffect(() => {
    if (phase !== 'exercise' || !isTimed || timerPaused) return;
    const id = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          handleCompleteCurrentStep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, isTimed, timerPaused, stepIndex]);

  // Rest countdown
  useEffect(() => {
    if (phase !== 'rest') return;
    const id = window.setInterval(() => {
      setRestSec((prev) => {
        if (prev <= 1) {
          if (soundOn) playRestFinishedCue();
          enterExercisePhase(stepIndex);
          return 25;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, stepIndex, soundOn]);

  const enterExercisePhase = (idx: number) => {
    const st = steps[idx];
    const aex = st ? activeWorkout.exercises[st.exIdx] : undefined;
    const ex = aex ? EXERCISE_MAP[aex.exerciseId] : undefined;
    const setObj = aex?.sets[st.setIdx];
    setPhase('exercise');
    setTimerPaused(false);
    setShowAdjuster(false);
    const stepTimed = aex?.mode ? aex.mode === 'timed' : ex?.loadType === 'timed';
    if (stepTimed) {
      setTimerSec(Math.max(10, setObj?.reps ?? 30));
    }
  };

  const patchCurrentSet = (
    patch: Partial<{ weightKg: number; reps: number; completed: boolean }>
  ): ActiveWorkout => {
    if (!currentAex || !currentSet) return activeWorkout;
    const hist = currentEx ? getExerciseHistory(currentEx.id, previousWorkouts, profile.bodyweightKg) : null;

    const updated = activeWorkout.exercises.map((aex, eIdx) => {
      if (eIdx !== currentStep.exIdx) return aex;
      return {
        ...aex,
        sets: aex.sets.map((s, sIdx) => {
          if (sIdx !== currentStep.setIdx) return s;
          const next = { ...s, ...patch };
          if (patch.completed && currentEx && hist) {
            const prs = detectSetPR(currentEx, next, hist, profile.bodyweightKg);
            next.isPR = prs.length > 0;
            next.prTypes = prs;
            if (prs.length > 0) {
              if (soundOn) playPRCue();
              setPrToast(`Nouveau PR : ${currentEx.name}`);
              setTimeout(() => setPrToast(null), 2600);
            } else if (soundOn) {
              playSetCompleteCue();
            }
          }
          return next;
        }),
      };
    });
    const nextWorkout = { ...activeWorkout, exercises: updated };
    onUpdateWorkout(nextWorkout);
    return nextWorkout;
  };

  const handleCompleteCurrentStep = () => {
    vibrate(25);
    const updatedWorkout = patchCurrentSet({ completed: true });

    if (stepIndex >= steps.length - 1) {
      onFinishWorkout(updatedWorkout);
      return;
    }

    const nextIdx = stepIndex + 1;
    setStepIndex(nextIdx);
    const defaultRest = Math.min(90, Math.max(20, currentAex?.restSec ?? 30));
    setRestSec(defaultRest);
    setPhase('rest');
  };

  const handlePrevStep = () => {
    if (stepIndex <= 0) return;
    vibrate(12);
    const prevIdx = stepIndex - 1;
    setStepIndex(prevIdx);
    enterExercisePhase(prevIdx);
  };

  const handleSkipStep = () => {
    vibrate(12);
    if (stepIndex >= steps.length - 1) {
      onFinishWorkout(activeWorkout);
      return;
    }
    const nextIdx = stepIndex + 1;
    setStepIndex(nextIdx);
    enterExercisePhase(nextIdx);
  };

  if (!currentEx || !currentSet) return null;

  const progressPct = Math.round(((stepIndex + (phase === 'rest' ? 0 : 0.4)) / Math.max(1, steps.length)) * 100);
  const pinnedNote = pinnedNotes[currentEx.id] ?? '';

  // Circular ring helper for READY TO GO
  const ringR = 54;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC - (readySec / 10) * ringC;

  return (
    <div className="fixed inset-0 z-50 bg-[#09090B] flex flex-col overflow-hidden select-none">
      {/* PR Floating Toast */}
      {prToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider shadow-2xl flex items-center gap-1.5 animate-pop-in">
          <Trophy className="w-4 h-4" /> {prToast}
        </div>
      )}

      {/* TOP HALF — CLEAN STUDIO ANIMATION CANVAS (Matches Screenshots #1, #2, #6 in our dark palette!) */}
      <div
        className="relative flex-1 min-h-[44%] bg-[#121217] flex flex-col justify-between p-4"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {/* Top Overlay Controls */}
        <div className="max-w-xl w-full mx-auto flex items-center justify-between">
          <button
            onClick={onMinimize}
            className="w-10 h-10 rounded-full bg-zinc-900/90 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white"
            aria-label="Réduire la séance"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="text-center">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-zinc-400">
              {stepIndex + 1} / {steps.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSoundOn((s) => !s)}
              className="w-10 h-10 rounded-full bg-zinc-900/90 border border-zinc-800 flex items-center justify-center text-zinc-300"
              aria-label="Son"
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setShowInfo(true)}
              className="w-10 h-10 rounded-full bg-zinc-900/90 border border-zinc-800 flex items-center justify-center text-zinc-300"
              aria-label="Aide technique"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Animated Exercise Figure */}
        <div className="flex-1 flex items-center justify-center px-4">
          <ExerciseFigureSvg
            exerciseId={phase === 'rest' && nextEx ? nextEx.id : currentEx.id}
            animated={phase === 'exercise' ? !timerPaused : true}
            size="lg"
          />
        </div>

        {/* Bottom Progress Line separating Top Canvas & Bottom Control Deck */}
        <div className="absolute bottom-0 inset-x-0 h-1 bg-zinc-900">
          <div
            className="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all duration-300"
            style={{ width: `${Math.min(100, progressPct)}%` }}
          />
        </div>
      </div>

      {/* BOTTOM HALF — CONTROL DECK */}
      <div className="flex-1 bg-[#09090B] px-6 py-6 pb-safe flex flex-col justify-between max-w-xl w-full mx-auto">
        {phase === 'ready' && (
          <>
            <div className="text-center space-y-2 pt-2">
              <h1 className="font-display text-4xl font-extrabold uppercase tracking-wide text-amber-400">
                Prêt à partir !
              </h1>
              <button
                onClick={() => setShowInfo(true)}
                className="inline-flex items-center gap-1.5 text-base font-extrabold uppercase tracking-wide text-white"
              >
                <span>{currentEx.name}</span>
                <HelpCircle className="w-4 h-4 text-zinc-500" />
              </button>
            </div>

            {/* Circular Countdown Ring + Skip Chevron (Matches Screenshot #6!) */}
            <div className="flex items-center justify-center gap-6 my-auto">
              <div className="w-10" />
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90">
                  <circle cx="64" cy="64" r={ringR} fill="none" stroke="#18181B" strokeWidth="8" />
                  <circle
                    cx="64"
                    cy="64"
                    r={ringR}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringC}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-1000 linear"
                  />
                </svg>
                <span className="absolute font-display text-5xl font-extrabold text-white">
                  {readySec}
                </span>
              </div>
              <button
                onClick={() => {
                  vibrate(15);
                  enterExercisePhase(stepIndex);
                }}
                className="w-11 h-11 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-200 hover:text-amber-400"
                aria-label="Commencer maintenant"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>

            <div className="text-center">
              <button
                onClick={onDiscardWorkout}
                className="text-xs text-zinc-600 hover:text-rose-400"
              >
                Quitter la séance
              </button>
            </div>
          </>
        )}

        {phase === 'exercise' && (
          <>
            {/* Exercise Title & Set Indicator */}
            <div className="text-center space-y-1.5">
              {currentStep.totalSetsInEx > 1 && (
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                  Série {currentStep.setIdx + 1} / {currentStep.totalSetsInEx}
                </span>
              )}
              <button
                onClick={() => setShowInfo(true)}
                className="w-full flex items-center justify-center gap-2 text-lg sm:text-xl font-extrabold uppercase tracking-wide text-white"
              >
                <span className="truncate">{currentEx.name}</span>
                <HelpCircle className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>
              {pinnedNote && (
                <p className="text-[11px] text-amber-300/80 truncate">{pinnedNote}</p>
              )}
            </div>

            {/* Huge Centered Target Counter (×16 or 00:30) + Optional Charge/Reps Pill (Matches Screenshots #1 & #2!) */}
            <div className="text-center space-y-3 my-auto">
              <div className="font-display text-6xl sm:text-7xl font-extrabold tracking-tight text-white leading-none">
                {isTimed
                  ? formatClock(timerSec)
                  : `×${currentSet.reps}`}
              </div>

              <button
                onClick={() => setShowAdjuster((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300 hover:border-amber-500/40"
              >
                <span>
                  {isWeighted
                    ? `${currentSet.weightKg} kg • ${currentSet.reps} reps`
                    : isTimed
                    ? 'Chrono'
                    : 'Reps'}
                </span>
                <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
              </button>

              {/* Inline Compact Weight/Reps Adjuster when tapped */}
              {showAdjuster && (
                <div className="flex items-center justify-center gap-4 pt-1 animate-pop-in">
                  {isWeighted && (
                    <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl p-1">
                      <button
                        onClick={() =>
                          patchCurrentSet({
                            weightKg: Math.max(0, Math.round((currentSet.weightKg - inc) * 100) / 100),
                          })
                        }
                        className="w-8 h-8 rounded-lg bg-zinc-950 text-zinc-300 font-bold"
                      >
                        -
                      </button>
                      <span className="px-2 text-xs font-extrabold text-amber-400">
                        {currentSet.weightKg} kg
                      </span>
                      <button
                        onClick={() =>
                          patchCurrentSet({
                            weightKg: Math.round((currentSet.weightKg + inc) * 100) / 100,
                          })
                        }
                        className="w-8 h-8 rounded-lg bg-zinc-950 text-amber-400 font-bold"
                      >
                        +
                      </button>
                    </div>
                  )}

                  {!isTimed && (
                    <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl p-1">
                      <button
                        onClick={() => patchCurrentSet({ reps: Math.max(1, currentSet.reps - 1) })}
                        className="w-8 h-8 rounded-lg bg-zinc-950 text-zinc-300 font-bold"
                      >
                        -
                      </button>
                      <span className="px-2 text-xs font-extrabold text-white">
                        {currentSet.reps} reps
                      </span>
                      <button
                        onClick={() => patchCurrentSet({ reps: currentSet.reps + 1 })}
                        className="w-8 h-8 rounded-lg bg-zinc-950 text-amber-400 font-bold"
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom 3 Giant Thumb Controls: Prev / Complete-or-Pause / Next */}
            <div className="flex items-center gap-3">
              <button
                onClick={handlePrevStep}
                disabled={stepIndex === 0}
                className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 disabled:opacity-30 active:scale-95 transition"
                aria-label="Précédent"
              >
                <SkipBack className="w-5 h-5 fill-current" />
              </button>

              {isTimed ? (
                <button
                  onClick={() => setTimerPaused((p) => !p)}
                  className="flex-1 h-16 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 text-zinc-950 font-extrabold text-lg uppercase flex items-center justify-center gap-2 shadow-xl shadow-amber-500/20 active:scale-[0.98] transition"
                  aria-label={timerPaused ? 'Reprendre' : 'Pause'}
                >
                  {timerPaused ? <Play className="w-7 h-7 fill-current" /> : <Pause className="w-7 h-7 fill-current" />}
                </button>
              ) : (
                <button
                  onClick={handleCompleteCurrentStep}
                  className="flex-1 h-16 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 text-zinc-950 font-extrabold flex items-center justify-center shadow-xl shadow-amber-500/20 active:scale-[0.98] transition"
                  aria-label="Valider"
                >
                  <Check className="w-8 h-8 stroke-[3.5]" />
                </button>
              )}

              <button
                onClick={handleSkipStep}
                className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 active:scale-95 transition"
                aria-label="Suivant"
              >
                <SkipForward className="w-5 h-5 fill-current" />
              </button>
            </div>
          </>
        )}

        {phase === 'rest' && (
          <>
            <div className="text-center space-y-1">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-400">
                Repos
              </p>
              <div className="font-display text-7xl font-extrabold text-white leading-none">
                {formatClock(restSec)}
              </div>
            </div>

            {/* Next Exercise Preview */}
            {nextEx && (
              <div className="p-3.5 rounded-2xl bg-[#111115] border border-zinc-800 flex items-center justify-between gap-3 my-auto">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    À suivre ({stepIndex + 1}/{steps.length})
                  </p>
                  <p className="text-sm font-bold text-white truncate">{nextEx.name}</p>
                </div>
                <span className="text-xs font-extrabold text-amber-400 shrink-0">
                  {(nextAex?.mode ? nextAex.mode === 'timed' : nextEx.loadType === 'timed')
                    ? `${nextAex?.sets[nextStep.setIdx]?.reps ?? 30}s`
                    : `×${nextAex?.sets[nextStep.setIdx]?.reps ?? 10}`}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setRestSec((r) => r + 20)}
                className="h-14 rounded-2xl bg-zinc-900 border border-zinc-800 text-white font-extrabold text-sm uppercase tracking-wider"
              >
                +20s
              </button>
              <button
                onClick={() => {
                  vibrate(15);
                  enterExercisePhase(stepIndex);
                }}
                className="h-14 rounded-2xl bg-amber-500 text-zinc-950 font-extrabold text-sm uppercase tracking-wider"
              >
                Passer
              </button>
            </div>
          </>
        )}
      </div>

      {/* Exercise Technique & Persistent Note Sheet */}
      {showInfo && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 p-5 space-y-4 animate-pop-in">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  {MUSCLE_LABELS[currentEx.primaryMuscle]}
                </p>
                <h3 className="font-display text-2xl font-extrabold uppercase text-white">
                  {currentEx.name}
                </h3>
              </div>
              <button
                onClick={() => setShowInfo(false)}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="list-decimal list-inside space-y-1.5 text-xs text-zinc-300">
              {currentEx.instructions.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>

            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              <strong>À éviter :</strong> {currentEx.coachMistake}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-zinc-800">
              <label className="text-[11px] font-bold text-amber-400 flex items-center gap-1.5">
                <StickyNote className="w-3.5 h-3.5" /> Ma note épinglée
              </label>
              <input
                value={pinnedNote}
                onChange={(e) => onSavePinnedNote(currentEx.id, e.target.value)}
                placeholder="Ex : Banc cran 3, contrôle 3 sec..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
