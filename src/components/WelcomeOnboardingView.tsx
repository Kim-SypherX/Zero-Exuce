import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Dumbbell,
  Flame,
  Home,
  Lock,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { EquipmentCategory, FitnessGoal, UserProfile } from '../types';
import { navigateToCoachPortal } from '../engine/coachAuth';
import { BrandLogo } from './BrandLogo';
import { AVATAR_PRESETS, AthleteAvatar } from './AthleteAvatar';
import { RankBadgeSvg } from './RankBadgeSvg';
import { playPRCue, playSetCompleteCue, vibrate } from '../utils/audio';

interface WelcomeOnboardingViewProps {
  initialProfile: UserProfile;
  onCompleteSignup: (patch: Partial<UserProfile>) => void;
}

const PRESET_KEYS = ['alex', 'kader', 'amina', 'moussa', 'yanis', 'sarah'] as const;

const GOAL_OPTIONS: {
  id: FitnessGoal;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'muscle',
    title: 'Masse & Force',
    subtitle: 'Prendre du muscle avec surcharge progressive',
    icon: Dumbbell,
  },
  {
    id: 'shred',
    title: 'Sèche & Abdos',
    subtitle: 'Brûler, tracer la sangle et tenir le rythme',
    icon: Flame,
  },
  {
    id: 'athletic',
    title: 'Athlétique & Discipline',
    subtitle: 'Corps complet, énergie et zéro excuse',
    icon: Zap,
  },
];

const ENV_OPTIONS: {
  id: 'hybrid' | EquipmentCategory;
  label: string;
  sub: string;
}[] = [
  { id: 'hybrid', label: 'Hybride', sub: 'Salle + Street' },
  { id: 'gym', label: 'Salle', sub: 'Machines & barres' },
  { id: 'street', label: 'Street', sub: 'Barres & poids corps' },
  { id: 'home', label: 'Maison', sub: 'Sans matériel' },
];

const RHYTHM_OPTIONS: { days: number; tag: string }[] = [
  { days: 3, tag: 'Solide' },
  { days: 4, tag: 'Recommandé' },
  { days: 5, tag: 'Intense' },
  { days: 6, tag: 'Élite' },
];

function slugifyHandle(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  return `@${clean || 'athlete'}_ze`;
}

