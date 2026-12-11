import React, { useEffect, useState } from 'react';
import {
  Clock,
  BatteryLow,
  Home,
  Flame,
  Users,
  X,
  ChevronRight,
  ShieldCheck,
  Play,
} from 'lucide-react';
import { ExcuseType, WorkoutTemplate } from '../types';
import { playSetCompleteCue, vibrate } from '../utils/audio';

interface AntiExcuseModalProps {
  open: boolean;
  onClose: () => void;
  baseTemplate: WorkoutTemplate;
  onLaunchExcuseWorkout: (excuse: ExcuseType) => void;
}

const EXCUSES: {
  id: ExcuseType;
  title: string;
  outcome: string;
  tag: string;
  icon: React.ReactNode;
}[] = [
  {
    id: '20min',
    title: 'Seulement 20 minutes',
    outcome: '3 exercices clés • repos 45s',
    tag: 'EXPRESS',
    icon: <Clock className="w-5 h-5 text-amber-400" />,
  },
  {
    id: 'no_gym',
    title: 'Pas de salle',
    outcome: 'Conversion auto Street / PDC',
    tag: 'HYBRIDE',
    icon: <Home className="w-5 h-5 text-emerald-400" />,
  },
  {
    id: 'tired',
    title: 'Fatigué / nuit courte',
    outcome: 'Volume -40 % • streak sauvée',
    tag: 'LÉGER',
    icon: <BatteryLow className="w-5 h-5 text-sky-400" />,
  },
  {
    id: 'lazy',
    title: 'Zéro motivation',
    outcome: 'Protocole 5 minutes',
    tag: '5 MIN',
    icon: <Flame className="w-5 h-5 text-rose-400" />,
  },
  {
    id: 'crowded',
    title: 'Salle bondée',
    outcome: 'Haltères & banc uniquement',
    tag: 'HALTÈRES',
    icon: <Users className="w-5 h-5 text-violet-400" />,
  },
];

export const AntiExcuseModal: React.FC<AntiExcuseModalProps> = ({
  open,
  onClose,
  baseTemplate,
  onLaunchExcuseWorkout,
}) => {
  const [fiveMinMode, setFiveMinMode] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!fiveMinMode || !timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playSetCompleteCue();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [fiveMinMode, timerRunning]);

  if (!open) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleClose = () => {
    setFiveMinMode(false);
    setTimerRunning(false);
    setSecondsLeft(300);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 shadow-2xl max-h-[88vh] overflow-y-auto animate-pop-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-rose-400">
              Mode Anti-Excuse
            </p>
            <h2 className="font-display text-2xl font-extrabold uppercase text-white">
              {fiveMinMode ? 'Protocole 5 min' : 'Adapter ta séance'}
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="w-9 h-9 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {fiveMinMode ? (
          <div className="p-6 text-center space-y-6">
            <div className="mx-auto w-40 h-40 rounded-full bg-zinc-950 border-2 border-amber-500/60 flex flex-col items-center justify-center">
              <span className="font-display text-5xl font-extrabold text-white tracking-wider">
                {mins}:{secs}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400 mt-1">
                {timerRunning ? 'En cours' : 'Juste 5 min'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-zinc-300">
                30s Mobilité
              </div>
              <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-zinc-300">
                10 Pompes
              </div>
              <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-zinc-300">
                1ère Série
              </div>
            </div>

            <div className="space-y-2.5">
              {!timerRunning && secondsLeft === 300 && (
                <button
                  onClick={() => {
                    vibrate(25);
                    setTimerRunning(true);
                  }}
                  className="w-full py-3.5 rounded-2xl bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" /> Lancer le chrono
                </button>
              )}
              <button
                onClick={() => {
                  vibrate(25);
                  onLaunchExcuseWorkout('lazy');
                  handleClose();
                }}
                className="w-full py-3.5 rounded-2xl bg-emerald-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" /> Ouvrir la séance
              </button>
              <button
                onClick={() => setFiveMinMode(false)}
                className="text-xs text-zinc-500 hover:text-zinc-300 py-1"
              >
                Retour
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-2">
            <p className="text-xs text-zinc-500 px-1 pb-1 truncate">
              Base : {baseTemplate.name}
            </p>
            {EXCUSES.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  vibrate(20);
                  if (item.id === 'lazy') {
                    setFiveMinMode(true);
                  } else {
                    onLaunchExcuseWorkout(item.id);
                    handleClose();
                  }
                }}
                className="w-full p-3.5 rounded-2xl bg-zinc-950/90 hover:bg-zinc-900 border border-zinc-800/90 hover:border-zinc-700 flex items-center justify-between gap-3 transition active:scale-[0.98]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-sm font-bold text-white truncate">{item.title}</p>
                    <p className="text-xs text-zinc-400 truncate">{item.outcome}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300">
                    {item.tag}
                  </span>
                  <ChevronRight className="w-4 h-4 text-zinc-600" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
