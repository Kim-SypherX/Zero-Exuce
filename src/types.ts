export type MuscleGroup =
  | 'chest'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'lats'
  | 'upper_back'
  | 'lower_back'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves';

export type EquipmentCategory = 'gym' | 'dumbbells' | 'street' | 'home';

export type ExerciseLoadType = 'weighted' | 'bodyweight' | 'bodyweight_plus' | 'timed';

export type MovementPattern = 'push' | 'pull' | 'legs' | 'core';

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: EquipmentCategory[];
  loadType: ExerciseLoadType;
  pattern: MovementPattern;
  defaultRestSec: number;
  defaultIncrementKg: number;
  instructions: string[];
  coachMistake: string;
  coachTip: string;
  bodyweightEquivalentId?: string;
  dumbbellEquivalentId?: string;
  rankKey?: 'bench' | 'squat' | 'deadlift' | 'pullup' | 'dip' | 'ohp';
}

export interface SetLog {
  id: string;
  weightKg: number; // for bodyweight_plus this is added load; for bodyweight 0
  reps: number; // seconds if loadType === 'timed'
  rpe?: number; // 6..10
  completed: boolean;
  isWarmup?: boolean;
  isPR?: boolean;
  prTypes?: ('weight' | '1rm' | 'reps' | 'volume')[];
}

export interface ActiveExerciseLog {
  id: string;
  exerciseId: string;
  originalExerciseId?: string; // if swapped for today only
  targetSets: number;
  targetRepsMin: number;
  targetRepsMax: number;
  restSec: number;
  mode?: 'reps' | 'timed';
  sets: SetLog[];
}

export type ExcuseType = '20min' | 'tired' | 'no_gym' | 'lazy' | 'crowded';

export interface WorkoutStepTelemetry {
  stepIndex: number;
  exerciseId: string;
  isTimed: boolean;
  targetRepsOrSec: number;
  elapsedSec: number;
  minExpectedSec: number;
  skipped: boolean;
  rushed: boolean;
  backgroundSec: number;
}

export type IntegrityStatus =
  | 'verified_fast'
  | 'verified'
  | 'too_fast_suspect'
  | 'incomplete'
  | 'clock_tamper';

export interface WorkoutIntegrityReport {
  plannedMin: number;
  actualSec: number;
  actualMin: number;
  monotonicSec: number;
  clockDriftSec: number;
  totalBackgroundSec: number;
  completedSteps: number;
  totalSteps: number;
  skippedSteps: number;
  rushedSteps: number;
  earlyTapBlocks: number;
  score: number; // 0..100
  status: IntegrityStatus;
  verdictLabel: string;
  reasons: string[];
  eligibleForSpeedBonus: boolean;
}

export interface RedemptionQuest {
  id: string;
  lostRankCode: RankCode;
  lostRankMinDays: number;
  droppedToCode: RankCode;
  title: string;
  description: string;
  targetSessions: number; // 2 or 3 verified sessions
  completedSessions: number;
  completedDates: string[];
  durationDays: number; // 2 or 3 days window
  createdAt: string;
  expiresAt: string;
  completed: boolean;
  failed?: boolean;
}

export interface AscensionTrialSpec {
  id: string;
  fromCode: RankCode;
  toCode: RankCode;
  isMajorGate: boolean; // true for E PRIME->B, B PRIME->A, A PRIME->S, S+->S PRIME
  title: string;
  codename: string; // e.g. "Épreuve de l'Étincelle", "Boss Chasseur", "Épreuve du Monarque"
  difficultyLabel: string; // Always strictly harder than current rank!
  briefing: string;
  timeLimitMin: number; // Must finish Boss Workout within this ceiling
  minIntegrityScore: number; // Anti-cheat integrity floor (85..95)
  requiredCleanSessions: number; // Extra clean verified sessions required during current rank
  requiredFastSessions: number; // Fast verified sessions required (higher ranks)
  rewardXp: number;
  rewardTitle: string;
  coverImage: string;
  bossWorkout: WorkoutTemplate;
}

