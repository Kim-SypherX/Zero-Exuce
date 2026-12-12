import React, { useMemo, useState } from 'react';
import {
  Clock,
  Flame,
  Check,
  Moon,
  Share2,
} from 'lucide-react';
import {
  AppState,
  AscensionTrialSpec,
  BodyMeasurement,
  CompletedWorkout,
  ProgressPhoto,
  WorkoutTemplate,
} from '../types';
import { computeSmartStreak, todayISO } from '../engine/trainingEngine';
import { BodyRanksView } from './BodyRanksView';
import { vibrate } from '../utils/audio';

interface ReportViewProps {
  state: AppState;
  initialSection?: 'history' | 'body';
  initialBodyView?: 'anatomy' | 'ranks';
  onLogRestDay: () => void;
  onOpenShareCard: (workout: CompletedWorkout) => void;
  onStartMuscleFocus: (tpl: WorkoutTemplate) => void;
  onStartAscensionTrial?: (trial: AscensionTrialSpec) => void;
  onAddMeasurement: (m: BodyMeasurement) => void;
  onAddProgressPhoto: (p: ProgressPhoto) => void;
  onSimulateStreakDay?: () => void;
}

function getWeekStart(dateStr: string): Date {
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export const ReportView: React.FC<ReportViewProps> = ({
  state,
  initialSection = 'history',
  initialBodyView = 'anatomy',
  onLogRestDay,
  onOpenShareCard,
  onStartMuscleFocus,
  onStartAscensionTrial,
  onAddMeasurement,
  onAddProgressPhoto,
  onSimulateStreakDay,
}) => {
  const [section, setSection] = useState<'history' | 'body'>(initialSection);
  const today = todayISO();

  React.useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const totals = useMemo(() => {
    const sessions = state.workouts.length;
    const totalKg = state.workouts.reduce((a, w) => a + w.totalVolumeKg, 0);
    const totalMin = state.workouts.reduce((a, w) => a + w.durationMin, 0);
    return { sessions, totalKg, totalMin };
  }, [state.workouts]);

  const streak = useMemo(
    () => computeSmartStreak(state.workouts, state.restDays, state.profile),
    [state.workouts, state.restDays, state.profile]
  );

  // Weekly grouped history — matches Screenshot #5 cleanly!
  const groupedHistory = useMemo(() => {
    const groups = new Map<string, { label: string; totalMin: number; totalKg: number; items: CompletedWorkout[] }>();
    const sorted = [...state.workouts].sort(
      (a, b) => new Date(b.finishedAt).getTime() - new Date(a.finishedAt).getTime()
    );

    for (const w of sorted) {
      const monday = getWeekStart(w.finishedAt);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      const key = monday.toISOString().slice(0, 10);
      const label = `${monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} - ${sunday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
      const existing = groups.get(key) ?? { label, totalMin: 0, totalKg: 0, items: [] };
      existing.totalMin += w.durationMin;
      existing.totalKg += w.totalVolumeKg;
      existing.items.push(w);
      groups.set(key, existing);
    }
    return Array.from(groups.entries());
  }, [state.workouts]);

  const alreadyLoggedRestToday = state.restDays.some((r) => r.date === today);

  return (
    <div className="space-y-5 pb-6">
      {/* Top 3 Bold Summary Numbers */}
      <section className="grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-2xl bg-[#111115] border border-zinc-800/80 py-3.5 px-2">
          <div className="font-display text-3xl font-extrabold text-white leading-none">
            {totals.sessions}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mt-1">
            Séances
          </div>
        </div>
        <div className="rounded-2xl bg-[#111115] border border-zinc-800/80 py-3.5 px-2">
          <div className="font-display text-3xl font-extrabold text-amber-400 leading-none">
            {(totals.totalKg / 1000).toFixed(1)}t
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mt-1">
            Tonnage
          </div>
        </div>
        <div className="rounded-2xl bg-[#111115] border border-zinc-800/80 py-3.5 px-2">
          <div className="font-display text-3xl font-extrabold text-white leading-none">
            {totals.totalMin}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mt-1">
            Minutes
          </div>
        </div>
      </section>

      {/* Compact Weekly Calendar + Rest Day Button */}
      <section className="rounded-2xl bg-[#111115] border border-zinc-800/80 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-white">
            Semaine ({streak.thisWeekSessions}/{streak.weeklyGoal})
          </span>
          <button
            onClick={() => {
              if (!alreadyLoggedRestToday) {
                vibrate(15);
                onLogRestDay();
              }
            }}
            disabled={alreadyLoggedRestToday}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 border ${
              alreadyLoggedRestToday
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300'
            }`}
          >
            <Moon className="w-3 h-3" />
            {alreadyLoggedRestToday ? 'Repos validé' : 'Jour repos'}
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {streak.weekDays.map((d) => (
            <div
              key={d.iso}
              className={`h-10 rounded-xl flex flex-col items-center justify-center text-[11px] font-bold ${
                d.status === 'workout'
                  ? 'bg-amber-500 text-zinc-950'
                  : d.status === 'rest'
                  ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                  : d.status === 'today'
                  ? 'bg-zinc-900 border border-amber-400 text-white'
                  : 'bg-zinc-950 text-zinc-600'
              }`}
            >
              <span>{d.label}</span>
              {d.status === 'workout' && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </div>
          ))}
        </div>
      </section>

      {/* Clean 2-Segment Toggle: Historique (Screenshot #5) | Corps & Rangs */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
        <button
          onClick={() => setSection('history')}
          className={`py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition ${
            section === 'history' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400'
          }`}
        >
          Historique
        </button>
        <button
          onClick={() => setSection('body')}
          className={`py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition ${
            section === 'body' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400'
          }`}
        >
          Corps & Rangs
        </button>
      </div>

      {section === 'history' ? (
        /* WEEKLY GROUPED HISTORY (Exact match to Screenshot #5!) */
        <div className="space-y-5">
          {groupedHistory.map(([weekKey, grp]) => (
            <div key={weekKey} className="space-y-2">
              <div className="flex items-center justify-between px-1 pb-1 border-b border-zinc-900">
                <div>
                  <h3 className="text-sm font-extrabold text-white">{grp.label}</h3>
                  <p className="text-[11px] text-zinc-500">
                    {grp.items.length} séance{grp.items.length > 1 ? 's' : ''}
                  </p>
                </div>
                <div className="text-right text-[11px] font-semibold text-zinc-400 space-y-0.5">
                  <div className="flex items-center justify-end gap-1">
                    <Clock className="w-3 h-3 text-amber-400" /> {grp.totalMin} min
                  </div>
                  <div className="flex items-center justify-end gap-1">
                    <Flame className="w-3 h-3 text-rose-400" /> {(grp.totalKg / 1000).toFixed(1)} t
                  </div>
                </div>
              </div>

              <div className="divide-y divide-zinc-900/80">
                {grp.items.map((w) => {
                  const dt = new Date(w.finishedAt);
                  const lower = w.name.toLowerCase();
                  const thumb = lower.includes('bas a') || lower.includes('squat') || lower.includes('jamb')
                    ? '/images/focus/focus-squat.jpg'
                    : lower.includes('bas b') || lower.includes('postér') || lower.includes('fess')
                    ? '/images/focus/focus-lunge.jpg'
                    : lower.includes('haut b') || lower.includes('dos') || lower.includes('street')
                    ? '/images/focus/focus-back.jpg'
                    : lower.includes('bras')
                    ? '/images/focus/coach-bicep-curl.jpg'
                    : lower.includes('abdo')
                    ? '/images/focus/focus-abs-bar.jpg'
                    : lower.includes('express')
                    ? '/images/focus/focus-pushup.jpg'
                    : '/images/focus/coach-bench-press.jpg';
                  return (
                    <div key={w.id} className="py-3 flex items-center gap-3.5">
                      <img
                        src={thumb}
                        alt={w.name}
                        className={`w-14 h-14 rounded-2xl object-cover border border-zinc-800 shrink-0 ${thumb.includes('coach-') ? 'object-top' : 'object-center'}`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] text-zinc-500">
                          {dt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })},{' '}
                          {dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <p className="text-sm font-bold text-white truncate">{w.name}</p>
                        <div className="flex items-center gap-3.5 mt-1 text-xs text-zinc-400">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-amber-400" /> {w.durationMin} min
                          </span>
                          <span className="flex items-center gap-1">
                            <Flame className="w-3.5 h-3.5 text-rose-400" /> {w.totalVolumeKg.toLocaleString('fr-FR')} kg
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => onOpenShareCard(w)}
                        className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-amber-400 shrink-0"
                        aria-label="Share Card"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <BodyRanksView
          state={state}
          initialView={initialBodyView}
          onStartMuscleFocus={onStartMuscleFocus}
          onStartAscensionTrial={onStartAscensionTrial}
          onAddMeasurement={onAddMeasurement}
          onAddProgressPhoto={onAddProgressPhoto}
          onSimulateStreakDay={onSimulateStreakDay}
        />
      )}
    </div>
  );
};

