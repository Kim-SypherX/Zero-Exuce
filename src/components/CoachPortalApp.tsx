import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  LogOut,
  ArrowLeft,
  Dumbbell,
  Trophy,
  Swords,
  ShoppingBag,
  MessageSquare,
  KeyRound,
  AlertCircle,
  Check,
  Copy,
} from 'lucide-react';
import {
  AppState,
  AscensionTrialSpec,
  CoachChallenge,
  CoachCredentials,
  CoachProduct,
  CoachWorkout,
  CommunityChannel,
  CommunitySettings,
  FocusWorkoutCard,
  ModerationLogEntry,
  RankRulesConfig,
  WorkoutTemplate,
} from '../types';
import {
  clearCoachSession,
  createCoachCredentials,
  isCoachSessionValid,
  navigateToAthleteApp,
  saveCoachSession,
  verifyCoachCredentials,
} from '../engine/coachAuth';
import {
  clearCoachToken,
  coachLoginRemote,
  coachLogoutRemote,
  coachUpdateCredentialsRemote,
  coachValidateSessionRemote,
  fetchCoachModerationLogs,
  getStoredCoachToken,
  saveCoachToken,
} from '../lib/supabaseService';
import { isSupabaseConfigured } from '../lib/supabase';
import { COACH_AVATAR_URL, COACH_NAME, MuteDuration } from '../engine/communityEngine';
import { BrandLogo } from './BrandLogo';
import { AthleteAvatar } from './AthleteAvatar';
import { CoachAdminSection, CoachAdminView } from './CoachAdminView';
import { CoachRankQuestsAdmin } from './CoachRankQuestsAdmin';
import { CommunityView } from './CommunityView';
import { playSetCompleteCue } from '../utils/audio';

type PortalTab = CoachAdminSection | 'rank_quests' | 'community' | 'security';

interface CoachPortalAppProps {
  state: AppState;
  onUpdateCoachAuth: (creds: CoachCredentials) => void;
  onSaveFocusWorkout: (workout: Omit<FocusWorkoutCard, 'id'> & { id?: string }) => void;
  onDeleteFocusWorkout: (workoutId: string) => void;
  onResetFocusWorkouts: () => void;
  onSaveChallenge: (
    challenge: Omit<
      CoachChallenge,
      'id' | 'createdAt' | 'participantsCount' | 'userJoined' | 'userProgress'
    > & { id?: string; announceInClub?: boolean }
  ) => void;
  onToggleChallengeActive: (challengeId: string) => void;
  onDeleteChallenge: (challengeId: string) => void;
  onSaveWorkout: (
    workout: Omit<CoachWorkout, 'id' | 'isCoachOfficial' | 'updatedAt'> & { id?: string }
  ) => void;
  onDeleteWorkout: (workoutId: string) => void;
  onPreviewWorkout: (tpl: WorkoutTemplate, coverImage?: string) => void;
  onSaveProduct: (product: Omit<CoachProduct, 'id'> & { id?: string }) => void;
  onToggleProductStock: (productId: string) => void;
  onDeleteProduct: (productId: string) => void;
  onUpdateWhatsappPhone: (phone: string) => void;
  onSaveAscensionTrial: (trial: AscensionTrialSpec) => void;
  onResetAscensionTrials: () => void;
  onSaveRankRulesConfig: (rules: RankRulesConfig) => void;
  // Community moderation handlers (operated in verified Coach session)
  onCreatePost: (input: {
    content: string;
    channel: CommunityChannel;
    imageUrl?: string;
    workoutTag?: string;
    pinImmediately?: boolean;
  }) => void;
  onDeletePost: (postId: string) => void;
  onTogglePinPost: (postId: string) => void;
  onToggleLockComments: (postId: string) => void;
  onToggleLikePost: (postId: string) => void;
  onAddComment: (postId: string, content: string) => void;
  onDeleteComment: (postId: string, commentId: string) => void;
  onToggleLikeComment: (postId: string, commentId: string) => void;
  onMuteMember: (memberId: string, duration: MuteDuration, reason?: string) => void;
  onUnmuteMember: (memberId: string) => void;
  onBanMember: (memberId: string, reason?: string, purgeContent?: boolean) => void;
  onUnbanMember: (memberId: string) => void;
  onUpdateCommunitySettings: (patch: Partial<CommunitySettings>) => void;
  onSetCoachAdminFlag: (enabled: boolean) => void;
  onHydrateModerationLogs: (logs: ModerationLogEntry[]) => void;
}