export interface RankRulesConfig {
  // Weekly missed sessions before dropping 1 rank tier
  missedSessionsDemotionThreshold: number; // default 3
  // Redemption Quest ("Quête de Rattrapage") for E & B ranks
  redemptionLowSessions: number; // default 2
  redemptionLowDays: number; // default 2
  // Redemption Quest ("Quête de Rattrapage") for A & S ranks
  redemptionHighSessions: number; // default 3
  redemptionHighDays: number; // default 3
  // Redemption Quest validation rules
  redemptionMinIntegrity: number; // default 75
  redemptionRequireZeroSkips: boolean; // default true
  redemptionTitleTemplate: string; // supports {rank}
  redemptionDescTemplate: string; // supports {rank}, {sessions}, {days}, {integrity}
  // Weekly Speed Mastery Bonus ("Bonus Vitesse")
  speedBonusSessionsPerWeek: number; // default 4
  speedBonusDaysReduction: number; // default 1.5
  speedMinRatioPct: number; // default 50 (anti-cheat floor %)
  speedMaxRatioPct: number; // default 85 (fast ceiling %)
}

export interface AscensionTrialResult {
  trialId: string;
  toCode: RankCode;
  passed: boolean;
  actualMin: number;
  timeLimitMin: number;
  integrityScore: number;
  minIntegrityScore: number;
  skippedSteps: number;
  failureReasons: string[];
}

export interface RankDisciplineState {
  currentWeekKey: string; // YYYY-Www (Monday-based ISO week)
  missedConsecutiveThisWeek: number; // 0..3+
  missedDatesThisWeek: string[];
  lastEvaluatedDate: string; // YYYY-MM-DD
  demotedThisWeek: boolean;
  speedBonusDaysTotal: number; // cumulative +1.5j boosts
  fastVerifiedDatesThisWeek: string[]; // distinct YYYY-MM-DD (max 1/day, need 4/week)
  speedBonusClaimedThisWeek: boolean;
  activeRedemptionQuest: RedemptionQuest | null;
  // Rank Ascension Trials ("Épreuves d'Ascension")
  clearedTrialTargets: RankCode[]; // Boss workouts defeated (can be cleared early!)
  unlockedRankCodes: RankCode[]; // Ranks officially conquered (days + trial objectives)
  cleanSessionsSinceLastRank: number;
  fastSessionsSinceLastRank: number;
  trialAttemptsByTarget: Record<string, number>;
  lastDemotionBanner?: {
    fromCode: RankCode;
    toCode: RankCode;
    missedCount: number;
    at: string;
  } | null;
}

export interface ActiveWorkout {
  id: string;
  name: string;
  programId?: string;
  templateId?: string;
  estimatedMin?: number;
  startedAt: string;
  excuseMode?: ExcuseType;
  readinessAtStart?: number;
  ascensionTrialTarget?: RankCode;
  ascensionTrialTitle?: string;
  ascensionTimeLimitMin?: number;
  ascensionMinIntegrity?: number;
  exercises: ActiveExerciseLog[];
  telemetry?: {
    monotonicSec: number;
    clockDriftSec: number;
    totalBackgroundSec: number;
    earlyTapBlocks: number;
    steps: WorkoutStepTelemetry[];
  };
}

export interface CompletedWorkout {
  id: string;
  name: string;
  programId?: string;
  templateId?: string;
  estimatedMin?: number;
  startedAt: string;
  finishedAt: string;
  durationMin: number;
  excuseMode?: ExcuseType;
  totalVolumeKg: number;
  totalSets: number;
  prsCount: number;
  xpEarned: number;
  microWins: string[];
  exercises: ActiveExerciseLog[];
  integrity?: WorkoutIntegrityReport;
  ascensionResult?: AscensionTrialResult;
}

export interface RoutineExerciseSpec {
  exerciseId: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSec: number;
  mode?: 'reps' | 'timed';
}

export type BodyFocusKey = 'abs' | 'arm' | 'chest' | 'leg' | 'butt' | 'back_shoulder';

export interface FocusWorkoutCard extends WorkoutTemplate {
  focusKey: BodyFocusKey;
  level: 1 | 2 | 3;
  levelLabel: 'Débutant' | 'Intermédiaire' | 'Avancé';
  thumbnail: string;
  kcalEstimate: number;
}

export interface CoachCredentials {
  username: string;
  passwordHash: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  subtitle: string;
  focus: string;
  estimatedMin: number;
  environment: EquipmentCategory;
  exercises: RoutineExerciseSpec[];
  isCustom?: boolean;
}

export interface ProgramMesocycle {
  id: string;
  name: string;
  tagline: string;
  environment: EquipmentCategory | 'hybrid';
  daysPerWeek: number;
  weeksTotal: number;
  level: 'Tous niveaux' | 'Débutant+' | 'Intermédiaire' | 'Avancé';
  coverImage: string;
  coachNote: string;
  templates: WorkoutTemplate[];
}

