import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Flame,
  ArrowLeftRight,
  Menu,
  SlidersHorizontal,
  ShieldAlert,
  X,
  Search,
  ChevronRight,
} from 'lucide-react';
import { Exercise, WorkoutTemplate } from '../types';
import { EXERCISE_MAP, EXERCISES, MUSCLE_LABELS } from '../data/exercises';
import { ExerciseFigureSvg } from './ExerciseFigureSvg';
import { vibrate } from '../utils/audio';

interface WorkoutPreviewScreenProps {
  template: WorkoutTemplate;
  coverImage: string;
  onBack: () => void;
  onStart: (customizedTemplate: WorkoutTemplate) => void;
  onOpenAntiExcuse: () => void;
}

export const WorkoutPreviewScreen: React.FC<WorkoutPreviewScreenProps> = ({
  template,
  coverImage,
  onBack,
  onStart,
  onOpenAntiExcuse,
}) => {
  const [exercises, setExercises] = useState(template.exercises);
  const [swapIdx, setSwapIdx] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [infoEx, setInfoEx] = useState<Exercise | null>(null);

  const swapSourceEx = swapIdx !== null ? EXERCISE_MAP[exercises[swapIdx]?.exerciseId] : null;

  const swapCandidates = useMemo(() => {
    if (!swapSourceEx) return [];
    const q = search.trim().toLowerCase();
    return EXERCISES.filter((e) => e.id !== swapSourceEx.id)
      .filter((e) => !q || e.name.toLowerCase().includes(q) || MUSCLE_LABELS[e.primaryMuscle].toLowerCase().includes(q))
      .sort((a, b) => (a.primaryMuscle === swapSourceEx.primaryMuscle ? 0 : 1) - (b.primaryMuscle === swapSourceEx.primaryMuscle ? 0 : 1));
  }, [swapSourceEx, search]);

  const handleSwap = (newEx: Exercise) => {
    if (swapIdx === null) return;
    vibrate(15);
    setExercises((prev) =>
      prev.map((item, idx) =>
        idx === swapIdx ? { ...item, exerciseId: newEx.id, restSec: newEx.defaultRestSec } : item
      )
    );
    setSwapIdx(null);
    setSearch('');
  };

  const handleStart = () => {
    vibrate(25);
    onStart({ ...template, exercises });
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#09090B] flex flex-col overflow-hidden animate-pop-in">
      <div className="flex-1 overflow-y-auto pb-28">
        {/* Top Full-Bleed Athletic Banner (Matches screenshots #3, #4, #8) */}
        <div className="relative h-52 sm:h-60 bg-zinc-950">
          <img
            src={coverImage}
            alt={template.name}
            className={`w-full h-full object-cover opacity-75 ${coverImage.includes('coach-') ? 'object-top' : 'object-center'}`}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-[#09090B]" />

          <div className="absolute top-4 inset-x-4 max-w-2xl mx-auto flex items-center justify-between">
            <button
              onClick={onBack}
              className="w-10 h-10 rounded-full bg-black/60 backdrop-blur border border-white/10 flex items-center justify-center text-white"
              aria-label="Retour"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <button
              onClick={onOpenAntiExcuse}
              className="px-3 py-2 rounded-full bg-black/65 backdrop-blur border border-rose-500/45 text-rose-300 text-[11px] font-bold flex items-center gap-1.5"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              Anti-Excuse
            </button>
          </div>
        </div>

        {/* Overlapping Rounded-Top Dark Sheet */}
        <div className="relative -mt-6 rounded-t-3xl bg-[#09090B] px-5 pt-6 max-w-2xl mx-auto space-y-5">
          {/* Title + Meta Row */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-3xl font-extrabold uppercase text-white leading-none">
                {template.name}
              </h1>
              <div className="flex items-center gap-4 mt-2.5 text-xs font-semibold text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-400" /> {template.estimatedMin} min
                </span>
                <span className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-rose-400" /> {exercises.length} exercices
                </span>
              </div>
            </div>
            <button
              onClick={onOpenAntiExcuse}
              className="w-10 h-10 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300"
              title="Adapter la séance"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Start Pill Button */}
          <button
            onClick={handleStart}
            className="w-full py-4 rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 hover:brightness-110 active:scale-[0.98] transition text-zinc-950 font-extrabold text-base uppercase tracking-wider shadow-xl shadow-amber-500/20"
          >
            Démarrer
          </button>

          {/* Exercises List Header */}
          <div className="flex items-center justify-between pt-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
              Exercices
            </h2>
            <span className="text-xs font-semibold text-amber-400">
              Tap ⇄ pour remplacer
            </span>
          </div>

          {/* Clean Exercise Rows with Vector Figure + Swap Icon (Exact match to screenshots #3, #4, #7, #8) */}
          <div className="divide-y divide-zinc-900">
            {exercises.map((spec, idx) => {
              const ex = EXERCISE_MAP[spec.exerciseId];
              if (!ex) return null;
              const isTimed = spec.mode ? spec.mode === 'timed' : ex.loadType === 'timed';
              const mm = String(Math.floor(spec.repsMin / 60)).padStart(2, '0');
              const ss = String(spec.repsMin % 60).padStart(2, '0');
              const targetDisplay = isTimed
                ? spec.sets > 1
                  ? `${spec.sets} × ${mm}:${ss}`
                  : `${mm}:${ss}`
                : spec.sets > 1
                ? `${spec.sets} × ${spec.repsMin}`
                : `×${spec.repsMin}`;

              return (
                <div
                  key={`${spec.exerciseId}-${idx}`}
                  className="py-3.5 flex items-center gap-3.5"
                >
                  <Menu className="w-4 h-4 text-zinc-700 shrink-0" />

                  <button
                    onClick={() => setInfoEx(ex)}
                    className="w-20 h-14 rounded-xl bg-[#131318] border border-zinc-800/80 p-1 flex items-center justify-center shrink-0 overflow-hidden"
                  >
                    <ExerciseFigureSvg exerciseId={ex.id} size="sm" animated />
                  </button>

                  <button
                    onClick={() => setInfoEx(ex)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <p className="text-sm font-bold text-white truncate">{ex.name}</p>
                    <p className="text-xs font-semibold text-zinc-400 mt-0.5">{targetDisplay}</p>
                  </button>

                  <button
                    onClick={() => {
                      setSwapIdx(idx);
                      setSearch('');
                    }}
                    className="w-9 h-9 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-amber-400 shrink-0"
                    title="Remplacer cet exercice"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sticky Bottom Start CTA */}
      <div className="fixed bottom-0 inset-x-0 z-40 px-5 pt-3 pb-safe bg-gradient-to-t from-[#09090B] via-[#09090B]/95 to-transparent">
        <div className="max-w-2xl mx-auto">
          <button
            onClick={handleStart}
            className="w-full py-4 rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 text-zinc-950 font-extrabold text-sm uppercase tracking-wider shadow-xl shadow-amber-500/20"
          >
            Démarrer
          </button>
        </div>
      </div>

      {/* Swap Sheet */}
      {swapIdx !== null && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 max-h-[82vh] flex flex-col animate-pop-in">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold uppercase text-white">
                Remplacer l’exercice
              </h3>
              <button
                onClick={() => setSwapIdx(null)}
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
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {swapCandidates.map((cand) => (
                <button
                  key={cand.id}
                  onClick={() => handleSwap(cand)}
                  className="w-full text-left px-3 py-2.5 rounded-2xl bg-zinc-950 hover:bg-zinc-900 border border-zinc-800/80 flex items-center gap-3"
                >
                  <div className="w-14 h-11 rounded-lg bg-[#141419] p-0.5 shrink-0">
                    <ExerciseFigureSvg exerciseId={cand.id} size="sm" animated />
                  </div>
                  <div className="flex-1 min-w-0">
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

      {/* Exercise Technique Info Sheet */}
      {infoEx && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 p-5 space-y-4 animate-pop-in">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  {MUSCLE_LABELS[infoEx.primaryMuscle]}
                </p>
                <h3 className="font-display text-2xl font-extrabold uppercase text-white">
                  {infoEx.name}
                </h3>
              </div>
              <button
                onClick={() => setInfoEx(null)}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800">
              <ExerciseFigureSvg exerciseId={infoEx.id} animated />
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-xs text-zinc-300">
              {infoEx.instructions.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
              <strong>À éviter :</strong> {infoEx.coachMistake}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

