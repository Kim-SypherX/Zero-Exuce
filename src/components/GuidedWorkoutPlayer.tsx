import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  Music,
  Sliders,
  Swords,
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
  ShieldCheck,
  ShieldAlert,
  Clock,
} from 'lucide-react';
import {
  ActiveWorkout,
  CompletedWorkout,
  UserProfile,
  WorkoutStepTelemetry,
} from '../types';
import { EXERCISE_MAP, MUSCLE_LABELS } from '../data/exercises';
import { detectSetPR, getExerciseHistory } from '../engine/trainingEngine';
import { getMinHumanDurationSec } from '../engine/rankMechanics';
import { ExerciseFigureSvg } from './ExerciseFigureSvg';
import {
  playPRCue,
  playSetCompleteCue,
  vibrate,
} from '../utils/audio';
import {
  GymMusicStyle,
  announceCountdownTick,
  announceExerciseGo,
  announceHalfway,
  announceReadyIntro,
  announceRestAndNext,
  announceWorkoutComplete,
  gymBeat,
  stopCoachVoice,
  unlockWorkoutAudio,
} from '../utils/workoutCoachAudio';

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

const READY_START_SEC = 5;

const MUSIC_LABELS: Record<GymMusicStyle, string> = {
  afro_drill: 'Afro-Drill',
  dark_phonk: 'Phonk',
  off: 'Off',
};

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
  // Flatten sets into a guided step sequence synced with ActiveWorkout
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
  const [readySec, setReadySec] = useState(READY_START_SEC);
  const [timerSec, setTimerSec] = useState(30);
  const [timerTotalSec, setTimerTotalSec] = useState(30);
  const [timerPaused, setTimerPaused] = useState(false);
  const [restSec, setRestSec] = useState(25);
  const [voiceOn, setVoiceOn] = useState(true);
  const [musicStyle, setMusicStyle] = useState<GymMusicStyle>('afro_drill');
  const [musicVolumePct, setMusicVolumePct] = useState<number>(() =>
    Math.round(gymBeat.getVolume() * 100)
  );
  const [showAudioMixer, setShowAudioMixer] = useState(false);
  const [showAdjuster, setShowAdjuster] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [prToast, setPrToast] = useState<string | null>(null);
  const [tempoAlert, setTempoAlert] = useState<string | null>(null);
  const [stepElapsedSec, setStepElapsedSec] = useState(0);
  const [workoutElapsedSec, setWorkoutElapsedSec] = useState(0);

  // Refs for anti-cheat monotonic clock, background tracking & step telemetry
  const workoutStartPerfRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : Date.now()
  );
  const workoutStartWallRef = useRef<number>(Date.now());
  const stepStartPerfRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : Date.now()
  );
  const totalBackgroundSecRef = useRef<number>(0);
  const stepBackgroundSecRef = useRef<number>(0);
  const hiddenSincePerfRef = useRef<number | null>(null);
  const earlyTapBlocksRef = useRef<number>(0);
  const stepTelemetryRef = useRef<WorkoutStepTelemetry[]>([]);
  const halfwaySpokenRef = useRef<boolean>(false);
  const voiceOnRef = useRef<boolean>(voiceOn);
  const phaseRef = useRef<PlayerPhase>(phase);
  const activeWorkoutRef = useRef<ActiveWorkout>(activeWorkout);

  useEffect(() => {
    voiceOnRef.current = voiceOn;
  }, [voiceOn]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    activeWorkoutRef.current = activeWorkout;
  }, [activeWorkout]);

  const currentStep = steps[stepIndex] ?? steps[0];
  const currentAex = activeWorkout.exercises[currentStep?.exIdx ?? 0];
  const currentEx = currentAex ? EXERCISE_MAP[currentAex.exerciseId] : undefined;
  const currentSet = currentAex?.sets[currentStep?.setIdx ?? 0];

  const isTimed = currentAex?.mode
    ? currentAex.mode === 'timed'
    : currentEx?.loadType === 'timed';
  const formatClock = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  const isWeighted =
    currentEx?.loadType === 'weighted' || currentEx?.loadType === 'bodyweight_plus';
  const inc = currentEx?.defaultIncrementKg || 1.25;

  const minHumanSec = useMemo(() => {
    if (!currentEx || !currentSet) return 6;
    return getMinHumanDurationSec(currentEx.id, currentSet.reps, Boolean(isTimed));
  }, [currentEx, currentSet, isTimed]);

  // Hard anti-spam block floor (55% of biomechanical human minimum for rep exercises)
  const hardBlockSec = isTimed ? 0 : Math.max(4, Math.round(minHumanSec * 0.55));
  const tempoLocked = phase === 'exercise' && !isTimed && stepElapsedSec < hardBlockSec;

  // Start mastered gym music + natural male Coach intro on mount; stop cleanly on unmount
  useEffect(() => {
    const exIds = activeWorkout.exercises.map((e) => e.exerciseId);
    unlockWorkoutAudio(exIds);
    gymBeat.setVolume(musicVolumePct / 100);
    void gymBeat.start(musicStyle, 'ready');

    const firstAex = activeWorkout.exercises[0];
    const firstEx = firstAex ? EXERCISE_MAP[firstAex.exerciseId] : undefined;
    if (voiceOnRef.current && firstEx) {
      announceReadyIntro(firstEx.id, firstEx.name, true);
    }

    return () => {
      gymBeat.stop();
      stopCoachVoice();
    };
  }, []);

  // Sync gym beat style, volume & phase energy live
  useEffect(() => {
    gymBeat.setVolume(musicVolumePct / 100);
    if (musicStyle === 'off') {
      gymBeat.stop();
      return;
    }
    const energy =
      phase === 'exercise' && !timerPaused
        ? 'active'
        : phase === 'rest' || timerPaused
        ? 'rest'
        : 'ready';
    void gymBeat.start(musicStyle, energy);
    gymBeat.setEnergy(energy);
  }, [musicStyle, musicVolumePct, phase, timerPaused]);

  // Track elapsed workout clock (monotonic)
  useEffect(() => {
    const id = window.setInterval(() => {
      const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setWorkoutElapsedSec(Math.max(0, Math.floor((nowPerf - workoutStartPerfRef.current) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Track active step elapsed seconds (monotonic) for biomechanical anti-cheat
  useEffect(() => {
    if (phase !== 'exercise' || timerPaused) return;
    const id = window.setInterval(() => {
      const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setStepElapsedSec(Math.max(0, Math.floor((nowPerf - stepStartPerfRef.current) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [phase, timerPaused, stepIndex]);

  // Visibility tracking for anti-cheat (detects hiding tab during active exercise)
  useEffect(() => {
    const onVisibilityChange = () => {
      const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (document.hidden) {
        hiddenSincePerfRef.current = nowPerf;
      } else if (hiddenSincePerfRef.current !== null) {
        const hiddenSec = Math.max(0, (nowPerf - hiddenSincePerfRef.current) / 1000);
        hiddenSincePerfRef.current = null;
        if (phaseRef.current === 'exercise') {
          totalBackgroundSecRef.current += hiddenSec;
          stepBackgroundSecRef.current += hiddenSec;
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  const recordStepTelemetry = (idx: number, skipped: boolean) => {
    const st = steps[idx];
    if (!st) return;
    const aex = activeWorkoutRef.current.exercises[st.exIdx];
    const ex = aex ? EXERCISE_MAP[aex.exerciseId] : undefined;
    const setObj = aex?.sets[st.setIdx];
    if (!aex || !ex || !setObj) return;

    const stepTimed = aex.mode ? aex.mode === 'timed' : ex.loadType === 'timed';
    const minExp = getMinHumanDurationSec(ex.id, setObj.reps, Boolean(stepTimed));
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsedSec = Math.max(0, Math.round((nowPerf - stepStartPerfRef.current) / 1000));
    const rushed = !skipped && elapsedSec < minExp;

    // Replace if re-recorded for same stepIndex
    const existingIdx = stepTelemetryRef.current.findIndex((t) => t.stepIndex === idx);
    const entry: WorkoutStepTelemetry = {
      stepIndex: idx,
      exerciseId: ex.id,
      isTimed: Boolean(stepTimed),
      targetRepsOrSec: setObj.reps,
      elapsedSec,
      minExpectedSec: minExp,
      skipped,
      rushed,
      backgroundSec: Math.round(stepBackgroundSecRef.current),
    };
    if (existingIdx >= 0) {
      stepTelemetryRef.current[existingIdx] = entry;
    } else {
      stepTelemetryRef.current.push(entry);
    }
  };

  const finishWithTelemetry = (finalWorkout: ActiveWorkout) => {
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const monotonicSec = Math.max(1, (nowPerf - workoutStartPerfRef.current) / 1000);
    const wallSec = Math.max(1, (Date.now() - workoutStartWallRef.current) / 1000);
    const clockDriftSec = Math.abs(wallSec - monotonicSec);

    const enriched: ActiveWorkout = {
      ...finalWorkout,
      telemetry: {
        monotonicSec: Math.round(monotonicSec),
        clockDriftSec: Math.round(clockDriftSec),
        totalBackgroundSec: Math.round(totalBackgroundSecRef.current),
        earlyTapBlocks: earlyTapBlocksRef.current,
        steps: [...stepTelemetryRef.current],
      },
    };
    announceWorkoutComplete(voiceOnRef.current);
    onFinishWorkout(enriched);
  };

  const enterExercisePhase = (idx: number, announceGo = true) => {
    const st = steps[idx];
    const aex = st ? activeWorkoutRef.current.exercises[st.exIdx] : undefined;
    const ex = aex ? EXERCISE_MAP[aex.exerciseId] : undefined;
    const setObj = aex?.sets[st.setIdx];

    setPhase('exercise');
    setTimerPaused(false);
    setShowAdjuster(false);
    setTempoAlert(null);
    setStepElapsedSec(0);
    stepStartPerfRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    stepBackgroundSecRef.current = 0;
    halfwaySpokenRef.current = false;

    const stepTimed = aex?.mode ? aex.mode === 'timed' : ex?.loadType === 'timed';
    const targetVal = Math.max(stepTimed ? 10 : 1, setObj?.reps ?? (stepTimed ? 30 : 12));
    if (stepTimed) {
      setTimerSec(targetVal);
      setTimerTotalSec(targetVal);
    }

    if (announceGo && ex && st) {
      announceExerciseGo({
        exerciseId: ex.id,
        exerciseName: ex.name,
        targetRepsOrSec: targetVal,
        isTimed: Boolean(stepTimed),
        setIdx: st.setIdx,
        totalSets: st.totalSetsInEx,
        isAscensionTrial: Boolean(activeWorkoutRef.current.ascensionTrialTarget && idx === 0),
        voiceOn: voiceOnRef.current,
      });
    }
  };

  // Ready-to-go countdown (5s with 3, 2, 1, Gooo!)
  useEffect(() => {
    if (phase !== 'ready') return;
    const id = window.setInterval(() => {
      setReadySec((prev) => {
        const next = prev - 1;
        if (next === 3 || next === 2 || next === 1) {
          announceCountdownTick(next, voiceOnRef.current);
        }
        if (next <= 0) {
          enterExercisePhase(stepIndex, true);
          return READY_START_SEC;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, stepIndex]);

  // Timed exercise countdown (with halfway + 3, 2, 1 cues!)
  useEffect(() => {
    if (phase !== 'exercise' || !isTimed || timerPaused) return;
    const id = window.setInterval(() => {
      setTimerSec((prev) => {
        const next = prev - 1;
        if (
          !halfwaySpokenRef.current &&
          timerTotalSec >= 20 &&
          next === Math.floor(timerTotalSec / 2)
        ) {
          halfwaySpokenRef.current = true;
          announceHalfway(voiceOnRef.current);
        }
        if (next === 3 || next === 2 || next === 1) {
          announceCountdownTick(next, voiceOnRef.current);
        }
        if (next <= 0) {
          handleCompleteCurrentStep(true);
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, isTimed, timerPaused, stepIndex, timerTotalSec]);

  // Rest countdown (with 3, 2, 1 -> Gooo! detonation into next exercise)
  useEffect(() => {
    if (phase !== 'rest') return;
    const id = window.setInterval(() => {
      setRestSec((prev) => {
        const next = prev - 1;
        if (next === 3 || next === 2 || next === 1) {
          announceCountdownTick(next, voiceOnRef.current);
        }
        if (next <= 0) {
          enterExercisePhase(stepIndex, true);
          return 25;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, stepIndex]);

  const patchCurrentSet = (
    patch: Partial<{ weightKg: number; reps: number; completed: boolean }>
  ): ActiveWorkout => {
    if (!currentAex || !currentSet) return activeWorkout;
    const hist = currentEx
      ? getExerciseHistory(currentEx.id, previousWorkouts, profile.bodyweightKg)
      : null;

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
              if (voiceOnRef.current) playPRCue();
              setPrToast(`Nouveau PR : ${currentEx.name}`);
              setTimeout(() => setPrToast(null), 2600);
            } else if (voiceOnRef.current) {
              playSetCompleteCue();
            }
          }
          return next;
        }),
      };
    });
    const nextWorkout = { ...activeWorkout, exercises: updated };
    activeWorkoutRef.current = nextWorkout;
    onUpdateWorkout(nextWorkout);
    return nextWorkout;
  };

  const handleCompleteCurrentStep = (fromTimerEnd = false) => {
    // Anti-cheat biomechanical tempo check on rep-based sets
    if (!fromTimerEnd && !isTimed) {
      const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const realElapsed = Math.floor((nowPerf - stepStartPerfRef.current) / 1000);
      if (realElapsed < hardBlockSec) {
        earlyTapBlocksRef.current += 1;
        vibrate([45, 35, 45]);
        const remaining = Math.max(1, hardBlockSec - realElapsed);
        setTempoAlert(
          `Contrôle Anti-Triche : exécution trop rapide (encore ${remaining}s min pour valider)`
        );
        return;
      }
    }

    setTempoAlert(null);
    vibrate(25);
    recordStepTelemetry(stepIndex, false);
    const updatedWorkout = patchCurrentSet({ completed: true });

    if (stepIndex >= steps.length - 1) {
      finishWithTelemetry(updatedWorkout);
      return;
    }

    const nextIdx = stepIndex + 1;
    setStepIndex(nextIdx);
    const defaultRest = Math.min(90, Math.max(15, currentAex?.restSec ?? 30));
    setRestSec(defaultRest);
    setPhase('rest');

    // Speak "Pause ! Suivant : [next exercise], [reps/sec]"
    const upcomingStep = steps[nextIdx];
    const upcomingAex = upcomingStep
      ? updatedWorkout.exercises[upcomingStep.exIdx]
      : undefined;
    const upcomingEx = upcomingAex ? EXERCISE_MAP[upcomingAex.exerciseId] : undefined;
    const upcomingSet = upcomingAex?.sets[upcomingStep.setIdx];
    if (upcomingEx && upcomingAex && upcomingSet) {
      const upcomingTimed = upcomingAex.mode
        ? upcomingAex.mode === 'timed'
        : upcomingEx.loadType === 'timed';
      announceRestAndNext({
        nextExerciseId: upcomingEx.id,
        nextName: upcomingEx.name,
        nextRepsOrSec: upcomingSet.reps,
        nextIsTimed: Boolean(upcomingTimed),
        voiceOn: voiceOnRef.current,
      });
    }
  };

  const handlePrevStep = () => {
    if (stepIndex <= 0) return;
    vibrate(12);
    const prevIdx = stepIndex - 1;
    setStepIndex(prevIdx);
    enterExercisePhase(prevIdx, false);
  };

  const handleSkipStep = () => {
    vibrate(12);
    // Mark current step explicitly as SKIPPED in anti-cheat telemetry!
    recordStepTelemetry(stepIndex, true);
    if (stepIndex >= steps.length - 1) {
      finishWithTelemetry(activeWorkoutRef.current);
      return;
    }
    const nextIdx = stepIndex + 1;
    setStepIndex(nextIdx);
    enterExercisePhase(nextIdx, true);
  };

  const toggleAudioMixer = () => {
    unlockWorkoutAudio();
    setShowAudioMixer((v) => !v);
  };

  const toggleVoice = () => {
    unlockWorkoutAudio();
    setVoiceOn((prev) => {
      if (prev) stopCoachVoice();
      return !prev;
    });
  };

  if (!currentEx || !currentSet) return null;

  const progressPct = Math.round(
    ((stepIndex + (phase === 'rest' ? 0 : 0.4)) / Math.max(1, steps.length)) * 100
  );
  const pinnedNote = pinnedNotes[currentEx.id] ?? '';

  // Circular ring helper for READY TO GO
  const ringR = 54;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC - (readySec / READY_START_SEC) * ringC;

  // During rest phase, stepIndex has already advanced to the UPCOMING exercise!
  const upcomingRestEx = currentEx;
  const upcomingRestAex = currentAex;
  const upcomingRestSet = currentSet;
  const upcomingRestTimed = upcomingRestAex?.mode
    ? upcomingRestAex.mode === 'timed'
    : upcomingRestEx.loadType === 'timed';

  const plannedMin = activeWorkout.estimatedMin ?? 15;
  const tempoUnlockPct =
    hardBlockSec > 0 ? Math.min(100, Math.round((stepElapsedSec / hardBlockSec) * 100)) : 100;

  return (
    <div className="fixed inset-0 z-50 bg-[#09090B] flex flex-col overflow-hidden select-none">
      {/* PR Floating Toast */}
      {prToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider shadow-2xl flex items-center gap-1.5 animate-pop-in">
          <Trophy className="w-4 h-4" /> {prToast}
        </div>
      )}

      {/* TOP HALF — CLEAN STUDIO ANIMATION CANVAS */}
      <div
        className="relative flex-1 min-h-[43%] bg-[#121217] flex flex-col justify-between p-4"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {/* Top Overlay Controls */}
        <div className="max-w-xl w-full mx-auto flex items-center justify-between gap-2">
          <button
            onClick={() => {
              gymBeat.stop();
              stopCoachVoice();
              onMinimize();
            }}
            className="w-10 h-10 rounded-full bg-zinc-900/90 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white shrink-0"
            aria-label="Réduire la séance"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {/* Center Step + Live Chrono + Anti-Cheat Integrity Indicator */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900/90 border border-zinc-800">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-300">
              {stepIndex + 1}/{steps.length}
            </span>
            <span className="w-px h-3 bg-zinc-700" />
            <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
              <Clock className="w-3 h-3" /> {formatClock(workoutElapsedSec)}
            </span>
            <span className="text-[10px] font-semibold text-zinc-500 hidden sm:inline">
              / {plannedMin}m
            </span>
            <ShieldCheck
              className={`w-3.5 h-3.5 ${
                earlyTapBlocksRef.current > 0 ? 'text-amber-400' : 'text-emerald-400'
              }`}
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Gym Music & Volume Mixer Button */}
            <button
              onClick={toggleAudioMixer}
              className={`h-10 px-2.5 rounded-full border flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider transition ${
                musicStyle !== 'off'
                  ? 'bg-amber-500/15 border-amber-500/45 text-amber-300'
                  : 'bg-zinc-900/90 border-zinc-800 text-zinc-500'
              }`}
              title="Son & Volume Musique Salle"
              aria-label="Mixeur musique de salle"
            >
              <Music className="w-3.5 h-3.5" />
              <span>{MUSIC_LABELS[musicStyle]}</span>
              <Sliders className="w-3 h-3 opacity-75" />
            </button>

            {/* Voice Coach Toggle */}
            <button
              onClick={toggleVoice}
              className={`w-10 h-10 rounded-full border flex items-center justify-center transition ${
                voiceOn
                  ? 'bg-zinc-900/90 border-amber-500/40 text-amber-400'
                  : 'bg-zinc-900/90 border-zinc-800 text-zinc-500'
              }`}
              title="Voix Coach Homme & Détonateur"
              aria-label="Voix Coach"
            >
              {voiceOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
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

        {/* Ascension Boss Trial Live Banner */}
        {activeWorkout.ascensionTrialTarget && (
          <div className="max-w-xl w-full mx-auto mt-2 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/45 text-[10.5px] font-extrabold uppercase tracking-wider">
            <span className="text-rose-300 flex items-center gap-1.5 truncate">
              <Swords className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              Épreuve Boss → Rang {activeWorkout.ascensionTrialTarget}
            </span>
            {activeWorkout.ascensionTimeLimitMin && (
              <span
                className={`shrink-0 ${
                  workoutElapsedSec > activeWorkout.ascensionTimeLimitMin * 60
                    ? 'text-rose-400'
                    : 'text-amber-300'
                }`}
              >
                Max {activeWorkout.ascensionTimeLimitMin}:00 • 0 skip
              </span>
            )}
          </div>
        )}

        {/* Inline Gym Sound & Volume Mixer Popover */}
        {showAudioMixer && (
          <div className="max-w-xl w-full mx-auto mt-2 p-3.5 rounded-2xl bg-[#0D0D12]/95 border border-amber-500/35 shadow-2xl space-y-3 animate-pop-in z-20">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5" /> Ambiance Salle & Volume
              </span>
              <button
                onClick={() => setShowAudioMixer(false)}
                className="w-6 h-6 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'afro_drill', label: 'Afro-Drill', sub: '132 BPM' },
                  { id: 'dark_phonk', label: 'Dark Phonk', sub: '128 BPM' },
                  { id: 'off', label: 'Silence', sub: 'Voix seule' },
                ] as { id: GymMusicStyle; label: string; sub: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => {
                    unlockWorkoutAudio();
                    setMusicStyle(opt.id);
                  }}
                  className={`py-2 px-2 rounded-xl border text-center transition ${
                    musicStyle === opt.id
                      ? 'bg-amber-500/20 border-amber-400 text-white'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <div className="text-xs font-extrabold">{opt.label}</div>
                  <div className="text-[9.5px] opacity-70">{opt.sub}</div>
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-zinc-300">Volume musique</span>
                <span className="text-amber-400">{musicVolumePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={musicVolumePct}
                onChange={(e) => setMusicVolumePct(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Center Animated Exercise Figure */}
        <div className="flex-1 flex items-center justify-center px-4">
          <ExerciseFigureSvg
            exerciseId={currentEx.id}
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
      <div className="flex-1 bg-[#09090B] px-6 py-5 pb-safe flex flex-col justify-between max-w-xl w-full mx-auto">
        {phase === 'ready' && (
          <>
            <div className="text-center space-y-2 pt-1">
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
              <p className="text-xs font-bold text-zinc-400">
                {isTimed ? `${currentSet.reps} secondes` : `${currentSet.reps} répétitions`} •{' '}
                {voiceOn ? 'Voix Coach active' : 'Voix coupée'}
              </p>
            </div>

            {/* Circular Countdown Ring + Skip Chevron */}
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
                    stroke={readySec <= 3 ? '#F43F5E' : '#F59E0B'}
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
                  unlockWorkoutAudio();
                  vibrate(15);
                  enterExercisePhase(stepIndex, true);
                }}
                className="w-11 h-11 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-200 hover:text-amber-400"
                aria-label="Commencer maintenant"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>

            <div className="text-center">
              <button
                onClick={() => {
                  gymBeat.stop();
                  stopCoachVoice();
                  onDiscardWorkout();
                }}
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

            {/* Huge Centered Target Counter (×16 or 00:30) */}
            <div className="text-center space-y-3 my-auto">
              <div className="font-display text-6xl sm:text-7xl font-extrabold tracking-tight text-white leading-none">
                {isTimed ? formatClock(timerSec) : `×${currentSet.reps}`}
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

              {tempoAlert && (
                <div className="mx-auto max-w-sm px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-[11px] font-bold text-rose-200 flex items-center justify-center gap-1.5 animate-pop-in">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>{tempoAlert}</span>
                </div>
              )}

              {/* Inline Compact Weight/Reps Adjuster */}
              {showAdjuster && (
                <div className="flex items-center justify-center gap-4 pt-1 animate-pop-in">
                  {isWeighted && (
                    <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl p-1">
                      <button
                        onClick={() =>
                          patchCurrentSet({
                            weightKg: Math.max(
                              0,
                              Math.round((currentSet.weightKg - inc) * 100) / 100
                            ),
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
                  {timerPaused ? (
                    <Play className="w-7 h-7 fill-current" />
                  ) : (
                    <Pause className="w-7 h-7 fill-current" />
                  )}
                </button>
              ) : (
                <button
                  onClick={() => handleCompleteCurrentStep(false)}
                  className={`relative overflow-hidden flex-1 h-16 rounded-2xl font-extrabold flex items-center justify-center active:scale-[0.98] transition ${
                    tempoLocked
                      ? 'bg-zinc-900 border border-amber-500/35 text-amber-300'
                      : 'bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 text-zinc-950 shadow-xl shadow-amber-500/20'
                  }`}
                  aria-label="Valider"
                >
                  {tempoLocked && (
                    <div
                      className="absolute inset-y-0 left-0 bg-amber-500/15 transition-all duration-500"
                      style={{ width: `${tempoUnlockPct}%` }}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2">
                    {tempoLocked ? (
                      <>
                        <ShieldCheck className="w-4 h-4 text-amber-400" />
                        <span className="text-xs uppercase tracking-wider">
                          Tempo • {Math.max(1, hardBlockSec - stepElapsedSec)}s
                        </span>
                      </>
                    ) : (
                      <Check className="w-8 h-8 stroke-[3.5]" />
                    )}
                  </span>
                </button>
              )}

              <button
                onClick={handleSkipStep}
                className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 active:scale-95 transition"
                aria-label="Passer cet exercice"
                title="Passer (compte comme sauté dans le score Intégrité)"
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

            {/* Next Exercise Preview (stepIndex already points to upcoming exercise during rest!) */}
            <div className="p-3.5 rounded-2xl bg-[#111115] border border-zinc-800 flex items-center justify-between gap-3 my-auto">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  À suivre ({stepIndex + 1}/{steps.length})
                </p>
                <p className="text-sm font-bold text-white truncate">{upcomingRestEx.name}</p>
              </div>
              <span className="text-xs font-extrabold text-amber-400 shrink-0">
                {upcomingRestTimed ? `${upcomingRestSet.reps}s` : `×${upcomingRestSet.reps}`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setRestSec((r) => r + 20)}
                className="h-14 rounded-2xl bg-zinc-900 border border-zinc-800 text-white font-extrabold text-sm uppercase tracking-wider"
              >
                +20s
              </button>
              <button
                onClick={() => {
                  unlockWorkoutAudio();
                  vibrate(15);
                  enterExercisePhase(stepIndex, true);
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
