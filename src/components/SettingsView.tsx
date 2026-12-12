import React, { useMemo, useRef, useState } from 'react';
import {
  Smartphone,
  Download,
  RotateCcw,
  Check,
  Save,
  Camera,
  Flame,
  Lock,
} from 'lucide-react';
import { AppState, EquipmentCategory, UserProfile } from '../types';
import { getEffectiveRankDays } from '../engine/trainingEngine';
import { computeAscensionGateStatus } from '../engine/ascensionQuests';
import { navigateToCoachPortal } from '../engine/coachAuth';
import { RankBadgeSvg } from './RankBadgeSvg';
import { AVATAR_PRESETS, AthleteAvatar } from './AthleteAvatar';

interface SettingsViewProps {
  state: AppState;
  canInstallPWA: boolean;
  onInstallPWA: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onResetDemo: () => void;
}

const PRESET_KEYS = ['alex', 'kader', 'amina', 'moussa', 'yanis', 'sarah'] as const;

export const SettingsView: React.FC<SettingsViewProps> = ({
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
  const [saved, setSaved] = useState(false);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  const consecutiveDays = useMemo(
    () => getEffectiveRankDays(state.profile, state.workouts, state.restDays),
    [state.profile, state.workouts, state.restDays]
  );
  const streakRank = useMemo(() => {
    const g = computeAscensionGateStatus(
      consecutiveDays,
      state.rankDiscipline,
      state.ascensionTrials
    );
    return {
      current: g.effectiveTier,
      next: g.nextTier,
      daysToNext: g.daysRemaining,
      progressPct: g.progressPct,
    };
  }, [consecutiveDays, state.rankDiscipline, state.ascensionTrials]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      name: name.trim() || 'Athlète',
      bodyweightKg: Math.max(35, parseFloat(bodyweight) || 75),
      weeklyGoal,
      environment,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      // Downscale cleanly to 256x256 JPEG so localStorage stays fast and crisp!
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          onUpdateProfile({ avatarUrl: reader.result as string });
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = Math.max(0, (img.height - side) * 0.2);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        onUpdateProfile({ avatarUrl: canvas.toDataURL('image/jpeg', 0.85) });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zero-excuse-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Athlete Summary Row with Live Photo + E/B/A/S Rank Crest */}
      <section className="rounded-3xl bg-[#111115] border border-zinc-800 p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => avatarFileRef.current?.click()}
              className="relative group"
              title="Changer ma photo de profil"
            >
              <AthleteAvatar
                name={state.profile.name}
                avatarUrl={state.profile.avatarUrl}
                avatarPreset={state.profile.avatarPreset}
                rankCode={streakRank.current.code}
                size="lg"
                pulseRing
              />
              <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center shadow">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>
            <input
              ref={avatarFileRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase text-white leading-none">
                {state.profile.name}
              </h2>
              <p className="text-xs font-bold mt-1" style={{ color: streakRank.current.color }}>
                Rang {streakRank.current.code} • {streakRank.current.title}
              </p>
              <p className="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                <span className="text-rose-400 font-bold flex items-center gap-0.5">
                  <Flame className="w-3 h-3 fill-rose-500" /> {consecutiveDays}j
                </span>
                <span>•</span>
                <span>{state.profile.xp} XP</span>
              </p>
            </div>
          </div>
          <RankBadgeSvg code={streakRank.current.code} size="md" />
        </div>

        {/* Quick Photo Upload or Athletic Avatar Picker (used in 24h Dashboard Spotlight!) */}
        <div className="pt-3 border-t border-zinc-800/80 space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-zinc-400 font-semibold">
              Photo affichée lors de tes promotions 24h
            </span>
            <button
              type="button"
              onClick={() => avatarFileRef.current?.click()}
              className="text-amber-400 font-bold"
            >
              Importer photo
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            {PRESET_KEYS.map((key) => {
              const selected = !state.profile.avatarUrl && (state.profile.avatarPreset ?? 'alex') === key;
              return (
                <button
                  type="button"
                  key={key}
                  onClick={() => onUpdateProfile({ avatarUrl: undefined, avatarPreset: key })}
                  className={`rounded-full p-0.5 transition shrink-0 ${
                    selected ? 'ring-2 ring-amber-400 scale-105' : 'opacity-70 hover:opacity-100'
                  }`}
                  aria-label={`Avatar ${key}`}
                >
                  <AthleteAvatar
                    name={AVATAR_PRESETS[key] ? key : 'alex'}
                    avatarPreset={key}
                    rankCode={streakRank.current.code}
                    size="sm"
                  />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* PWA Install Card */}
      <section className="rounded-3xl bg-amber-500/10 border border-amber-500/35 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Smartphone className="w-5 h-5 text-amber-400 shrink-0" />
          <div>
            <p className="text-sm font-bold text-white">Application Mobile (PWA)</p>
            <p className="text-[11px] text-zinc-400">
              {canInstallPWA
                ? 'Installable en 1 clic — mode hors ligne inclus.'
                : 'Menu navigateur -> « Ajouter à l’écran d’accueil ».'}
            </p>
          </div>
        </div>
        {canInstallPWA && (
          <button
            onClick={onInstallPWA}
            className="px-3.5 py-2 rounded-full bg-amber-500 text-zinc-950 text-xs font-extrabold uppercase shrink-0"
          >
            Installer
          </button>
        )}
      </section>

      {/* Profile Form */}
      <form onSubmit={handleSave} className="rounded-3xl bg-[#111115] border border-zinc-800 p-5 space-y-4">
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
          <span className="text-zinc-400 font-semibold">Objectif hebdomadaire</span>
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
          className="w-full py-3 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
        >
          {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {saved ? 'Enregistré' : 'Enregistrer'}
        </button>
      </form>

      {/* Data Controls */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          onClick={handleExport}
          className="py-3 rounded-2xl bg-[#111115] border border-zinc-800 text-xs font-bold text-zinc-300 flex items-center justify-center gap-1.5"
        >
          <Download className="w-4 h-4 text-amber-400" /> Export JSON
        </button>
        <button
          onClick={onResetDemo}
          className="py-3 rounded-2xl bg-[#111115] border border-zinc-800 text-xs font-bold text-zinc-500 hover:text-rose-400 flex items-center justify-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" /> Reset démo
        </button>
      </div>
      {/* Discreet isolated Coach Portal link (always requires Coach credentials) */}
      <div className="pt-2 text-center">
        <button
          type="button"
          onClick={navigateToCoachPortal}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 hover:text-zinc-400 transition"
        >
          <Lock className="w-3 h-3" /> Portail Coach
        </button>
      </div>
    </div>
  );
};
