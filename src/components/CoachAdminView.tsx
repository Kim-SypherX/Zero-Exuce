import React, { useMemo, useRef, useState } from 'react';
import {
  Trophy,
  Dumbbell,
  ShoppingBag,
  Plus,
  Pencil,
  Trash2,
  Play,
  Pause,
  Check,
  X,
  ImagePlus,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Calendar,
  Zap,
  Phone,
  Star,
  Megaphone,
  Search,
  Clock,
  RotateCcw,
} from 'lucide-react';
import {
  AppState,
  BodyFocusKey,
  CoachChallenge,
  CoachChallengeGoalType,
  CoachChallengeTheme,
  CoachProduct,
  CoachWorkout,
  CoachWorkoutFocusZone,
  EquipmentCategory,
  FocusWorkoutCard,
  ProductCategory,
  RoutineExerciseSpec,
  WorkoutTemplate,
} from '../types';
import { BODY_FOCUS_TABS } from '../data/bodyFocusWorkouts';
import { EXERCISES, EXERCISE_MAP, MUSCLE_LABELS } from '../data/exercises';
import { formatFcfa } from '../engine/coachAdminEngine';
import { ExerciseFigureSvg } from './ExerciseFigureSvg';
import { playSetCompleteCue } from '../utils/audio';

export type CoachAdminSection = 'categories' | 'challenges' | 'products';

interface CoachAdminViewProps {
  state: AppState;
  activeSection: CoachAdminSection;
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
}

const CHALLENGE_PRESETS: {
  id: string;
  label: string;
  title: string;
  subtitle: string;
  durationDays: number;
  goalType: CoachChallengeGoalType;
  targetValue: number;
  unitLabel: string;
  stepAmount: number;
  rewardLabel: string;
  rewardXp: number;
  theme: CoachChallengeTheme;
  coverImage: string;
}[] = [
  {
    id: 'preset-noel',
    label: 'Défi Noël',
    title: 'Défi Noël ZERO EXCUSE',
    subtitle: 'Reste discipliné pendant les fêtes : 10 séances validées en 14 jours.',
    durationDays: 14,
    goalType: 'sessions',
    targetValue: 10,
    unitLabel: 'séances',
    stepAmount: 1,
    rewardLabel: '+350 XP & -10% Boutique ZEX',
    rewardXp: 350,
    theme: 'crimson',
    coverImage: '/images/coach/coach-hero.jpg',
  },
  {
    id: 'preset-fin-annee',
    label: 'Fin d’Année',
    title: 'Défi Fin d’Année — Sprint Final',
    subtitle: 'Finis l’année au sommet : 15 séances intenses en 21 jours.',
    durationDays: 21,
    goalType: 'sessions',
    targetValue: 15,
    unitLabel: 'séances',
    stepAmount: 1,
    rewardLabel: '+450 XP & Badge Finisher',
    rewardXp: 450,
    theme: 'amber',
    coverImage: '/images/coach/coach-polo.jpg',
  },
  {
    id: 'preset-abdos',
    label: 'Abdos 1 Mois',
    title: 'Défi Abdos en 1 Mois',
    subtitle: '20 séances abdos & gainage sur 30 jours pour une sangle béton.',
    durationDays: 30,
    goalType: 'sessions',
    targetValue: 20,
    unitLabel: 'séances',
    stepAmount: 1,
    rewardLabel: '+500 XP & Badge Abdos d’Acier',
    rewardXp: 500,
    theme: 'emerald',
    coverImage: '/images/focus/coach-abs-2.jpg',
  },
  {
    id: 'preset-pompes',
    label: '1 000 Pompes',
    title: 'Opération 1 000 Pompes',
    subtitle: 'Cumule 1 000 pompes propres en 14 jours, à ton rythme.',
    durationDays: 14,
    goalType: 'reps',
    targetValue: 1000,
    unitLabel: 'pompes',
    stepAmount: 50,
    rewardLabel: '+300 XP & Aura Force',
    rewardXp: 300,
    theme: 'sky',
    coverImage: '/images/focus/coach-chest-1.jpg',
  },
  {
    id: 'preset-30j',
    label: 'Transfo 30J',
    title: 'Transformation 30 Jours',
    subtitle: '24 jours d’action sur 30 — discipline totale, zéro excuse.',
    durationDays: 30,
    goalType: 'days',
    targetValue: 24,
    unitLabel: 'jours',
    stepAmount: 1,
    rewardLabel: '+600 XP & +2 Boucliers Série',
    rewardXp: 600,
    theme: 'amber',
    coverImage: '/images/coach/coach-outdoor.jpg',
  },
];

const COACH_COVER_GALLERY = [
  { label: 'Abdos 1', url: '/images/focus/coach-abs-1.jpg' },
  { label: 'Abdos 2', url: '/images/focus/coach-abs-2.jpg' },
  { label: 'Pecs', url: '/images/focus/coach-chest-1.jpg' },
  { label: 'Bras', url: '/images/focus/coach-bicep-curl.jpg' },
  { label: 'Jambes', url: '/images/focus/coach-leg-1.jpg' },
  { label: 'Dos', url: '/images/focus/coach-shoulder-3.jpg' },
  { label: 'Coach Hybride', url: '/images/coach/coach-hero.jpg' },
  { label: 'Coach Street', url: '/images/coach/coach-outdoor.jpg' },
];

const SHOP_IMAGE_GALLERY = [
  { label: 'Pack Duo', url: '/images/shop/pack-duo-whey-creatine.jpg' },
  { label: 'Whey', url: '/images/shop/whey-proteine.jpg' },
  { label: 'Créatine', url: '/images/shop/creatine-micronisee.jpg' },
  { label: 'T-Shirt', url: '/images/coach/coach-tee.jpg' },
  { label: 'Polo', url: '/images/coach/coach-polo.jpg' },
  { label: 'Débardeur', url: '/images/coach/coach-outdoor.jpg' },
];

const DEFAULT_THUMB_BY_FOCUS: Record<BodyFocusKey, string> = {
  abs: '/images/focus/coach-abs-1.jpg',
  arm: '/images/focus/coach-bicep-curl.jpg',
  chest: '/images/focus/coach-chest-1.jpg',
  leg: '/images/focus/coach-leg-1.jpg',
  butt: '/images/focus/focus-lunge.jpg',
  back_shoulder: '/images/focus/coach-shoulder-3.jpg',
};

const LEVEL_LABELS: Record<1 | 2 | 3, 'Débutant' | 'Intermédiaire' | 'Avancé'> = {
  1: 'Débutant',
  2: 'Intermédiaire',
  3: 'Avancé',
};

const GOAL_TYPE_META: Record<
  CoachChallengeGoalType,
  { label: string; defaultUnit: string; defaultStep: number }
> = {
  sessions: { label: 'Séances', defaultUnit: 'séances', defaultStep: 1 },
  days: { label: 'Jours actifs', defaultUnit: 'jours', defaultStep: 1 },
  reps: { label: 'Répétitions', defaultUnit: 'reps', defaultStep: 50 },
  minutes: { label: 'Minutes', defaultUnit: 'min', defaultStep: 20 },
};