export const WelcomeOnboardingView: React.FC<WelcomeOnboardingViewProps> = ({
  initialProfile,
  onCompleteSignup,
}) => {
  const [step, setStep] = useState<'welcome' | 1 | 2 | 3>('welcome');

  const [name, setName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [avatarPreset, setAvatarPreset] = useState<string>(initialProfile.avatarPreset ?? 'alex');
  const [bodyweightKg, setBodyweightKg] = useState<number>(initialProfile.bodyweightKg || 75);
  const [goal, setGoal] = useState<FitnessGoal>(initialProfile.goal ?? 'athletic');
  const [environment, setEnvironment] = useState<'hybrid' | EquipmentCategory>(
    initialProfile.environment ?? 'hybrid'
  );
  const [weeklyGoal, setWeeklyGoal] = useState<number>(initialProfile.weeklyGoal || 4);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setAvatarUrl(reader.result as string);
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = Math.max(0, (img.height - side) * 0.2);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        setAvatarUrl(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleFinish = () => {
    const finalName = name.trim() || 'Athlète';
    vibrate(25);
    playPRCue();
    onCompleteSignup({
      name: finalName,
      handle: slugifyHandle(finalName),
      avatarUrl,
      avatarPreset,
      bodyweightKg: Math.max(35, Math.min(200, bodyweightKg || 75)),
      goal,
      environment,
      weeklyGoal,
      joinedAt: new Date().toISOString().slice(0, 10),
    });
  };

  // =========================================================================
  // SCREEN 0: CINEMATIC WELCOME PAGE
  // =========================================================================
  if (step === 'welcome') {
    return (
      <div className="min-h-screen bg-[#09090B] text-zinc-100 relative overflow-hidden flex flex-col justify-between">
        {/* Full-bleed Hero Coach Photo with Dark Obsidian Scrim */}
        <div className="absolute inset-0 pointer-events-none">
          <img
            src="/images/coach/coach-hero.jpg"
            alt="Coach ZERO EXCUSE"
            className="w-full h-[76vh] object-cover object-top opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/60 via-[#09090B]/35 to-[#09090B]" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/88 via-35% to-transparent" />
          <div className="absolute -bottom-24 left-1/2 -translate-x-1/2 w-[420px] h-[240px] rounded-full bg-amber-500/15 blur-3xl" />
        </div>

        {/* Top Brand Bar */}
        <header className="relative z-10 max-w-md mx-auto w-full px-5 pt-6 flex items-center justify-between">
          <BrandLogo size="md" />
          <button
            type="button"
            onClick={navigateToCoachPortal}
            className="px-3 py-1.5 rounded-full bg-black/50 backdrop-blur border border-white/10 text-[11px] font-bold text-zinc-300 hover:text-amber-300 flex items-center gap-1.5 transition"
          >
            <Lock className="w-3 h-3" /> Coach
          </button>
        </header>

        {/* Bottom Editorial Hero Content */}
        <main className="relative z-10 max-w-md mx-auto w-full px-5 pb-10 pt-44 sm:pt-52 space-y-6 animate-pop-in">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-black uppercase tracking-[0.2em]">
              Salle • Street Workout • Maison
            </span>

            <h1 className="font-display text-5xl sm:text-6xl font-extrabold uppercase leading-[0.92] tracking-tight text-white">
              ZÉRO EXCUSE.
              <span className="block text-amber-400 mt-1">FORGE TON AURA.</span>
            </h1>

            <p className="text-sm text-zinc-300 leading-relaxed max-w-sm">
              Séances guidées et animées, rangs quotidiens E vers S PRIME, défis du Coach et communauté sans relâche.
            </p>
          </div>

          {/* 3 Clean Value Pills */}
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1.5 rounded-full bg-[#111115]/90 border border-zinc-800 text-[11px] font-bold text-zinc-200 flex items-center gap-1.5">
              <Dumbbell className="w-3.5 h-3.5 text-amber-400" /> Séances guidées
            </span>
            <span className="px-3 py-1.5 rounded-full bg-[#111115]/90 border border-zinc-800 text-[11px] font-bold text-zinc-200 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-400" /> Rangs E → S PRIME
            </span>
            <span className="px-3 py-1.5 rounded-full bg-[#111115]/90 border border-zinc-800 text-[11px] font-bold text-zinc-200 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-400" /> Club & Défis
            </span>
          </div>

          {/* Primary Single CTA — Direct to Account Creation (No Login Needed!) */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                vibrate(15);
                playSetCompleteCue();
                setStep(1);
              }}
              className="w-full py-4 px-5 rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 hover:brightness-110 active:scale-[0.98] transition text-zinc-950 font-extrabold text-sm uppercase tracking-wider flex items-center justify-between shadow-2xl shadow-amber-500/25"
            >
              <span className="flex-1 text-center pl-6">Créer mon compte</span>
              <span className="w-7 h-7 rounded-full bg-zinc-950 text-amber-400 flex items-center justify-center shrink-0">
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>

            <p className="text-[11px] text-zinc-500 text-center">
              Prêt en 20 secondes • Accès direct immédiat, sans reconnexion
            </p>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // SCREEN 1..3: ULTRA-FAST 3-STEP ACCOUNT CREATION (ZERO LOGIN FRICTION!)
  // =========================================================================
  const previewName = name.trim() || 'Athlète';
  const previewHandle = slugifyHandle(previewName);
  const selectedGoalMeta = GOAL_OPTIONS.find((g) => g.id === goal) ?? GOAL_OPTIONS[2];
  const selectedEnvMeta = ENV_OPTIONS.find((e) => e.id === environment) ?? ENV_OPTIONS[0];

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
      {/* Sticky Top Progress Bar */}
      <header className="max-w-md mx-auto w-full px-5 pt-5 pb-3 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setStep(step === 1 ? 'welcome' : step === 2 ? 1 : 2)}
          className="w-10 h-10 rounded-full bg-[#111115] border border-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center shrink-0"
          aria-label="Retour"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex-1 flex items-center gap-1.5">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                idx <= step ? 'bg-amber-400' : 'bg-zinc-800'
              }`}
            />
          ))}
        </div>

        <span className="text-[11px] font-extrabold text-zinc-400 shrink-0">
          {step} / 3
        </span>
      </header>

      {/* Main Step Content */}
      <main className="flex-1 max-w-md mx-auto w-full px-5 py-4 flex flex-col justify-between gap-6">
        {/* STEP 1: IDENTITY & PROFILE PHOTO */}
        {step === 1 && (
          <div className="space-y-6 animate-pop-in">
            <div className="space-y-1">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">
                Étape 1 • Ton Identité
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white leading-none">
                Crée ton profil athlète
              </h2>
              <p className="text-xs text-zinc-400">
                Ta photo apparaîtra sur le Tableau d’Honneur à chaque montée de rang.
              </p>
            </div>

            {/* Live Avatar + Upload */}
            <div className="rounded-3xl bg-[#111115] border border-zinc-800/90 p-5 space-y-4">
              <div className="flex flex-col items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="relative group"
                  aria-label="Ajouter ma photo"
                >
                  <AthleteAvatar
                    name={previewName}
                    avatarUrl={avatarUrl}
                    avatarPreset={avatarPreset}
                    rankCode="E"
                    size="xl"
                    pulseRing
                  />
                  <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center shadow-lg">
                    <Camera className="w-4 h-4" />
                  </span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-extrabold text-amber-400 hover:text-amber-300"
                >
                  {avatarUrl ? 'Changer ma photo' : 'Importer ma photo (optionnel)'}
                </button>
              </div>

              {/* Athletic Avatar Presets */}
              <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar pt-1">
                {PRESET_KEYS.map((key) => {
                  const selected = !avatarUrl && avatarPreset === key;
                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() => {
                        setAvatarUrl(undefined);
                        setAvatarPreset(key);
                      }}
                      className={`rounded-full p-0.5 transition shrink-0 ${
                        selected ? 'ring-2 ring-amber-400 scale-105' : 'opacity-65 hover:opacity-100'
                      }`}
                    >
                      <AthleteAvatar
                        name={AVATAR_PRESETS[key] ? key : 'alex'}
                        avatarPreset={key}
                        rankCode="E"
                        size="sm"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Name + Bodyweight */}
            <div className="space-y-3.5">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-zinc-300">Prénom ou pseudo</span>
                <input
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && name.trim()) {
                      e.preventDefault();
                      setStep(2);
                    }
                  }}
                  placeholder="Ex: Idrissa, Alex, Karim..."
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#111115] border border-zinc-800 text-base font-bold text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
                />
                {name.trim() && (
                  <p className="text-[11px] font-bold text-amber-400 pl-1">
                    Identifiant Club : {previewHandle}
                  </p>
                )}
              </label>

              <div className="rounded-2xl bg-[#111115] border border-zinc-800 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-zinc-300">Poids actuel</p>
                  <p className="text-[10px] text-zinc-500">Utilisé pour tes ratios de force</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBodyweightKg((w) => Math.max(40, w - 1))}
                    className="w-9 h-9 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-300 font-black text-base"
                  >
                    -
                  </button>
                  <span className="font-display text-2xl font-extrabold text-white min-w-[68px] text-center">
                    {bodyweightKg} kg
                  </span>
                  <button
                    type="button"
                    onClick={() => setBodyweightKg((w) => Math.min(180, w + 1))}
                    className="w-9 h-9 rounded-xl bg-zinc-950 border border-zinc-800 text-amber-400 font-black text-base"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: OBJECTIVE & TRAINING ENVIRONMENT */}
        {step === 2 && (
          <div className="space-y-6 animate-pop-in">
            <div className="space-y-1">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">
                Étape 2 • Ton Cap
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white leading-none">
                Quel est ton objectif ?
              </h2>
              <p className="text-xs text-zinc-400">
                On adapte tes séances et recommandations dès ton arrivée.
              </p>
            </div>

            <div className="space-y-2.5">
              {GOAL_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = goal === opt.id;
                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => {
                      vibrate(10);
                      setGoal(opt.id);
                    }}
                    className={`w-full p-4 rounded-3xl border flex items-center gap-3.5 text-left transition ${
                      active
                        ? 'bg-amber-500/15 border-amber-400'
                        : 'bg-[#111115] border-zinc-800/90 hover:border-zinc-700'
                    }`}
                  >
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-zinc-950 border border-zinc-800 text-amber-400'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-extrabold text-white">{opt.title}</p>
                      <p className="text-xs text-zinc-400 mt-0.5">{opt.subtitle}</p>
                    </div>
                    {active && <Check className="w-5 h-5 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5 text-amber-400" /> Où t’entraînes-tu ?
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {ENV_OPTIONS.map((env) => {
                  const active = environment === env.id;
                  return (
                    <button
                      type="button"
                      key={env.id}
                      onClick={() => {
                        vibrate(10);
                        setEnvironment(env.id);
                      }}
                      className={`p-3.5 rounded-2xl border text-left transition ${
                        active
                          ? 'bg-amber-500/15 border-amber-400'
                          : 'bg-[#111115] border-zinc-800/90 hover:border-zinc-700'
                      }`}
                    >
                      <p className="text-sm font-extrabold text-white">{env.label}</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">{env.sub}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: WEEKLY RHYTHM & LIVE ATHLETE CARD PREVIEW */}
        {step === 3 && (
          <div className="space-y-6 animate-pop-in">
            <div className="space-y-1">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">
                Étape 3 • Ton Engagement
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white leading-none">
                Choisis ton rythme
              </h2>
              <p className="text-xs text-zinc-400">
                Chaque jour validé fait grimper ton Aura de E jusqu’à S PRIME.
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {RHYTHM_OPTIONS.map((r) => {
                const active = weeklyGoal === r.days;
                return (
                  <button
                    type="button"
                    key={r.days}
                    onClick={() => {
                      vibrate(10);
                      setWeeklyGoal(r.days);
                    }}
                    className={`py-3.5 px-2 rounded-2xl border text-center transition ${
                      active
                        ? 'bg-amber-500 text-zinc-950 border-amber-400 scale-[1.03]'
                        : 'bg-[#111115] border-zinc-800 text-white hover:border-zinc-700'
                    }`}
                  >
                    <p className="font-display text-3xl font-extrabold leading-none">
                      {r.days}j
                    </p>
                    <p
                      className={`text-[9px] font-black uppercase mt-1 ${
                        active ? 'text-zinc-900' : 'text-zinc-500'
                      }`}
                    >
                      {r.tag}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Live ZERO EXCUSE Athlete Membership Card */}
            <div className="rounded-3xl bg-gradient-to-br from-amber-500/20 via-[#151418] to-[#0E0E12] border border-amber-500/45 p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Carte Membre ZERO EXCUSE
                </span>
                <RankBadgeSvg code="E PRIME" size="sm" />
              </div>

              <div className="flex items-center gap-3.5">
                <AthleteAvatar
                  name={previewName}
                  avatarUrl={avatarUrl}
                  avatarPreset={avatarPreset}
                  rankCode="E PRIME"
                  size="lg"
                  pulseRing
                />
                <div className="min-w-0">
                  <p className="font-display text-2xl font-extrabold uppercase text-white leading-none truncate">
                    {previewName}
                  </p>
                  <p className="text-xs font-bold text-amber-300 mt-1">{previewHandle}</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {selectedGoalMeta.title} • {selectedEnvMeta.label}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-center">
                <div className="rounded-xl bg-zinc-950/70 py-2 px-1">
                  <p className="font-display text-xl font-extrabold text-white leading-none">
                    {weeklyGoal}j/sem
                  </p>
                  <p className="text-[9px] font-bold uppercase text-zinc-400 mt-0.5">Rythme</p>
                </div>
                <div className="rounded-xl bg-zinc-950/70 py-2 px-1">
                  <p className="font-display text-xl font-extrabold text-white leading-none">
                    {bodyweightKg} kg
                  </p>
                  <p className="text-[9px] font-bold uppercase text-zinc-400 mt-0.5">Poids</p>
                </div>
                <div className="rounded-xl bg-zinc-950/70 py-2 px-1">
                  <p className="font-display text-xl font-extrabold text-amber-400 leading-none">
                    Prêt
                  </p>
                  <p className="text-[9px] font-bold uppercase text-zinc-400 mt-0.5">Statut</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Primary Action Button */}
        <div className="pb-6 pt-2">
          {step === 1 && (
            <button
              type="button"
              disabled={!name.trim()}
              onClick={() => {
                vibrate(12);
                playSetCompleteCue();
                setStep(2);
              }}
              className="w-full py-4 rounded-full bg-amber-500 disabled:opacity-40 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <span>Continuer</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {step === 2 && (
            <button
              type="button"
              onClick={() => {
                vibrate(12);
                playSetCompleteCue();
                setStep(3);
              }}
              className="w-full py-4 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <span>Continuer</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {step === 3 && (
            <button
              type="button"
              onClick={handleFinish}
              className="w-full py-4 px-5 rounded-full bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 hover:brightness-110 active:scale-[0.98] transition text-zinc-950 font-extrabold text-sm uppercase tracking-wider flex items-center justify-between shadow-2xl shadow-amber-500/25"
            >
              <span className="flex-1 text-center pl-6">Entrer dans ZERO EXCUSE</span>
              <span className="w-7 h-7 rounded-full bg-zinc-950 text-amber-400 flex items-center justify-center shrink-0">
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          )}
        </div>
      </main>
    </div>
  );
};