export interface DailyReadiness {
  date: string; // YYYY-MM-DD
  sleep: number; // 1..5
  energy: number; // 1..5
  soreness: number; // 1..5 (5 = fresh / no soreness, 1 = wrecked)
  score: number; // 0..100
}

export interface BodyMeasurement {
  id: string;
  date: string;
  weightKg: number;
  armsCm?: number;
  chestCm?: number;
  waistCm?: number;
  thighsCm?: number;
}

export interface ProgressPhoto {
  id: string;
  date: string;
  label: string;
  dataUrl: string;
  weightKg?: number;
}

export interface NutritionDay {
  date: string;
  proteinG: number;
  proteinGoalG: number;
  waterL: number;
  waterGoalL: number;
  mealsLogged: string[];
}

export interface RestDayLog {
  date: string;
  xpEarned: number;
  note: string;
}

export interface CommunityRaid {
  id: string;
  title: string;
  bossName: string;
  subtitle: string;
  targetKg: number;
  baseCommunityKg: number;
  endsInDays: number;
  rewardBadge: string;
  participantsCount: number;
  topContributors: { name: string; kg: number; rank: string; isUser?: boolean }[];
}

export type RankLetter = 'E' | 'B' | 'A' | 'S';
export type RankLevel = 1 | 2 | 3;
export type RankCode =
  | 'E' | 'E+' | 'E PRIME'
  | 'B' | 'B+' | 'B PRIME'
  | 'A' | 'A+' | 'A PRIME'
  | 'S' | 'S+' | 'S PRIME';

export interface SquadMember {
  id: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  avatarPreset: string;
  consecutiveDays: number;
  weeklySessions: number;
  respects: number;
  cheeredByUser?: boolean;
  statusNote: string;
  isUser?: boolean;
  isCoach?: boolean;
  isMuted?: boolean;
  mutedUntil?: string | null; // ISO timestamp or 'permanent'
  muteReason?: string;
  isBanned?: boolean;
  banReason?: string;
  bannedAt?: string;
}

export type CommunityChannel = 'general' | 'wins' | 'technique' | 'coach';

export interface CommunityComment {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  authorAvatarPreset: string;
  authorRankCode: RankCode;
  isCoach?: boolean;
  content: string;
  createdAt: string;
  likes: number;
  likedByUser?: boolean;
}

export interface CommunityPost {
  id: string;
  channel: CommunityChannel;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  authorAvatarPreset: string;
  authorRankCode: RankCode;
  isCoach?: boolean;
  content: string;
  imageUrl?: string;
  workoutTag?: string;
  createdAt: string;
  isPinned?: boolean;
  commentsLocked?: boolean;
  likes: number;
  likedByUser?: boolean;
  comments: CommunityComment[];
}

export type ModerationActionType =
  | 'mute'
  | 'unmute'
  | 'ban'
  | 'unban'
  | 'delete_post'
  | 'delete_comment'
  | 'pin_post'
  | 'unpin_post'
  | 'lock_comments'
  | 'unlock_comments'
  | 'settings_update';

export interface ModerationLogEntry {
  id: string;
  action: ModerationActionType;
  targetName: string;
  reason?: string;
  detail?: string;
  createdAt: string;
  byCoachName: string;
}

export interface CommunitySettings {
  coachOnlyMode: boolean;
  allowCommentsGlobally: boolean;
  slowModeSec: number; // 0 = off, 30 = 30s between messages
}

export type ProductCategory = 'nutrition' | 'packs' | 'apparel' | 'accessories';

export interface CoachProduct {
  id: string;
  name: string;
  category: ProductCategory;
  priceFcfa: number;
  compareAtFcfa?: number;
  badge?: string;
  formatLabel: string;
  highlights: string[];
  coachTip: string;
  imageUrl: string;
  inStock: boolean;
  featured?: boolean;
  rankDiscount?: { minRank: RankLetter; percent: number };
}

export type CoachChallengeTheme = 'amber' | 'crimson' | 'emerald' | 'sky';
export type CoachChallengeGoalType = 'sessions' | 'days' | 'reps' | 'minutes';

export interface CoachChallenge {
  id: string;
  title: string;
  subtitle: string;
  theme: CoachChallengeTheme;
  durationDays: number;
  goalType: CoachChallengeGoalType;
  targetValue: number;
  unitLabel: string;
  stepAmount: number;
  rewardLabel: string;
  rewardXp: number;
  coverImage?: string;
  linkedWorkoutId?: string;
  createdAt: string;
  isActive: boolean;
  participantsCount: number;
  userJoined: boolean;
  userProgress: number;
  userCompleted?: boolean;
}