const THEME_OPTIONS: { id: CoachChallengeTheme; label: string; dot: string }[] = [
  { id: 'amber', label: 'Or', dot: 'bg-amber-400' },
  { id: 'crimson', label: 'Cramoisi', dot: 'bg-rose-500' },
  { id: 'emerald', label: 'Émeraude', dot: 'bg-emerald-400' },
  { id: 'sky', label: 'Cobalt', dot: 'bg-sky-400' },
];

function estimateWorkoutMinutes(exercises: RoutineExerciseSpec[]): number {
  if (exercises.length === 0) return 5;
  const totalSec = exercises.reduce((acc, spec) => {
    const ex = EXERCISE_MAP[spec.exerciseId];
    const isTimed = spec.mode ? spec.mode === 'timed' : ex?.loadType === 'timed';
    const workSec = isTimed ? spec.repsMin : Math.max(25, spec.repsMin * 2.5);
    return acc + spec.sets * (workSec + spec.restSec);
  }, 60);
  return Math.max(5, Math.round(totalSec / 60));
}

function formatSecLabel(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s === 0 ? `${m}min` : `${m}m${String(s).padStart(2, '0')}`;
}

function compressUploadedImage(file: File, maxW: number, onDone: (dataUrl: string) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result !== 'string') return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / Math.max(1, img.width));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        onDone(reader.result as string);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      onDone(canvas.toDataURL('image/jpeg', 0.84));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

