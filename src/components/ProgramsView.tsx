import React, { useMemo, useState } from 'react';
import {
  Play,
  Plus,
  Search,
  Check,
  ChevronRight,
  Trash2,
  X,
  TrendingUp,
} from 'lucide-react';
import {
  AppState,
  EquipmentCategory,
  Exercise,
  ProgramMesocycle,
  WorkoutTemplate,
} from '../types';
import { EXERCISES, EXERCISE_MAP, MUSCLE_LABELS } from '../data/exercises';
import { MESOCYCLE_WEEKS, PROGRAMS } from '../data/programs';
import { getExerciseHistory, uid } from '../engine/trainingEngine';

interface ProgramsViewProps {
  state: AppState;
  onSelectProgram: (programId: string) => void;
  onSetMesocycleWeek: (week: number) => void;
  onStartTemplate: (template: WorkoutTemplate, programId?: string) => void;
  onSaveCustomTemplate: (template: WorkoutTemplate) => void;
  onDeleteCustomTemplate: (id: string) => void;
}

export const ProgramsView: React.FC<ProgramsViewProps> = ({
  state,
  onSelectProgram,
  onSetMesocycleWeek,
  onStartTemplate,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
}) => {
  const [view, setView] = useState<'programs' | 'library'>('programs');
  const [selectedProgram, setSelectedProgram] = useState<ProgramMesocycle | null>(null);
  const [envFilter, setEnvFilter] = useState<'all' | EquipmentCategory>('all');
  const [search, setSearch] = useState('');
  const [selectedEx, setSelectedEx] = useState<Exercise | null>(null);

  // Custom Routine Builder Sheet
  const [builderOpen, setBuilderOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customExIds, setCustomExIds] = useState<string[]>(['bench_press', 'pullups', 'goblet_squat']);

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (envFilter !== 'all' && !ex.equipment.includes(envFilter)) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        MUSCLE_LABELS[ex.primaryMuscle].toLowerCase().includes(q)
      );
    });
  }, [envFilter, search]);

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || customExIds.length === 0) return;
    const tpl: WorkoutTemplate = {
      id: uid('custom_tpl'),
      name: customName.trim(),
      subtitle: `${customExIds.length} exercices`,
      focus: 'Perso',
      estimatedMin: customExIds.length * 8,
      environment: 'gym',
      isCustom: true,
      exercises: customExIds.map((id) => {
        const ex = EXERCISE_MAP[id];
        return {
          exerciseId: id,
          sets: 3,
          repsMin: 8,
          repsMax: 12,
          restSec: ex?.defaultRestSec ?? 90,
        };
      }),
    };
    onSaveCustomTemplate(tpl);
    setCustomName('');
    setBuilderOpen(false);
  };

  const toggleCustomEx = (id: string) => {
    setCustomExIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Clean Header + 2-segment toggle */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold uppercase text-white">
          Séances
        </h1>
        <div className="inline-flex p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
          <button
            onClick={() => setView('programs')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
              view === 'programs' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Programmes
          </button>
          <button
            onClick={() => setView('library')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
              view === 'library' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Exercices ({EXERCISES.length})
          </button>
        </div>
      </div>

      {view === 'programs' ? (
        <div className="space-y-5">
          {/* Compact 4-Week Mesocycle Pill Strip */}
          <div className="grid grid-cols-4 gap-1.5">
            {MESOCYCLE_WEEKS.map((w) => {
              const active = state.profile.currentMesocycleWeek === w.week;
              return (
                <button
                  key={w.week}
                  onClick={() => onSetMesocycleWeek(w.week)}
                  className={`py-2.5 px-2 rounded-2xl border text-center transition ${
                    active
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-[#111115] border-zinc-800/80 text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <div className={`text-[10px] font-extrabold uppercase ${active ? 'text-amber-400' : ''}`}>
                    S{w.week}
                  </div>
                  <div className="text-[11px] font-bold truncate mt-0.5">{w.title}</div>
                </button>
              );
            })}
          </div>

          {/* Editorial Program Cards (Tap to inspect sessions!) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {PROGRAMS.map((prog) => {
              const isActive = state.profile.activeProgramId === prog.id;
              return (
                <button
                  key={prog.id}
                  onClick={() => setSelectedProgram(prog)}
                  className={`group relative rounded-3xl overflow-hidden text-left min-h-[176px] border flex flex-col justify-end transition active:scale-[0.99] ${
                    isActive ? 'border-amber-500/70' : 'border-zinc-800/90 hover:border-zinc-700'
                  }`}
                >
                  <img
                    src={prog.coverImage}
                    alt={prog.name}
                    className="absolute inset-0 w-full h-full object-cover object-top opacity-45 group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/70 to-transparent" />

                  <div className="relative z-10 p-4 flex items-end justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500 text-zinc-950">
                            Actif
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-black/60 text-zinc-200 border border-white/10">
                          {prog.daysPerWeek}j / sem
                        </span>
                      </div>
                      <h2 className="font-display text-2xl font-extrabold uppercase text-white leading-none">
                        {prog.name}
                      </h2>
                      <p className="text-xs text-zinc-300 mt-1">{prog.tagline}</p>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-white/10 backdrop-blur flex items-center justify-center text-white shrink-0">
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Routines Compact Section */}
          <section className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                Mes routines perso
              </h2>
              <button
                onClick={() => setBuilderOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-amber-400 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Créer
              </button>
            </div>

            {state.customTemplates.length === 0 ? (
              <button
                onClick={() => setBuilderOpen(true)}
                className="w-full py-4 rounded-2xl border border-dashed border-zinc-800 hover:border-zinc-700 text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition"
              >
                + Assembler ta propre séance (illimité)
              </button>
            ) : (
              <div className="space-y-2">
                {state.customTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-3.5 rounded-2xl bg-[#111115] border border-zinc-800/80 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{tpl.name}</p>
                      <p className="text-[11px] text-zinc-400">
                        {tpl.exercises.length} exos • {tpl.estimatedMin} min
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => onDeleteCustomTemplate(tpl.id)}
                        className="w-9 h-9 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-500 hover:text-rose-400 flex items-center justify-center"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onStartTemplate(tpl)}
                        className="w-9 h-9 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center"
                        aria-label="Lancer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* CLEAN EXERCISE LIBRARY */
        <div className="space-y-3.5">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un exercice ou muscle..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#111115] border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {[
              { id: 'all' as const, label: 'Tous' },
              { id: 'gym' as const, label: 'Salle' },
              { id: 'street' as const, label: 'Street' },
              { id: 'dumbbells' as const, label: 'Haltères' },
              { id: 'home' as const, label: 'Maison' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setEnvFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border transition ${
                  envFilter === f.id
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-[#111115] text-zinc-400 border-zinc-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filteredExercises.map((ex) => {
              const hist = getExerciseHistory(ex.id, state.workouts, state.profile.bodyweightKg);
              return (
                <button
                  key={ex.id}
                  onClick={() => setSelectedEx(ex)}
                  className="w-full text-left px-4 py-3 rounded-2xl bg-[#111115] hover:bg-zinc-900 border border-zinc-800/80 flex items-center justify-between gap-3 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{ex.name}</p>
                    <p className="text-[11px] text-zinc-400">
                      {MUSCLE_LABELS[ex.primaryMuscle]} • {ex.equipment.join(', ')}
                    </p>
                  </div>
                  {hist.best1RM > 0 ? (
                    <span className="text-xs font-extrabold text-amber-400 shrink-0">
                      {hist.best1RM} kg
                    </span>
                  ) : (
                    <ChevronRight className="w-4 h-4 text-zinc-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* PROGRAM DETAIL SHEET */}
      {selectedProgram && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 max-h-[86vh] flex flex-col animate-pop-in">
            <div className="p-5 border-b border-zinc-800 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  {selectedProgram.daysPerWeek}j / sem • {selectedProgram.level}
                </p>
                <h3 className="font-display text-2xl font-extrabold uppercase text-white">
                  {selectedProgram.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedProgram(null)}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
              {state.profile.activeProgramId !== selectedProgram.id && (
                <button
                  onClick={() => onSelectProgram(selectedProgram.id)}
                  className="w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-amber-500/40 text-amber-300 text-xs font-extrabold uppercase tracking-wider"
                >
                  Définir comme programme actif
                </button>
              )}

              {selectedProgram.templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{tpl.name}</p>
                    <p className="text-[11px] text-zinc-400">
                      {tpl.exercises.length} exos • {tpl.estimatedMin} min
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const progId = selectedProgram.id;
                      setSelectedProgram(null);
                      onStartTemplate(tpl, progId);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 text-zinc-950 text-xs font-extrabold uppercase flex items-center gap-1.5 shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Go
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM ROUTINE BUILDER SHEET */}
      {builderOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleCreateCustom}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 max-h-[86vh] flex flex-col animate-pop-in"
          >
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="font-display text-xl font-extrabold uppercase text-white">
                Créer une routine
              </h3>
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-400"
              />
              <div className="space-y-1.5">
                {EXERCISES.map((ex) => {
                  const picked = customExIds.includes(ex.id);
                  return (
                    <button
                      type="button"
                      key={ex.id}
                      onClick={() => toggleCustomEx(ex.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs flex items-center justify-between ${
                        picked
                          ? 'bg-amber-500/15 border-amber-500/50 text-white'
                          : 'bg-zinc-950 border-zinc-800/80 text-zinc-300'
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
              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider"
              >
                Enregistrer ({customExIds.length} exos)
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EXERCISE DETAIL SHEET */}
      {selectedEx && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 p-5 max-h-[85vh] overflow-y-auto space-y-4 animate-pop-in">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                  {MUSCLE_LABELS[selectedEx.primaryMuscle]}
                </p>
                <h3 className="font-display text-2xl font-extrabold uppercase text-white">
                  {selectedEx.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedEx(null)}
                className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const hist = getExerciseHistory(selectedEx.id, state.workouts, state.profile.bodyweightKg);
              if (hist.progressionPoints.length === 0) return null;
              return (
                <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-zinc-400 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> Record 1RM
                    </span>
                    <span className="text-amber-400">{hist.best1RM} kg</span>
                  </div>
                  <div className="flex items-end gap-2 h-14">
                    {hist.progressionPoints.slice(-6).map((pt, i) => {
                      const maxV = Math.max(...hist.progressionPoints.map((p) => p.est1RM), 1);
                      const h = Math.max(18, Math.round((pt.est1RM / maxV) * 100));
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1">
                          <div className="w-full bg-zinc-900 rounded-t flex items-end h-10">
                            <div className="w-full rounded-t bg-amber-500" style={{ height: `${h}%` }} />
                          </div>
                          <span className="text-[9px] text-zinc-500">{pt.date.slice(5)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <ol className="list-decimal list-inside space-y-1.5 text-xs text-zinc-300">
              {selectedEx.instructions.map((ins, i) => (
                <li key={i}>{ins}</li>
              ))}
            </ol>

            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200">
              <strong>À éviter :</strong> {selectedEx.coachMistake}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