export const CoachPortalApp: React.FC<CoachPortalAppProps> = ({
  state,
  onUpdateCoachAuth,
  onSaveFocusWorkout,
  onDeleteFocusWorkout,
  onResetFocusWorkouts,
  onSaveChallenge,
  onToggleChallengeActive,
  onDeleteChallenge,
  onSaveWorkout,
  onDeleteWorkout,
  onPreviewWorkout,
  onSaveProduct,
  onToggleProductStock,
  onDeleteProduct,
  onUpdateWhatsappPhone,
  onSaveAscensionTrial,
  onResetAscensionTrials,
  onSaveRankRulesConfig,
  onCreatePost,
  onDeletePost,
  onTogglePinPost,
  onToggleLockComments,
  onToggleLikePost,
  onAddComment,
  onDeleteComment,
  onToggleLikeComment,
  onMuteMember,
  onUnmuteMember,
  onBanMember,
  onUnbanMember,
  onUpdateCommunitySettings,
  onSetCoachAdminFlag,
  onHydrateModerationLogs,
}) => {
  const [authenticated, setAuthenticated] = useState<boolean>(() =>
    isSupabaseConfigured ? false : isCoachSessionValid(state.coachAuth)
  );
  const [checkingSession, setCheckingSession] = useState<boolean>(
    () => isSupabaseConfigured && Boolean(getStoredCoachToken())
  );
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [portalTab, setPortalTab] = useState<PortalTab>('categories');

  // Login form state
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Security password update state
  const [curPass, setCurPass] = useState('');
  const [newUsername, setNewUsername] = useState(state.coachAuth.username);
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [secMessage, setSecMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Validate stored server session on mount when Supabase is active
  React.useEffect(() => {
    if (!isSupabaseConfigured) return;
    const token = getStoredCoachToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }
    let cancelled = false;
    coachValidateSessionRemote(token)
      .then((res) => {
        if (cancelled) return;
        if (res.valid) {
          if (res.username) setNewUsername(res.username);
          setAuthenticated(true);
        } else {
          clearCoachToken();
          setAuthenticated(false);
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load private moderation logs when authenticated
  React.useEffect(() => {
    if (!authenticated || !isSupabaseConfigured) return;
    const token = getStoredCoachToken();
    if (!token) return;
    fetchCoachModerationLogs(token).then((logs) => {
      if (logs) onHydrateModerationLogs(logs);
    });
  }, [authenticated, portalTab]);

  // Keep Coach admin flag synced ONLY while authenticated inside the isolated portal
  React.useEffect(() => {
    onSetCoachAdminFlag(authenticated);
    return () => {
      onSetCoachAdminFlag(false);
    };
  }, [authenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (isSupabaseConfigured) {
      setAuthSubmitting(true);
      const res = await coachLoginRemote(loginUser, loginPass);
      setAuthSubmitting(false);
      if (!res.ok || !res.sessionToken) {
        setLoginError('Identifiants incorrects. Accès strictement réservé à Coach ZE.');
        return;
      }
      saveCoachToken(res.sessionToken, rememberDevice);
      if (res.username) setNewUsername(res.username);
      playSetCompleteCue();
      setAuthenticated(true);
      setLoginPass('');
      return;
    }

    if (!verifyCoachCredentials(loginUser, loginPass, state.coachAuth)) {
      setLoginError('Identifiants incorrects. Accès strictement réservé à Coach ZE.');
      return;
    }
    saveCoachSession(state.coachAuth, rememberDevice);
    playSetCompleteCue();
    setAuthenticated(true);
    setLoginPass('');
  };

  const handleLogout = async () => {
    const token = getStoredCoachToken();
    clearCoachToken();
    clearCoachSession();
    onSetCoachAdminFlag(false);
    setAuthenticated(false);
    setLoginPass('');
    if (isSupabaseConfigured && token) {
      await coachLogoutRemote(token);
    }
  };

  const handleUpdateCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 6) {
      setSecMessage({ ok: false, text: 'Le nouveau mot de passe doit contenir au moins 6 caractères.' });
      return;
    }
    if (newPass !== confirmPass) {
      setSecMessage({ ok: false, text: 'La confirmation ne correspond pas.' });
      return;
    }

    if (isSupabaseConfigured) {
      const token = getStoredCoachToken();
      if (!token) {
        setSecMessage({ ok: false, text: 'Session Coach expirée. Reconnecte-toi.' });
        return;
      }
      const res = await coachUpdateCredentialsRemote(token, curPass, newUsername, newPass);
      if (!res.ok || !res.sessionToken) {
        setSecMessage({ ok: false, text: res.error || 'Mot de passe actuel incorrect.' });
        return;
      }
      saveCoachToken(res.sessionToken, rememberDevice);
      setCurPass('');
      setNewPass('');
      setConfirmPass('');
      playSetCompleteCue();
      setSecMessage({ ok: true, text: 'Identifiants mis à jour sur le serveur.' });
      return;
    }

    if (!verifyCoachCredentials(state.coachAuth.username, curPass, state.coachAuth)) {
      setSecMessage({ ok: false, text: 'Mot de passe actuel incorrect.' });
      return;
    }
    const updated = createCoachCredentials(newUsername, newPass);
    onUpdateCoachAuth(updated);
    saveCoachSession(updated, rememberDevice);
    setCurPass('');
    setNewPass('');
    setConfirmPass('');
    playSetCompleteCue();
    setSecMessage({ ok: true, text: 'Identifiants mis à jour avec succès.' });
  };

  const portalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/coach` : '/coach';

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#09090B] text-zinc-400 flex items-center justify-center text-xs font-bold uppercase tracking-widest">
        Vérification de la session Coach...
      </div>
    );
  }

  // =========================================================================
  // GATE 1: ISOLATED LOGIN SCREEN (ONLY VALID CREDENTIALS CAN PASS!)
  // =========================================================================
  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-6 animate-pop-in">
          <div className="flex flex-col items-center text-center space-y-3">
            <BrandLogo size="lg" />
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-black uppercase tracking-wider">
              <Lock className="w-3.5 h-3.5" /> Portail Privé Coach
            </span>
          </div>

          <form
            onSubmit={handleLogin}
            className="rounded-3xl bg-[#111115] border border-zinc-800/90 p-6 space-y-4 shadow-2xl"
          >
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-extrabold uppercase text-white">
                Connexion Administration
              </h1>
              <p className="text-xs text-zinc-400">
                Entre tes identifiants Coach ZE pour accéder à la gestion des séances, défis, boutique et communauté.
              </p>
            </div>

            {loginError && (
              <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-xs font-bold text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <label className="block space-y-1.5 text-xs">
              <span className="font-bold text-zinc-300">Identifiant Coach</span>
              <input
                type="text"
                required
                autoComplete="username"
                value={loginUser}
                onChange={(e) => {
                  setLoginUser(e.target.value);
                  setLoginError(null);
                }}
                placeholder="coach_ze"
                className="w-full px-3.5 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-bold text-zinc-300">Mot de passe</span>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPass}
                  onChange={(e) => {
                    setLoginPass(e.target.value);
                    setLoginError(null);
                  }}
                  placeholder="••••••••••••"
                  className="w-full pl-3.5 pr-11 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                  aria-label={showPass ? 'Masquer' : 'Afficher'}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
              <span>Rester connecté sur cet appareil</span>
            </label>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3.5 rounded-full bg-amber-500 disabled:opacity-50 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 transition shadow-lg shadow-amber-500/20"
            >
              <ShieldCheck className="w-4 h-4" />{' '}
              {authSubmitting ? 'Vérification...' : 'Ouvrir le Portail Coach'}
            </button>
          </form>

          <div className="text-center">
            <button
              onClick={navigateToAthleteApp}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-500 hover:text-zinc-200 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Retour à l’application athlète
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // GATE 2: AUTHENTICATED ISOLATED COACH BACK-OFFICE (/coach)
  // =========================================================================
  const portalTabs: {
    id: PortalTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'categories', label: 'Catégories', icon: Dumbbell },
    { id: 'challenges', label: 'Défis', icon: Trophy },
    { id: 'rank_quests', label: 'Rangs', icon: Swords },
    { id: 'products', label: 'Boutique', icon: ShoppingBag },
    { id: 'community', label: 'Club', icon: MessageSquare },
    { id: 'security', label: 'Accès', icon: KeyRound },
  ];

  const coachStateForCommunity: AppState = {
    ...state,
    isCoachAdminView: true,
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
      {/* Standalone Coach Portal Header */}
      <header className="sticky top-0 z-30 bg-[#0D0D11]/95 backdrop-blur-md border-b border-amber-500/25">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <AthleteAvatar
              name={COACH_NAME}
              avatarUrl={COACH_AVATAR_URL}
              avatarPreset="coach"
              rankCode="S PRIME"
              size="sm"
              pulseRing
            />
            <div className="min-w-0">
              <p className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-400 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Portail Privé
              </p>
              <p className="font-display text-xl font-extrabold uppercase text-white leading-none truncate">
                Studio Coach ZE
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={navigateToAthleteApp}
              className="px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-700 text-[11px] font-extrabold text-zinc-200 hover:text-amber-300 flex items-center gap-1 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> App
            </button>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-[11px] font-extrabold text-rose-300 hover:bg-rose-500/25 flex items-center gap-1 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Quitter
            </button>
          </div>
        </div>

        {/* Clean 6-Section Portal Tab Strip */}
        <div className="max-w-3xl mx-auto px-4 pb-2.5">
          <div className="grid grid-cols-6 gap-1 p-1 rounded-2xl bg-zinc-950 border border-zinc-800/90">
            {portalTabs.map((t) => {
              const Icon = t.icon;
              const active = portalTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setPortalTab(t.id)}
                  className={`py-2 px-1 rounded-xl text-[10px] sm:text-xs font-extrabold flex flex-col sm:flex-row items-center justify-center gap-1 transition ${
                    active
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Isolated Coach Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-5">
        {(portalTab === 'categories' ||
          portalTab === 'challenges' ||
          portalTab === 'products') && (
          <CoachAdminView
            state={state}
            activeSection={portalTab}
            onSaveFocusWorkout={onSaveFocusWorkout}
            onDeleteFocusWorkout={onDeleteFocusWorkout}
            onResetFocusWorkouts={onResetFocusWorkouts}
            onSaveChallenge={onSaveChallenge}
            onToggleChallengeActive={onToggleChallengeActive}
            onDeleteChallenge={onDeleteChallenge}
            onSaveWorkout={onSaveWorkout}
            onDeleteWorkout={onDeleteWorkout}
            onPreviewWorkout={onPreviewWorkout}
            onSaveProduct={onSaveProduct}
            onToggleProductStock={onToggleProductStock}
            onDeleteProduct={onDeleteProduct}
            onUpdateWhatsappPhone={onUpdateWhatsappPhone}
          />
        )}

        {portalTab === 'rank_quests' && (
          <CoachRankQuestsAdmin
            trials={state.ascensionTrials}
            rulesConfig={state.rankRulesConfig}
            onSaveTrial={onSaveAscensionTrial}
            onResetTrials={onResetAscensionTrials}
            onSaveRulesConfig={onSaveRankRulesConfig}
            onPreviewWorkout={onPreviewWorkout}
          />
        )}

        {portalTab === 'community' && (
          <CommunityView
            state={coachStateForCommunity}
            portalCoachMode
            onToggleCoachAdmin={() => {}}
            onCreatePost={onCreatePost}
            onDeletePost={onDeletePost}
            onTogglePinPost={onTogglePinPost}
            onToggleLockComments={onToggleLockComments}
            onToggleLikePost={onToggleLikePost}
            onAddComment={onAddComment}
            onDeleteComment={onDeleteComment}
            onToggleLikeComment={onToggleLikeComment}
            onMuteMember={onMuteMember}
            onUnmuteMember={onUnmuteMember}
            onBanMember={onBanMember}
            onUnbanMember={onUnbanMember}
            onUpdateSettings={onUpdateCommunitySettings}
          />
        )}

        {portalTab === 'security' && (
          <div className="space-y-5 max-w-md mx-auto">
            {/* Direct Portal Link Card */}
            <section className="rounded-3xl bg-[#111115] border border-amber-500/35 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-xl font-extrabold uppercase text-white">
                  Adresse directe du Portail
                </h2>
              </div>
              <p className="text-xs text-zinc-400">
                Garde ce lien privé en favori sur ton téléphone pour ouvrir directement ton espace d’administration.
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-amber-300 truncate">
                  {portalUrl}
                </code>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(portalUrl).catch(() => {});
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 1800);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-xs font-extrabold flex items-center gap-1 shrink-0"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedUrl ? 'Copié' : 'Copier'}
                </button>
              </div>
            </section>

            {/* Change Coach Credentials Form */}
            <form
              onSubmit={handleUpdateCredentials}
              className="rounded-3xl bg-[#111115] border border-zinc-800 p-5 space-y-3.5"
            >
              <h2 className="font-display text-xl font-extrabold uppercase text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                Modifier mes identifiants
              </h2>

              {secMessage && (
                <div
                  className={`p-3 rounded-2xl text-xs font-bold border ${
                    secMessage.ok
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                  }`}
                >
                  {secMessage.text}
                </div>
              )}

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Nouvel identifiant Coach</span>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Mot de passe actuel</span>
                <input
                  type="password"
                  required
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Nouveau mot de passe</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Confirmer le nouveau mot de passe</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white"
                />
              </label>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs uppercase tracking-wider"
              >
                Mettre à jour l’accès Coach
              </button>
            </form>

            <button
              onClick={handleLogout}
              className="w-full py-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" /> Déconnecter le Portail Coach
            </button>
          </div>
        )}
      </main>
    </div>
  );
};