export const CoachAdminView: React.FC<CoachAdminViewProps> = ({
  state,
  activeSection,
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
}) => {
  const [toast, setToast] = useState<string | null>(null);
  const [selectedFocusCat, setSelectedFocusCat] = useState<BodyFocusKey>('chest');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  // --- UNIFIED WORKOUT EDITOR STATE (Handles BOTH Focus Corps categories & Coach Special Workouts) ---
  const [wkModalOpen, setWkModalOpen] = useState(false);
  const [wkTargetKind, setWkTargetKind] = useState<'focus' | 'special'>('focus');
  const [wkEditId, setWkEditId] = useState<string | undefined>(undefined);
  const [wkName, setWkName] = useState('');
  const [wkSubtitle, setWkSubtitle] = useState('');
  const [wkFocusKey, setWkFocusKey] = useState<BodyFocusKey>('chest');
  const [wkEnv, setWkEnv] = useState<EquipmentCategory>('home');
  const [wkLevel, setWkLevel] = useState<1 | 2 | 3>(1);
  const [wkEstimatedMin, setWkEstimatedMin] = useState<number>(15);
  const [wkKcal, setWkKcal] = useState<number>(180);
  const [wkCover, setWkCover] = useState('/images/focus/coach-chest-1.jpg');
  const [wkNote, setWkNote] = useState('');
  const [wkExercises, setWkExercises] = useState<RoutineExerciseSpec[]>([]);
  const [wkExSearch, setWkExSearch] = useState('');
  const [wkExPattern, setWkExPattern] = useState<'all' | 'core' | 'push' | 'pull' | 'legs'>('all');
  const wkPhotoRef = useRef<HTMLInputElement | null>(null);

  // --- CHALLENGE EDITOR STATE ---
  const [chModalOpen, setChModalOpen] = useState(false);
  const [chEditId, setChEditId] = useState<string | undefined>(undefined);
  const [chTitle, setChTitle] = useState('');
  const [chSubtitle, setChSubtitle] = useState('');
  const [chDuration, setChDuration] = useState(30);
  const [chGoalType, setChGoalType] = useState<CoachChallengeGoalType>('sessions');
  const [chTarget, setChTarget] = useState(20);
  const [chUnit, setChUnit] = useState('séances');
  const [chStep, setChStep] = useState(1);
  const [chReward, setChReward] = useState('+500 XP & Badge Finisher');
  const [chXp, setChXp] = useState(400);
  const [chTheme, setChTheme] = useState<CoachChallengeTheme>('amber');
  const [chCover, setChCover] = useState('/images/coach/coach-hero.jpg');
  const [chLinkedWorkoutId, setChLinkedWorkoutId] = useState<string>('');
  const [chAnnounce, setChAnnounce] = useState(true);
  const chPhotoRef = useRef<HTMLInputElement | null>(null);

  // --- PRODUCT EDITOR STATE ---
  const [whatsappInput, setWhatsappInput] = useState(state.shopWhatsappPhone);
  React.useEffect(() => {
    setWhatsappInput(state.shopWhatsappPhone);
  }, [state.shopWhatsappPhone]);
  const [prModalOpen, setPrModalOpen] = useState(false);
  const [prEditId, setPrEditId] = useState<string | undefined>(undefined);
  const [prName, setPrName] = useState('');
  const [prCategory, setPrCategory] = useState<ProductCategory>('nutrition');
  const [prPrice, setPrPrice] = useState('17500');
  const [prCompare, setPrCompare] = useState('');
  const [prFormat, setPrFormat] = useState('');
  const [prBadge, setPrBadge] = useState('');
  const [prHighlights, setPrHighlights] = useState('');
  const [prTip, setPrTip] = useState('');
  const [prImage, setPrImage] = useState('/images/shop/whey-proteine.jpg');
  const [prInStock, setPrInStock] = useState(true);
  const [prFeatured, setPrFeatured] = useState(false);
  const prPhotoRef = useRef<HTMLInputElement | null>(null);

  const focusWorkoutsInCat = useMemo(
    () =>
      state.focusWorkouts
        .filter((w) => w.focusKey === selectedFocusCat)
        .sort((a, b) => a.level - b.level),
    [state.focusWorkouts, selectedFocusCat]
  );

  const filteredExercisePicker = useMemo(() => {
    const q = wkExSearch.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (wkExPattern !== 'all' && ex.pattern !== wkExPattern) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        MUSCLE_LABELS[ex.primaryMuscle].toLowerCase().includes(q)
      );
    });
  }, [wkExSearch, wkExPattern]);

  const openFocusWorkoutEditor = (existing?: FocusWorkoutCard, defaultCat?: BodyFocusKey) => {
    const cat = existing?.focusKey ?? defaultCat ?? selectedFocusCat;
    const initialExercises = existing
      ? existing.exercises.map((e) => ({ ...e }))
      : [
          { exerciseId: 'jumping_jacks', sets: 1, repsMin: 30, repsMax: 30, restSec: 20, mode: 'timed' as const },
          { exerciseId: 'plank_hold', sets: 2, repsMin: 40, repsMax: 40, restSec: 30, mode: 'timed' as const },
        ];
    setWkTargetKind('focus');
    setWkEditId(existing?.id);
    setWkFocusKey(cat);
    setWkName(
      existing?.name ??
        `${BODY_FOCUS_TABS.find((t) => t.key === cat)?.label ?? 'Focus'} Personnalisé`
    );
    setWkSubtitle(existing?.subtitle ?? 'Programme personnalisé par Coach ZE');
    setWkEnv(existing?.environment ?? 'home');
    setWkLevel(existing?.level ?? 2);
    setWkEstimatedMin(existing?.estimatedMin ?? estimateWorkoutMinutes(initialExercises));
    setWkKcal(existing?.kcalEstimate ?? 180);
    setWkCover(existing?.thumbnail ?? DEFAULT_THUMB_BY_FOCUS[cat]);
    setWkNote('');
    setWkExercises(initialExercises);
    setWkExSearch('');
    setWkExPattern(
      cat === 'abs'
        ? 'core'
        : cat === 'leg' || cat === 'butt'
        ? 'legs'
        : cat === 'back_shoulder'
        ? 'pull'
        : 'push'
    );
    setWkModalOpen(true);
  };

  const openSpecialWorkoutEditor = (existing?: CoachWorkout) => {
    const catMap: Record<CoachWorkoutFocusZone, BodyFocusKey> = {
      abs: 'abs',
      arms: 'arm',
      chest: 'chest',
      legs: 'leg',
      glutes: 'butt',
      back: 'back_shoulder',
      full: 'chest',
    };
    const initialExercises = existing
      ? existing.exercises.map((e) => ({ ...e }))
      : [
          { exerciseId: 'plank_hold', sets: 3, repsMin: 45, repsMax: 45, restSec: 45, mode: 'timed' as const },
          { exerciseId: 'russian_twist', sets: 3, repsMin: 20, repsMax: 20, restSec: 45, mode: 'reps' as const },
        ];
    setWkTargetKind('special');
    setWkEditId(existing?.id);
    setWkFocusKey(existing ? catMap[existing.focusZone] : 'abs');
    setWkName(existing?.name ?? '');
    setWkSubtitle(existing?.subtitle ?? '');
    setWkEnv(existing?.environment ?? 'home');
    setWkLevel(existing?.level ?? 2);
    setWkEstimatedMin(existing?.estimatedMin ?? estimateWorkoutMinutes(initialExercises));
    setWkKcal(210);
    setWkCover(existing?.coverImage ?? '/images/focus/coach-abs-2.jpg');
    setWkNote(existing?.coachNote ?? '');
    setWkExercises(initialExercises);
    setWkExSearch('');
    setWkExPattern('all');
    setWkModalOpen(true);
  };

  const handleAddExercise = (exId: string) => {
    const ex = EXERCISE_MAP[exId];
    if (!ex) return;
    const isTimed = ex.loadType === 'timed';
    const nextSpec: RoutineExerciseSpec = {
      exerciseId: exId,
      sets: 2,
      repsMin: isTimed ? 35 : 12,
      repsMax: isTimed ? 35 : 12,
      restSec: ex.defaultRestSec ? Math.min(90, ex.defaultRestSec) : 30,
      mode: isTimed ? 'timed' : 'reps',
    };
    setWkExercises((prev) => {
      const next = [...prev, nextSpec];
      setWkEstimatedMin(estimateWorkoutMinutes(next));
      return next;
    });
  };

  const handleUpdateWorkoutEx = (idx: number, patch: Partial<RoutineExerciseSpec>) => {
    setWkExercises((prev) => {
      const next = prev.map((item, i) => (i === idx ? { ...item, ...patch } : item));
      return next;
    });
  };

  const handleRemoveWorkoutEx = (idx: number) => {
    setWkExercises((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setWkEstimatedMin(estimateWorkoutMinutes(next));
      return next;
    });
  };

  const handleMoveWorkoutEx = (idx: number, dir: -1 | 1) => {
    setWkExercises((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleSubmitWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wkName.trim() || wkExercises.length === 0) return;

    const focusLabel = BODY_FOCUS_TABS.find((t) => t.key === wkFocusKey)?.label ?? 'Focus';

    if (wkTargetKind === 'focus') {
      onSaveFocusWorkout({
        id: wkEditId,
        focusKey: wkFocusKey,
        level: wkLevel,
        levelLabel: LEVEL_LABELS[wkLevel],
        name: wkName.trim(),
        subtitle: wkSubtitle.trim() || `${wkEstimatedMin} min • ${wkExercises.length} exercices`,
        focus: focusLabel,
        estimatedMin: Math.max(3, wkEstimatedMin),
        kcalEstimate: Math.max(40, wkKcal),
        environment: wkEnv,
        thumbnail: wkCover,
        exercises: wkExercises,
      });
      setSelectedFocusCat(wkFocusKey);
      playSetCompleteCue();
      setWkModalOpen(false);
      showToast(
        wkEditId
          ? `Séance « ${wkName.trim()} » mise à jour !`
          : `Séance ajoutée dans ${focusLabel} !`
      );
    } else {
      const zoneMap: Record<BodyFocusKey, CoachWorkoutFocusZone> = {
        abs: 'abs',
        arm: 'arms',
        chest: 'chest',
        leg: 'legs',
        butt: 'glutes',
        back_shoulder: 'back',
      };
      onSaveWorkout({
        id: wkEditId,
        name: wkName.trim(),
        subtitle: `${wkEstimatedMin} min • ${wkExercises.length} exercices`,
        focus: focusLabel,
        focusZone: zoneMap[wkFocusKey],
        estimatedMin: Math.max(3, wkEstimatedMin),
        environment: wkEnv,
        level: wkLevel,
        coverImage: wkCover,
        coachNote: wkNote.trim() || undefined,
        isFeatured: true,
        exercises: wkExercises,
      });
      playSetCompleteCue();
      setWkModalOpen(false);
      showToast(wkEditId ? 'Séance spéciale modifiée !' : 'Séance spéciale publiée !');
    }
  };

  const openChallengeModal = (presetOrExisting?: Partial<CoachChallenge>, isEdit = false) => {
    setChEditId(isEdit ? presetOrExisting?.id : undefined);
    setChTitle(presetOrExisting?.title ?? '');
    setChSubtitle(presetOrExisting?.subtitle ?? '');
    setChDuration(presetOrExisting?.durationDays ?? 30);
    setChGoalType(presetOrExisting?.goalType ?? 'sessions');
    setChTarget(presetOrExisting?.targetValue ?? 20);
    setChUnit(presetOrExisting?.unitLabel ?? 'séances');
    setChStep(presetOrExisting?.stepAmount ?? 1);
    setChReward(presetOrExisting?.rewardLabel ?? '+400 XP & Badge Coach');
    setChXp(presetOrExisting?.rewardXp ?? 400);
    setChTheme(presetOrExisting?.theme ?? 'amber');
    setChCover(presetOrExisting?.coverImage ?? '/images/coach/coach-hero.jpg');
    setChLinkedWorkoutId(presetOrExisting?.linkedWorkoutId ?? '');
    setChAnnounce(!isEdit);
    setChModalOpen(true);
  };

  const handleSubmitChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chTitle.trim()) return;
    onSaveChallenge({
      id: chEditId,
      title: chTitle.trim(),
      subtitle:
        chSubtitle.trim() ||
        `${chTarget.toLocaleString('fr-FR')} ${chUnit} à valider en ${chDuration} jours.`,
      theme: chTheme,
      durationDays: Math.max(1, chDuration),
      goalType: chGoalType,
      targetValue: Math.max(1, chTarget),
      unitLabel: chUnit.trim() || 'séances',
      stepAmount: Math.max(1, chStep),
      rewardLabel: chReward.trim() || `+${chXp} XP`,
      rewardXp: Math.max(50, chXp),
      coverImage: chCover,
      linkedWorkoutId: chLinkedWorkoutId || undefined,
      isActive: true,
      announceInClub: !chEditId && chAnnounce,
    });
    playSetCompleteCue();
    setChModalOpen(false);
    showToast(
      chEditId
        ? 'Défi mis à jour !'
        : chAnnounce
        ? 'Défi lancé et annoncé dans le Club !'
        : 'Défi lancé dans l’Arène !'
    );
  };

  const openProductModal = (existing?: CoachProduct) => {
    setPrEditId(existing?.id);
    setPrName(existing?.name ?? '');
    setPrCategory(existing?.category ?? 'nutrition');
    setPrPrice(existing ? String(existing.priceFcfa) : '17500');
    setPrCompare(existing?.compareAtFcfa ? String(existing.compareAtFcfa) : '');
    setPrFormat(existing?.formatLabel ?? '');
    setPrBadge(existing?.badge ?? '');
    setPrHighlights(existing?.highlights.join('\n') ?? '');
    setPrTip(existing?.coachTip ?? '');
    setPrImage(existing?.imageUrl ?? '/images/shop/whey-proteine.jpg');
    setPrInStock(existing ? existing.inStock : true);
    setPrFeatured(Boolean(existing?.featured));
    setPrModalOpen(true);
  };

  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Math.max(0, parseInt(prPrice.replace(/\s/g, ''), 10) || 0);
    const compareNum = parseInt(prCompare.replace(/\s/g, ''), 10) || undefined;
    if (!prName.trim() || priceNum <= 0) return;

    const highlights = prHighlights
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    onSaveProduct({
      id: prEditId,
      name: prName.trim(),
      category: prCategory,
      priceFcfa: priceNum,
      compareAtFcfa: compareNum && compareNum > priceNum ? compareNum : undefined,
      badge: prBadge.trim() || undefined,
      formatLabel: prFormat.trim() || 'Format standard',
      highlights: highlights.length > 0 ? highlights : ['Sélection officielle Coach ZE'],
      coachTip: prTip.trim() || 'Recommandé par Coach ZE pour optimiser tes résultats.',
      imageUrl: prImage,
      inStock: prInStock,
      featured: prFeatured,
    });
    playSetCompleteCue();
    setPrModalOpen(false);
    showToast(prEditId ? 'Produit mis à jour !' : 'Produit ajouté à la Boutique !');
  };

  const selectedCatLabel =
    BODY_FOCUS_TABS.find((t) => t.key === selectedFocusCat)?.label ?? 'Catégorie';

  return (
    <div className="space-y-5 pb-8">
      {/* Live Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-amber-500 text-zinc-950 font-extrabold text-xs shadow-2xl flex items-center gap-1.5 animate-pop-in max-w-[90vw] truncate">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}

      {/* ================================================================== */}
      {/* SECTION 1: FOCUS CORPS (ABDOS, BRAS, PECS, JAMBES...) & SÉANCES    */}
      {/* ================================================================== */}
      {activeSection === 'categories' && (
        <div className="space-y-6">
          {/* Focus Corps Category Picker */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                  Focus Corps — Catégories
                </h2>
                <p className="text-[11px] text-zinc-400">
                  Personnalise les exercices, le temps, les séries et le repos de chaque niveau.
                </p>
              </div>
              <button
                onClick={() => {
                  onResetFocusWorkouts();
                  showToast('Catégories réinitialisées par défaut');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-zinc-400 hover:text-white flex items-center gap-1 shrink-0"
                title="Réinitialiser les catégories par défaut"
              >
                <RotateCcw className="w-3 h-3" /> Défaut
              </button>
            </div>

            {/* Category Tabs matching Member App 1:1 */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {BODY_FOCUS_TABS.map((cat) => {
                const active = selectedFocusCat === cat.key;
                const count = state.focusWorkouts.filter((w) => w.focusKey === cat.key).length;
                return (
                  <button
                    key={cat.key}
                    onClick={() => setSelectedFocusCat(cat.key)}
                    className={`px-3.5 py-2 rounded-full text-xs font-extrabold border shrink-0 transition flex items-center gap-1.5 ${
                      active
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-[#121216] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full leading-none font-black ${
                        active ? 'bg-zinc-950/20 text-zinc-950' : 'bg-zinc-900 text-zinc-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                {selectedCatLabel} ({focusWorkoutsInCat.length})
              </span>
              <button
                onClick={() => openFocusWorkoutEditor(undefined, selectedFocusCat)}
                className="px-3.5 py-1.5 rounded-full bg-amber-500 text-zinc-950 text-xs font-extrabold flex items-center gap-1 active:scale-95 transition"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> Ajouter dans {selectedCatLabel}
              </button>
            </div>

            {/* Category Workouts Cards */}
            <div className="space-y-2.5">
              {focusWorkoutsInCat.length === 0 ? (
                <div className="rounded-3xl bg-[#111115] border border-zinc-800 p-6 text-center text-xs text-zinc-400">
                  Aucune séance dans {selectedCatLabel}. Ajoute-en une ci-dessus.
                </div>
              ) : (
                focusWorkoutsInCat.map((fw) => (
                  <div
                    key={fw.id}
                    className="rounded-3xl bg-[#111115] border border-zinc-800/90 p-3.5 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={fw.thumbnail}
                        alt={fw.name}
                        className="w-16 h-16 rounded-2xl object-cover object-top shrink-0 border border-zinc-800"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-white truncate">
                            {fw.name}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-2">
                          <span className="flex items-center gap-1 text-amber-300 font-bold">
                            <Clock className="w-3 h-3" /> {fw.estimatedMin} min
                          </span>
                          <span>•</span>
                          <span>{fw.exercises.length} exercices</span>
                        </p>
                        <div className="flex items-center gap-0.5 mt-1">
                          {[1, 2, 3].map((lvl) => (
                            <Zap
                              key={lvl}
                              className={`w-3 h-3 ${
                                lvl <= fw.level
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-zinc-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Preview chips of included exercises */}
                    <div className="flex flex-wrap gap-1">
                      {fw.exercises.slice(0, 6).map((spec, i) => {
                        const ex = EXERCISE_MAP[spec.exerciseId];
                        if (!ex) return null;
                        const isTimed = spec.mode ? spec.mode === 'timed' : ex.loadType === 'timed';
                        return (
                          <span
                            key={`${spec.exerciseId}-${i}`}
                            className="px-2 py-0.5 rounded-lg bg-zinc-950 border border-zinc-800/90 text-[10px] font-semibold text-zinc-300"
                          >
                            {ex.name}{' '}
                            <strong className="text-amber-400">
                              {isTimed
                                ? formatSecLabel(spec.repsMin)
                                : `${spec.sets > 1 ? `${spec.sets}×` : '×'}${spec.repsMin}`}
                            </strong>
                          </span>
                        );
                      })}
                      {fw.exercises.length > 6 && (
                        <span className="px-2 py-0.5 rounded-lg bg-zinc-950 text-[10px] font-bold text-zinc-500">
                          +{fw.exercises.length - 6} autres
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-zinc-800/75">
                      <button
                        onClick={() => openFocusWorkoutEditor(fw)}
                        className="flex-1 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95 transition"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Modifier exercices & temps
                      </button>
                      <button
                        onClick={() => onPreviewWorkout(fw, fw.thumbnail)}
                        className="px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-200 hover:text-amber-300 text-xs font-extrabold flex items-center gap-1"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" /> Tester
                      </button>
                      <button
                        onClick={() => {
                          onDeleteFocusWorkout(fw.id);
                          showToast(`« ${fw.name} » retirée de ${selectedCatLabel}`);
                        }}
                        className="w-9 h-9 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-500 hover:text-rose-400 flex items-center justify-center shrink-0"
                        aria-label="Supprimer cette séance"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Divider + Special Coach Workouts */}
          <section className="space-y-3 pt-2 border-t border-zinc-800/80">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-extrabold uppercase text-white">
                  Séances Spéciales Coach
                </h2>
                <p className="text-[11px] text-zinc-400">
                  Mises en avant juste au-dessus de Focus Corps.
                </p>
              </div>
              <button
                onClick={() => openSpecialWorkoutEditor()}
                className="px-3 py-1.5 rounded-full bg-zinc-900 border border-amber-500/45 text-amber-300 text-xs font-extrabold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Spéciale
              </button>
            </div>

            <div className="space-y-2.5">
              {state.coachWorkouts.map((wk) => (
                <div
                  key={wk.id}
                  className="rounded-3xl bg-[#111115] border border-zinc-800/90 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={wk.coverImage}
                      alt={wk.name}
                      className="w-12 h-12 rounded-xl object-cover object-top shrink-0 border border-zinc-800"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white truncate">{wk.name}</p>
                      <p className="text-[11px] text-zinc-400">
                        {wk.estimatedMin} min • {wk.exercises.length} exercices
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => openSpecialWorkoutEditor(wk)}
                      className="w-8 h-8 rounded-xl bg-zinc-950 border border-zinc-800 text-amber-400 flex items-center justify-center"
                      aria-label="Modifier"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        onDeleteWorkout(wk.id);
                        showToast('Séance spéciale supprimée');
                      }}
                      className="w-8 h-8 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-500 hover:text-rose-400 flex items-center justify-center"
                      aria-label="Supprimer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ================================================================== */}
      {/* SECTION 2: LANCER & GÉRER LES DÉFIS DU COACH                       */}
      {/* ================================================================== */}
      {activeSection === 'challenges' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                Modèles prêts en 1 clic
              </p>
              <button
                onClick={() => openChallengeModal(undefined, false)}
                className="px-3 py-1.5 rounded-full bg-amber-500 text-zinc-950 text-xs font-extrabold flex items-center gap-1 active:scale-95 transition"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> Sur mesure
              </button>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {CHALLENGE_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  onClick={() => openChallengeModal(pr, false)}
                  className="px-3.5 py-2 rounded-2xl bg-[#111115] border border-zinc-800 hover:border-amber-500/50 text-left shrink-0 transition"
                >
                  <p className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-amber-400" />
                    {pr.label}
                  </p>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    {pr.durationDays}j • {pr.targetValue} {pr.unitLabel}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {state.coachChallenges.map((ch) => (
              <div
                key={ch.id}
                className={`rounded-3xl bg-[#111115] border p-3.5 space-y-3 transition ${
                  ch.isActive ? 'border-zinc-800/90' : 'border-zinc-800/50 opacity-70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <img
                    src={ch.coverImage || '/images/coach/coach-hero.jpg'}
                    alt={ch.title}
                    className="w-14 h-14 rounded-2xl object-cover object-top shrink-0 border border-zinc-800"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                          ch.isActive
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {ch.isActive ? 'En ligne' : 'En pause'}
                      </span>
                      <span className="text-[10px] font-bold text-zinc-500">
                        {ch.participantsCount} inscrits
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-white truncate mt-1">
                      {ch.title}
                    </h3>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {ch.durationDays} jours • Objectif : {ch.targetValue.toLocaleString('fr-FR')}{' '}
                      {ch.unitLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-zinc-800/75">
                  <button
                    onClick={() => {
                      onToggleChallengeActive(ch.id);
                      showToast(ch.isActive ? 'Défi mis en pause' : 'Défi activé en ligne');
                    }}
                    className="flex-1 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-extrabold text-zinc-300 hover:text-white flex items-center justify-center gap-1.5"
                  >
                    {ch.isActive ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-amber-400" /> Mettre en pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-emerald-400" /> Réactiver
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => openChallengeModal(ch, true)}
                    className="px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-extrabold text-amber-400 flex items-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Modifier
                  </button>
                  <button
                    onClick={() => {
                      onDeleteChallenge(ch.id);
                      showToast('Défi supprimé');
                    }}
                    className="w-9 h-9 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-500 hover:text-rose-400 flex items-center justify-center shrink-0"
                    aria-label="Supprimer le défi"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* SECTION 3: GÉRER LA BOUTIQUE ZEX NUTRITION & WHATSAPP              */}
      {/* ================================================================== */}
      {activeSection === 'products' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onUpdateWhatsappPhone(whatsappInput.trim());
              showToast('Numéro WhatsApp Boutique enregistré');
            }}
            className="rounded-3xl bg-[#111115] border border-zinc-800 p-4 space-y-2.5"
          >
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              WhatsApp réception commandes
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={whatsappInput}
                onChange={(e) => setWhatsappInput(e.target.value)}
                placeholder="+226 70 96 17 10"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-extrabold uppercase shrink-0"
              >
                OK
              </button>
            </div>
          </form>

          <div className="flex items-center justify-between">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
              Catalogue ({state.shopProducts.length})
            </p>
            <button
              onClick={() => openProductModal()}
              className="px-3.5 py-2 rounded-full bg-amber-500 text-zinc-950 text-xs font-extrabold flex items-center gap-1 active:scale-95 transition"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" /> Ajouter produit
            </button>
          </div>

          <div className="space-y-2.5">
            {state.shopProducts.map((p) => (
              <div
                key={p.id}
                className="rounded-3xl bg-[#111115] border border-zinc-800/90 p-3.5 space-y-3"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    className="w-14 h-14 rounded-2xl object-cover bg-white shrink-0 border border-zinc-800"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {p.featured && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black uppercase flex items-center gap-0.5">
                          <Star className="w-2.5 h-2.5 fill-amber-400" /> Vedette
                        </span>
                      )}
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                          p.inStock
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {p.inStock ? 'En stock' : 'Rupture'}
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-white truncate mt-0.5">
                      {p.name}
                    </p>
                    <p className="text-xs font-extrabold text-amber-400">
                      {formatFcfa(p.priceFcfa)}
                      {p.compareAtFcfa && (
                        <span className="text-[10px] text-zinc-500 line-through ml-1.5">
                          {formatFcfa(p.compareAtFcfa)}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-zinc-800/75">
                  <button
                    onClick={() => {
                      onToggleProductStock(p.id);
                      showToast(p.inStock ? 'Passé en rupture' : 'Remis en stock');
                    }}
                    className="flex-1 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-extrabold text-zinc-300"
                  >
                    {p.inStock ? 'Marquer rupture' : 'Remettre en stock'}
                  </button>
                  <button
                    onClick={() => openProductModal(p)}
                    className="px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-extrabold text-amber-400 flex items-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Modifier
                  </button>
                  <button
                    onClick={() => {
                      onDeleteProduct(p.id);
                      showToast('Produit supprimé');
                    }}
                    className="w-9 h-9 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-500 hover:text-rose-400 flex items-center justify-center shrink-0"
                    aria-label="Supprimer le produit"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: ÉDITEUR COMPLET DE SÉANCE (EXERCICES, TEMPS, REPOS, ORDRE)  */}
      {/* ================================================================== */}
      {wkModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setWkModalOpen(false)}
        >
          <form
            onSubmit={handleSubmitWorkout}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[93vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 overflow-hidden animate-pop-in"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
                  <Dumbbell className="w-5 h-5 text-amber-400" />
                  {wkEditId ? 'Personnaliser la séance' : 'Nouvelle séance'}
                </h3>
                <p className="text-[11px] text-amber-400 font-bold">
                  {wkEstimatedMin} min • {wkExercises.length} exercices
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWkModalOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-900 text-zinc-400 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1">
              {/* 1. Title, Category, Level, Duration */}
              <div className="space-y-2.5">
                <input
                  type="text"
                  required
                  value={wkName}
                  onChange={(e) => setWkName(e.target.value)}
                  placeholder="Nom de la séance (ex: Pecs Débutant)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
                />

                {/* Category pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {BODY_FOCUS_TABS.map((cat) => (
                    <button
                      type="button"
                      key={cat.key}
                      onClick={() => setWkFocusKey(cat.key)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border shrink-0 transition ${
                        wkFocusKey === cat.key
                          ? 'bg-amber-500 text-zinc-950 border-amber-400'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Duration (min) + Level + Environment */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-zinc-400 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-amber-400" /> Durée
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setWkEstimatedMin((m) => Math.max(3, m - 1))}
                        className="w-6 h-6 rounded-lg bg-zinc-900 text-zinc-300 font-black text-xs"
                      >
                        -
                      </button>
                      <span className="text-xs font-extrabold text-white min-w-[42px] text-center">
                        {wkEstimatedMin} min
                      </span>
                      <button
                        type="button"
                        onClick={() => setWkEstimatedMin((m) => Math.min(120, m + 1))}
                        className="w-6 h-6 rounded-lg bg-zinc-900 text-amber-400 font-black text-xs"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => setWkEstimatedMin(estimateWorkoutMinutes(wkExercises))}
                        className="text-[10px] font-bold text-amber-400 underline ml-0.5"
                        title="Calculer automatiquement"
                      >
                        Auto
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1 bg-zinc-950 border border-zinc-800 rounded-xl p-1">
                    {([1, 2, 3] as const).map((lvl) => (
                      <button
                        type="button"
                        key={lvl}
                        onClick={() => setWkLevel(lvl)}
                        className={`rounded-lg py-1 text-[10px] font-extrabold transition ${
                          wkLevel === lvl ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400'
                        }`}
                      >
                        {lvl === 1 ? 'Déb.' : lvl === 2 ? 'Inter.' : 'Avancé'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={wkEnv}
                    onChange={(e) => setWkEnv(e.target.value as EquipmentCategory)}
                    className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-bold text-white"
                  >
                    <option value="home">Maison (sans matériel)</option>
                    <option value="street">Street Workout</option>
                    <option value="gym">Salle de sport</option>
                    <option value="dumbbells">Haltères</option>
                  </select>
                  <input
                    type="text"
                    value={wkTargetKind === 'focus' ? wkSubtitle : wkNote}
                    onChange={(e) =>
                      wkTargetKind === 'focus'
                        ? setWkSubtitle(e.target.value)
                        : setWkNote(e.target.value)
                    }
                    placeholder="Sous-titre / conseil Coach..."
                    className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                  />
                </div>

                {/* Cover Gallery */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  <input
                    ref={wkPhotoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) compressUploadedImage(f, 720, setWkCover);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => wkPhotoRef.current?.click()}
                    className="w-11 h-11 rounded-xl bg-zinc-950 border border-dashed border-zinc-700 text-zinc-400 flex items-center justify-center shrink-0"
                    title="Importer une photo"
                  >
                    <ImagePlus className="w-4 h-4" />
                  </button>
                  {COACH_COVER_GALLERY.map((g) => (
                    <button
                      type="button"
                      key={g.url}
                      onClick={() => setWkCover(g.url)}
                      className={`w-11 h-11 rounded-xl overflow-hidden shrink-0 border-2 ${
                        wkCover === g.url ? 'border-amber-400' : 'border-transparent opacity-60'
                      }`}
                    >
                      <img src={g.url} alt={g.label} className="w-full h-full object-cover object-top" />
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. EXERCISES LIST INSIDE THIS WORKOUT (ADD, REMOVE, REORDER, REPS/TIME, REST) */}
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                  Exercices de la séance ({wkExercises.length})
                </p>

                {wkExercises.length === 0 ? (
                  <p className="text-xs text-zinc-500 p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                    Ajoute au moins 1 exercice depuis la bibliothèque ci-dessous.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {wkExercises.map((spec, idx) => {
                      const ex = EXERCISE_MAP[spec.exerciseId];
                      const isTimed = spec.mode ? spec.mode === 'timed' : ex?.loadType === 'timed';
                      return (
                        <div
                          key={`${spec.exerciseId}-${idx}`}
                          className="p-2.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-11 h-11 rounded-xl bg-[#141418] border border-zinc-800/80 flex items-center justify-center overflow-hidden shrink-0">
                              <ExerciseFigureSvg
                                exerciseId={spec.exerciseId}
                                size="sm"
                                animated={false}
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-extrabold text-white truncate">
                                {idx + 1}. {ex?.name ?? spec.exerciseId}
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextMode = isTimed ? 'reps' : 'timed';
                                  const nextVal = nextMode === 'timed' ? 35 : 12;
                                  handleUpdateWorkoutEx(idx, {
                                    mode: nextMode,
                                    repsMin: nextVal,
                                    repsMax: nextVal,
                                  });
                                }}
                                className={`mt-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase border transition ${
                                  isTimed
                                    ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                                    : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                                }`}
                                title="Basculer entre Temps (secondes) et Répétitions"
                              >
                                {isTimed ? 'Mode Chrono (s) ⇄' : 'Mode Reps ⇄'}
                              </button>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleMoveWorkoutEx(idx, -1)}
                                disabled={idx === 0}
                                className="w-7 h-7 rounded-lg bg-zinc-900 disabled:opacity-30 text-zinc-400 flex items-center justify-center"
                                aria-label="Monter"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveWorkoutEx(idx, 1)}
                                disabled={idx === wkExercises.length - 1}
                                className="w-7 h-7 rounded-lg bg-zinc-900 disabled:opacity-30 text-zinc-400 flex items-center justify-center"
                                aria-label="Descendre"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveWorkoutEx(idx)}
                                className="w-7 h-7 rounded-lg bg-zinc-900 text-rose-400 hover:bg-rose-500/15 flex items-center justify-center"
                                aria-label="Retirer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                            <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-zinc-900">
                              <span className="text-zinc-400 font-bold">Séries</span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateWorkoutEx(idx, {
                                      sets: Math.max(1, spec.sets - 1),
                                    })
                                  }
                                  className="px-1 text-zinc-300 font-black"
                                >
                                  -
                                </button>
                                <span className="font-extrabold text-white">{spec.sets}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateWorkoutEx(idx, {
                                      sets: Math.min(8, spec.sets + 1),
                                    })
                                  }
                                  className="px-1 text-amber-400 font-black"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-zinc-900">
                              <span className="text-zinc-400 font-bold">
                                {isTimed ? 'Temps' : 'Reps'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const step = isTimed ? 5 : 2;
                                    const next = Math.max(isTimed ? 10 : 4, spec.repsMin - step);
                                    handleUpdateWorkoutEx(idx, { repsMin: next, repsMax: next });
                                  }}
                                  className="px-1 text-zinc-300 font-black"
                                >
                                  -
                                </button>
                                <span className="font-extrabold text-white">
                                  {isTimed ? formatSecLabel(spec.repsMin) : spec.repsMin}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const step = isTimed ? 5 : 2;
                                    const next = Math.min(300, spec.repsMin + step);
                                    handleUpdateWorkoutEx(idx, { repsMin: next, repsMax: next });
                                  }}
                                  className="px-1 text-amber-400 font-black"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-zinc-900">
                              <span className="text-zinc-400 font-bold">Repos</span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateWorkoutEx(idx, {
                                      restSec: Math.max(10, spec.restSec - 5),
                                    })
                                  }
                                  className="px-1 text-zinc-300 font-black"
                                >
                                  -
                                </button>
                                <span className="font-extrabold text-white">{spec.restSec}s</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateWorkoutEx(idx, {
                                      restSec: Math.min(180, spec.restSec + 5),
                                    })
                                  }
                                  className="px-1 text-amber-400 font-black"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. ADD EXERCISES FROM 49-EXERCISE ANIMATED CATALOG */}
              <div className="space-y-2 pt-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                  Ajouter un exercice à cette séance
                </p>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={wkExSearch}
                    onChange={(e) => setWkExSearch(e.target.value)}
                    placeholder="Rechercher (pompes, gainage, squat, tractions...)"
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: 'all', label: 'Tous' },
                      { id: 'core', label: 'Abdos' },
                      { id: 'push', label: 'Pecs / Bras' },
                      { id: 'pull', label: 'Dos / Biceps' },
                      { id: 'legs', label: 'Jambes / Fessiers' },
                    ] as const
                  ).map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setWkExPattern(p.id)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border shrink-0 ${
                        wkExPattern === p.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                  {filteredExercisePicker.map((ex) => (
                    <button
                      type="button"
                      key={ex.id}
                      onClick={() => handleAddExercise(ex.id)}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800/80 hover:border-amber-500/50 flex items-center justify-between gap-2 text-xs text-left"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-zinc-200 truncate">{ex.name}</p>
                        <p className="text-[10px] text-zinc-500">
                          {MUSCLE_LABELS[ex.primaryMuscle]} •{' '}
                          {ex.loadType === 'timed' ? 'Chrono' : 'Répétitions'}
                        </p>
                      </div>
                      <span className="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-400 text-[10px] font-extrabold shrink-0 flex items-center gap-0.5">
                        <Plus className="w-3 h-3" /> Ajouter
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-zinc-800 shrink-0">
              <button
                type="submit"
                disabled={!wkName.trim() || wkExercises.length === 0}
                className="w-full py-3.5 rounded-full bg-amber-500 disabled:opacity-40 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider active:scale-95 transition"
              >
                {wkEditId ? 'Enregistrer les modifications' : 'Publier dans la catégorie'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: CRÉER / MODIFIER UN DÉFI                                    */}
      {/* ================================================================== */}
      {chModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setChModalOpen(false)}
        >
          <form
            onSubmit={handleSubmitChallenge}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 overflow-hidden animate-pop-in"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between shrink-0">
              <h3 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                {chEditId ? 'Modifier le défi' : 'Lancer un défi'}
              </h3>
              <button
                type="button"
                onClick={() => setChModalOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-900 text-zinc-400 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 overflow-y-auto flex-1">
              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Nom du défi</span>
                <input
                  type="text"
                  required
                  value={chTitle}
                  onChange={(e) => setChTitle(e.target.value)}
                  placeholder="Ex: Défi Noël, Défi Abdos en 1 Mois..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Description courte</span>
                <input
                  type="text"
                  value={chSubtitle}
                  onChange={(e) => setChSubtitle(e.target.value)}
                  placeholder="Ex: 20 séances abdos en 30 jours, zéro excuse !"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-amber-400" /> Durée (jours)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={chDuration}
                    onChange={(e) => setChDuration(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-bold text-white"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-400">Type d’objectif</span>
                  <select
                    value={chGoalType}
                    onChange={(e) => {
                      const next = e.target.value as CoachChallengeGoalType;
                      setChGoalType(next);
                      setChUnit(GOAL_TYPE_META[next].defaultUnit);
                      setChStep(GOAL_TYPE_META[next].defaultStep);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-bold text-white"
                  >
                    {(Object.keys(GOAL_TYPE_META) as CoachChallengeGoalType[]).map((k) => (
                      <option key={k} value={k}>
                        {GOAL_TYPE_META[k].label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-400">Objectif</span>
                  <input
                    type="number"
                    min={1}
                    value={chTarget}
                    onChange={(e) => setChTarget(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-bold text-white"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-400">Unité</span>
                  <input
                    type="text"
                    value={chUnit}
                    onChange={(e) => setChUnit(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-bold text-white"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-400">Bonus XP</span>
                  <input
                    type="number"
                    step={50}
                    min={50}
                    value={chXp}
                    onChange={(e) => setChXp(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-bold text-amber-400"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Récompense affichée</span>
                <input
                  type="text"
                  value={chReward}
                  onChange={(e) => setChReward(e.target.value)}
                  placeholder="Ex: +500 XP & -10% Boutique ZEX"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Séance liée (optionnel)</span>
                <select
                  value={chLinkedWorkoutId}
                  onChange={(e) => setChLinkedWorkoutId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                >
                  <option value="">Aucune séance imposée</option>
                  {state.coachWorkouts.map((w) => (
                    <option key={w.id} value={w.id}>
                      Spécial Coach : {w.name}
                    </option>
                  ))}
                  {state.focusWorkouts.map((w) => (
                    <option key={w.id} value={w.id}>
                      Focus Corps : {w.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-400">Couleur & Photo</span>
                  <div className="flex items-center gap-1.5">
                    {THEME_OPTIONS.map((t) => (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => setChTheme(t.id)}
                        className={`w-6 h-6 rounded-full ${t.dot} transition ${
                          chTheme === t.id ? 'ring-2 ring-white scale-110' : 'opacity-60'
                        }`}
                        title={t.label}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                  <input
                    ref={chPhotoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) compressUploadedImage(f, 720, setChCover);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => chPhotoRef.current?.click()}
                    className="w-12 h-12 rounded-xl bg-zinc-950 border border-dashed border-zinc-700 text-zinc-400 hover:text-amber-400 flex items-center justify-center shrink-0"
                  >
                    <ImagePlus className="w-4 h-4" />
                  </button>
                  {COACH_COVER_GALLERY.map((g) => (
                    <button
                      type="button"
                      key={g.url}
                      onClick={() => setChCover(g.url)}
                      className={`w-12 h-12 rounded-xl overflow-hidden shrink-0 border-2 transition ${
                        chCover === g.url ? 'border-amber-400 scale-105' : 'border-transparent opacity-65'
                      }`}
                    >
                      <img src={g.url} alt={g.label} className="w-full h-full object-cover object-top" />
                    </button>
                  ))}
                </div>
              </div>

              {!chEditId && (
                <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/35 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={chAnnounce}
                    onChange={(e) => setChAnnounce(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                    <Megaphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    Publier et épingler l’annonce dans le Club
                  </span>
                </label>
              )}
            </div>

            <div className="p-4 border-t border-zinc-800 shrink-0">
              <button
                type="submit"
                className="w-full py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider active:scale-95 transition"
              >
                {chEditId ? 'Enregistrer les modifications' : 'Lancer ce défi maintenant'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: AJOUTER / MODIFIER UN PRODUIT BOUTIQUE                      */}
      {/* ================================================================== */}
      {prModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPrModalOpen(false)}
        >
          <form
            onSubmit={handleSubmitProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 overflow-hidden animate-pop-in"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between shrink-0">
              <h3 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-amber-400" />
                {prEditId ? 'Modifier le produit' : 'Nouveau produit'}
              </h3>
              <button
                type="button"
                onClick={() => setPrModalOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-900 text-zinc-400 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 overflow-y-auto flex-1">
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-zinc-400">Visuel produit</span>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  <input
                    ref={prPhotoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) compressUploadedImage(f, 720, setPrImage);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => prPhotoRef.current?.click()}
                    className="w-12 h-12 rounded-xl bg-zinc-950 border border-dashed border-zinc-700 text-zinc-400 hover:text-amber-400 flex items-center justify-center shrink-0"
                  >
                    <ImagePlus className="w-4 h-4" />
                  </button>
                  {SHOP_IMAGE_GALLERY.map((g) => (
                    <button
                      type="button"
                      key={g.url}
                      onClick={() => setPrImage(g.url)}
                      className={`w-12 h-12 rounded-xl overflow-hidden shrink-0 border-2 bg-white ${
                        prImage === g.url ? 'border-amber-400 scale-105' : 'border-transparent opacity-65'
                      }`}
                    >
                      <img src={g.url} alt={g.label} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Nom du produit</span>
                <input
                  type="text"
                  required
                  value={prName}
                  onChange={(e) => setPrName(e.target.value)}
                  placeholder="Ex: Pack Duo Whey + Créatine"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-bold text-white"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-400">Prix (F CFA)</span>
                  <input
                    type="number"
                    required
                    min={500}
                    step={500}
                    value={prPrice}
                    onChange={(e) => setPrPrice(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-bold text-amber-400"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-400">Ancien prix (promo)</span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={prCompare}
                    onChange={(e) => setPrCompare(e.target.value)}
                    placeholder="Optionnel"
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-300"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-400">Catégorie</span>
                  <select
                    value={prCategory}
                    onChange={(e) => setPrCategory(e.target.value as ProductCategory)}
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-bold text-white"
                  >
                    <option value="packs">Packs Promo</option>
                    <option value="nutrition">ZEX Nutrition</option>
                    <option value="apparel">Tenues</option>
                    <option value="accessories">Accessoires</option>
                  </select>
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-zinc-400">Badge court</span>
                  <input
                    type="text"
                    value={prBadge}
                    onChange={(e) => setPrBadge(e.target.value)}
                    placeholder="Ex: Économise 5 000 F"
                    className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Format / Doses</span>
                <input
                  type="text"
                  value={prFormat}
                  onChange={(e) => setPrFormat(e.target.value)}
                  placeholder="Ex: 900g • 29 doses • Chocolat"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Points clés (1 par ligne)</span>
                <textarea
                  rows={2}
                  value={prHighlights}
                  onChange={(e) => setPrHighlights(e.target.value)}
                  placeholder="24g protéines par dose&#10;Digestion rapide"
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white resize-none"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-zinc-400">Conseil du Coach</span>
                <input
                  type="text"
                  value={prTip}
                  onChange={(e) => setPrTip(e.target.value)}
                  placeholder="Comment l’utiliser efficacement..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
                />
              </label>

              <div className="flex items-center gap-3 pt-1">
                <label className="flex-1 flex items-center gap-2 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer text-xs font-bold text-zinc-300">
                  <input
                    type="checkbox"
                    checked={prInStock}
                    onChange={(e) => setPrInStock(e.target.checked)}
                    className="accent-emerald-500 w-4 h-4"
                  />
                  En stock
                </label>
                <label className="flex-1 flex items-center gap-2 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 cursor-pointer text-xs font-bold text-zinc-300">
                  <input
                    type="checkbox"
                    checked={prFeatured}
                    onChange={(e) => setPrFeatured(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  Mettre en vedette
                </label>
              </div>
            </div>

            <div className="p-4 border-t border-zinc-800 shrink-0">
              <button
                type="submit"
                className="w-full py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                {prEditId ? 'Enregistrer' : 'Publier dans la Boutique'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
