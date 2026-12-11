import React, { useState } from 'react';
import { Download, RotateCcw, Check, Save, X, Smartphone } from 'lucide-react';
import { AppState, EquipmentCategory, UserProfile } from '../types';

interface ProfileSheetProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  canInstallPWA: boolean;
  onInstallPWA: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onResetDemo: () => void;
}

export const ProfileSheet: React.FC<ProfileSheetProps> = ({
  open,
  onClose,
  state,
  canInstallPWA,
  onInstallPWA,
  onUpdateProfile,
  onResetDemo,
}) => {
  const [name, setName] = useState(state.profile.name);
  const [bodyweight, setBodyweight] = useState(String(state.profile.bodyweightKg));
  const [weeklyGoal, setWeeklyGoal] = useState(state.profile.weeklyGoal);
  const [environment, setEnvironment] = useState<'hybrid' | EquipmentCategory>(state.profile.environment);
  const [savedToast, setSavedToast] = useState(false);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      name: name.trim() || 'Athlète',
      bodyweightKg: Math.max(35, parseFloat(bodyweight) || 75),
      weeklyGoal,
      environment,
    });
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 650);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zero-excuse-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 max-h-[88vh] overflow-y-auto animate-pop-in">
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold uppercase text-white">Profil & App</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {canInstallPWA && (
            <button
              type="button"
              onClick={onInstallPWA}
              className="w-full py-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-extrabold uppercase flex items-center justify-center gap-2"
            >
              <Smartphone className="w-4 h-4" /> Installer sur l’écran d’accueil
            </button>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-zinc-400 font-semibold">Prénom</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-zinc-400 font-semibold">Poids (kg)</span>
              <input
                type="number"
                step="0.1"
                value={bodyweight}
                onChange={(e) => setBodyweight(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="text-zinc-400 font-semibold">Objectif hebdo</span>
            <select
              value={weeklyGoal}
              onChange={(e) => setWeeklyGoal(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
            >
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>{n} séances / semaine</option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-4 gap-1.5 text-xs">
            {[
              { id: 'hybrid' as const, label: 'Hybride' },
              { id: 'gym' as const, label: 'Salle' },
              { id: 'street' as const, label: 'Street' },
              { id: 'home' as const, label: 'Maison' },
            ].map((env) => (
              <button
                type="button"
                key={env.id}
                onClick={() => setEnvironment(env.id)}
                className={`py-2 rounded-xl border font-bold ${
                  environment === env.id
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                }`}
              >
                {env.label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
          >
            {savedToast ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            {savedToast ? 'Enregistré' : 'Sauvegarder'}
          </button>

          <div className="pt-3 border-t border-zinc-800 flex gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="flex-1 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300 flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDemo();
                onClose();
              }}
              className="flex-1 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-bold text-zinc-500 hover:text-rose-400 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset démo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