export type CoachWorkoutFocusZone =
  | 'full'
  | 'abs'
  | 'chest'
  | 'arms'
  | 'legs'
  | 'glutes'
  | 'back';

export interface CoachWorkout extends WorkoutTemplate {
  coverImage: string;
  level: 1 | 2 | 3;
  focusZone: CoachWorkoutFocusZone;
  coachNote?: string;
  isFeatured?: boolean;
  isCoachOfficial: true;
  updatedAt: string;
}

export interface RankUpBannerEvent {
  id: string;
  memberId: string;
  name: string;
  handle: string;
  avatarUrl?: string;
  avatarPreset: string;
  fromCode: RankCode;
  toCode: RankCode;
  toLetter: RankLetter;
  toLevel: RankLevel;
  streakDays: number;
  promotedAt: string;
  expiresAt: string;
  cheers: number;
  cheeredByUser?: boolean;
  isUser?: boolean;
}

export interface FriendQuestParticipant {
  id: string;
  name: string;
  avatarUrl?: string;
  avatarPreset: string;
  rankCode: RankCode;
  contribution: number;
  isUser?: boolean;
  nudged?: boolean;
}

export interface FriendQuest {
  id: string;
  title: string;
  type: 'pushups' | 'sessions' | 'tonnage' | 'minutes';
  target: number;
  unit: string;
  stepAmount: number;
  deadlineHours: number;
  rewardXp: number;
  rewardLabel: string;
  participants: FriendQuestParticipant[];
  completed?: boolean;
}

export interface DailyFlashChallenge {
  date: string;
  id: string;
  title: string;
  targetLabel: string;
  bonusXp: number;
  completed: boolean;
}

export interface FriendDuel {
  id: string;
  opponentName: string;
  opponentRank: string;
  opponentRankCode?: RankCode;
  opponentAvatarUrl?: string;
  opponentAvatarPreset?: string;
  stake?: string;
  metric: 'consistency' | 'progression' | 'volume' | 'streak';
  metricLabel: string;
  userScore: number;
  opponentScore: number;
  unit: string;
  daysLeft: number;
}

export type FitnessGoal = 'muscle' | 'shred' | 'athletic';

export interface UserProfile {
  name: string;
  handle: string;
  avatarUrl?: string;
  avatarPreset?: string;
  goal?: FitnessGoal;
  bodyweightKg: number;
  weeklyGoal: number; // 3..6
  environment: 'hybrid' | EquipmentCategory;
  activeProgramId: string;
  currentMesocycleWeek: number; // 1..4
  streakShields: number;
  rankDays?: number; // Persistent Aura rank progression days (supports 0.5 increments, starts at 0 -> E)
  bonusStreakDays?: number;
  highestRankCode?: RankCode;
  xp: number;
  joinedAt: string;
  isMuted?: boolean;
  mutedUntil?: string | null;
  muteReason?: string;
  isBanned?: boolean;
  banReason?: string;
  bannedAt?: string;
}

export interface AppState {
  profile: UserProfile;
  pinnedNotes: Record<string, string>; // exerciseId -> persistent technical note
  workouts: CompletedWorkout[];
  activeWorkout: ActiveWorkout | null;
  customTemplates: WorkoutTemplate[];
  readinessByDate: Record<string, DailyReadiness>;
  nutritionByDate: Record<string, NutritionDay>;
  restDays: RestDayLog[];
  measurements: BodyMeasurement[];
  progressPhotos: ProgressPhoto[];
  duels: FriendDuel[];
  squad: SquadMember[];
  rankUpFeed: RankUpBannerEvent[];
  friendQuests: FriendQuest[];
  dailyFlashByDate: Record<string, DailyFlashChallenge>;
  communityPosts: CommunityPost[];
  moderationLog: ModerationLogEntry[];
  communitySettings: CommunitySettings;
  isCoachAdminView: boolean;
  shopProducts: CoachProduct[];
  shopWhatsappPhone: string;
  coachChallenges: CoachChallenge[];
  coachWorkouts: CoachWorkout[];
  focusWorkouts: FocusWorkoutCard[];
  ascensionTrials: AscensionTrialSpec[];
  rankRulesConfig: RankRulesConfig;
  coachAuth: CoachCredentials;
  rankDiscipline: RankDisciplineState;
  hasCompletedOnboarding: boolean;
  hasCreatedAccount: boolean;
}

export type NavTab = 'home' | 'programs' | 'body' | 'community' | 'profile';

