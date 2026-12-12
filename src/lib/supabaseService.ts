import {
  AscensionTrialSpec,
  BodyFocusKey,
  CoachChallenge,
  CoachChallengeGoalType,
  CoachChallengeTheme,
  CoachProduct,
  CoachWorkout,
  CoachWorkoutFocusZone,
  CommunityChannel,
  CommunityComment,
  CommunityPost,
  CommunitySettings,
  EquipmentCategory,
  FocusWorkoutCard,
  ModerationActionType,
  ModerationLogEntry,
  ProductCategory,
  RankLetter,
  RankLevel,
  RankRulesConfig,
  RankUpBannerEvent,
  RoutineExerciseSpec,
  SquadMember,
  UserProfile,
} from '../types';
import { MuteDuration, USER_SELF_ID } from '../engine/communityEngine';
import { normalizeRankCode } from '../engine/trainingEngine';
import { mergeAscensionTrials } from '../engine/ascensionQuests';
import { mergeRankRulesConfig } from '../engine/rankMechanics';
import { isSupabaseConfigured, supabase } from './supabase';

const MEMBER_IDENTITY_KEY = 'zero_excuse_member_identity_v1';
const COACH_TOKEN_KEY = 'zero_excuse_coach_token_v1';

export interface MemberIdentity {
  memberId: string;
  memberToken: string;
}

export function getStoredMemberIdentity(): MemberIdentity | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(MEMBER_IDENTITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MemberIdentity>;
    if (parsed.memberId && parsed.memberToken) {
      return { memberId: parsed.memberId, memberToken: parsed.memberToken };
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveMemberIdentity(identity: MemberIdentity): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MEMBER_IDENTITY_KEY, JSON.stringify(identity));
  } catch {
    // ignore
  }
}

export function clearMemberIdentity(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(MEMBER_IDENTITY_KEY);
  } catch {
    // ignore
  }
}

export function getStoredCoachToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return (
      window.sessionStorage.getItem(COACH_TOKEN_KEY) ??
      window.localStorage.getItem(COACH_TOKEN_KEY)
    );
  } catch {
    return null;
  }
}

export function saveCoachToken(token: string, rememberDevice = true): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(COACH_TOKEN_KEY, token);
    if (rememberDevice) {
      window.localStorage.setItem(COACH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(COACH_TOKEN_KEY);
    }
  } catch {
    // ignore
  }
}

export function clearCoachToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(COACH_TOKEN_KEY);
    window.localStorage.removeItem(COACH_TOKEN_KEY);
  } catch {
    // ignore
  }
}

// ============================================================================
// STORAGE MEDIA UPLOAD (Converts local canvas JPEG dataURL -> Supabase CDN URL)
// ============================================================================
export async function uploadMediaIfDataUrl(
  folder: 'avatars' | 'posts' | 'products' | 'covers',
  urlOrDataUrl?: string
): Promise<string | undefined> {
  if (!urlOrDataUrl) return undefined;
  if (!urlOrDataUrl.startsWith('data:image/') || !supabase) {
    return urlOrDataUrl;
  }
  try {
    const res = await fetch(urlOrDataUrl);
    const blob = await res.blob();
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from('media').upload(path, blob, {
      contentType: blob.type || 'image/jpeg',
      upsert: false,
    });
    if (error) return urlOrDataUrl;
    const { data } = supabase.storage.from('media').getPublicUrl(path);
    return data.publicUrl || urlOrDataUrl;
  } catch {
    return urlOrDataUrl;
  }
}

// ============================================================================
// FETCH FULL SHARED CLUB SNAPSHOT FROM SUPABASE
// ============================================================================
export interface SharedClubSnapshot {
  squad: SquadMember[];
  selfRestriction?: {
    isMuted: boolean;
    mutedUntil: string | null;
    muteReason?: string;
    isBanned: boolean;
    banReason?: string;
    bannedAt?: string;
  };
  focusWorkouts: FocusWorkoutCard[];
  coachWorkouts: CoachWorkout[];
  coachChallenges: CoachChallenge[];
  shopProducts: CoachProduct[];
  communityPosts: CommunityPost[];
  rankUpFeed: RankUpBannerEvent[];
  communitySettings: CommunitySettings;
  shopWhatsappPhone: string;
  rankRulesConfig?: RankRulesConfig;
  ascensionTrials?: AscensionTrialSpec[];
}

export async function fetchSharedClubSnapshot(
  currentMemberId?: string
): Promise<SharedClubSnapshot | null> {
  if (!supabase || !isSupabaseConfigured) return null;

  try {
    const [
      settingsRes,
      membersRes,
      focusRes,
      coachWkRes,
      challengesRes,
      partRes,
      productsRes,
      postsRes,
      commentsRes,
      rankUpsRes,
    ] = await Promise.all([
      supabase.from('club_settings').select('*').eq('id', 'global').maybeSingle(),
      supabase.from('members').select('*').order('consecutive_days', { ascending: false }),
      supabase.from('focus_workouts').select('*').order('sort_order', { ascending: true }),
      supabase.from('coach_workouts').select('*').order('updated_at', { ascending: false }),
      supabase.from('coach_challenges').select('*').order('created_at', { ascending: false }),
      currentMemberId
        ? supabase
            .from('challenge_participants')
            .select('*')
            .eq('member_id', currentMemberId)
        : Promise.resolve({ data: [], error: null }),
      supabase.from('shop_products').select('*').order('featured', { ascending: false }),
      supabase
        .from('community_posts')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(80),
      supabase
        .from('community_comments')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(300),
      supabase
        .from('rank_up_events')
        .select('*')
        .order('promoted_at', { ascending: false })
        .limit(20),
    ]);

    if (
      settingsRes.error ||
      membersRes.error ||
      focusRes.error ||
      productsRes.error ||
      postsRes.error
    ) {
      return null;
    }

    const mapAuthorId = (id: string) => (currentMemberId && id === currentMemberId ? USER_SELF_ID : id);

    // 1. Members & self restriction
    let selfRestriction: SharedClubSnapshot['selfRestriction'];
    const squad: SquadMember[] = [];
    for (const row of membersRes.data ?? []) {
      if (currentMemberId && row.id === currentMemberId) {
        selfRestriction = {
          isMuted: Boolean(row.is_muted),
          mutedUntil: row.muted_until ?? null,
          muteReason: row.mute_reason ?? undefined,
          isBanned: Boolean(row.is_banned),
          banReason: row.ban_reason ?? undefined,
          bannedAt: row.banned_at ?? undefined,
        };
        continue;
      }
      squad.push({
        id: row.id,
        name: row.name,
        handle: row.handle,
        avatarUrl: row.avatar_url ?? undefined,
        avatarPreset: row.avatar_preset || 'alex',
        consecutiveDays: Number(row.consecutive_days ?? 0),
        weeklySessions: Number(row.weekly_sessions ?? 0),
        respects: Number(row.respects ?? 0),
        statusNote: row.status_note || '',
        isCoach: Boolean(row.is_coach),
        isMuted: Boolean(row.is_muted),
        mutedUntil: row.muted_until ?? null,
        muteReason: row.mute_reason ?? undefined,
        isBanned: Boolean(row.is_banned),
        banReason: row.ban_reason ?? undefined,
        bannedAt: row.banned_at ?? undefined,
      });
    }

    // 2. Focus workouts
    const focusWorkouts: FocusWorkoutCard[] = (focusRes.data ?? []).map((row) => ({
      id: row.id,
      focusKey: row.focus_key as BodyFocusKey,
      level: Math.min(3, Math.max(1, Number(row.level ?? 1))) as 1 | 2 | 3,
      levelLabel: (row.level_label || 'Débutant') as FocusWorkoutCard['levelLabel'],
      name: row.name,
      subtitle: row.subtitle || '',
      focus: row.focus || '',
      estimatedMin: Number(row.estimated_min ?? 15),
      kcalEstimate: Number(row.kcal_estimate ?? 160),
      environment: (row.environment || 'home') as EquipmentCategory,
      thumbnail: row.thumbnail || '/images/focus/coach-chest-1.jpg',
      exercises: Array.isArray(row.exercises) ? (row.exercises as RoutineExerciseSpec[]) : [],
    }));

    // 3. Coach special workouts
    const coachWorkouts: CoachWorkout[] = (coachWkRes.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      subtitle: row.subtitle || '',
      focus: row.focus || 'Coach',
      focusZone: (row.focus_zone || 'full') as CoachWorkoutFocusZone,
      estimatedMin: Number(row.estimated_min ?? 15),
      environment: (row.environment || 'home') as EquipmentCategory,
      level: Math.min(3, Math.max(1, Number(row.level ?? 2))) as 1 | 2 | 3,
      coverImage: row.cover_image || '/images/coach/coach-hero.jpg',
      coachNote: row.coach_note ?? undefined,
      isFeatured: Boolean(row.is_featured),
      isCoachOfficial: true,
      updatedAt: row.updated_at || new Date().toISOString(),
      exercises: Array.isArray(row.exercises) ? (row.exercises as RoutineExerciseSpec[]) : [],
    }));

    // 4. Challenges + user participation
    const partByChallenge = new Map<string, { progress: number; completed: boolean }>();
    for (const p of partRes.data ?? []) {
      partByChallenge.set(p.challenge_id, {
        progress: Number(p.progress ?? 0),
        completed: Boolean(p.completed),
      });
    }
    const coachChallenges: CoachChallenge[] = (challengesRes.data ?? []).map((row) => {
      const part = partByChallenge.get(row.id);
      return {
        id: row.id,
        title: row.title,
        subtitle: row.subtitle || '',
        theme: (row.theme || 'amber') as CoachChallengeTheme,
        durationDays: Number(row.duration_days ?? 30),
        goalType: (row.goal_type || 'sessions') as CoachChallengeGoalType,
        targetValue: Number(row.target_value ?? 20),
        unitLabel: row.unit_label || 'séances',
        stepAmount: Number(row.step_amount ?? 1),
        rewardLabel: row.reward_label || '+400 XP',
        rewardXp: Number(row.reward_xp ?? 400),
        coverImage: row.cover_image ?? undefined,
        linkedWorkoutId: row.linked_workout_id ?? undefined,
        createdAt: row.created_at || new Date().toISOString(),
        isActive: Boolean(row.is_active),
        participantsCount: Number(row.participants_count ?? 1),
        userJoined: Boolean(part),
        userProgress: part?.progress ?? 0,
        userCompleted: part?.completed ?? false,
      };
    });

    // 5. Shop products
    const shopProducts: CoachProduct[] = (productsRes.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      category: (row.category || 'nutrition') as ProductCategory,
      priceFcfa: Number(row.price_fcfa ?? 0),
      compareAtFcfa: row.compare_at_fcfa ? Number(row.compare_at_fcfa) : undefined,
      badge: row.badge ?? undefined,
      formatLabel: row.format_label || '',
      highlights: Array.isArray(row.highlights) ? (row.highlights as string[]) : [],
      coachTip: row.coach_tip || '',
      imageUrl: row.image_url || '/images/shop/whey-proteine.jpg',
      inStock: Boolean(row.in_stock),
      featured: Boolean(row.featured),
      rankDiscount: row.rank_discount ?? undefined,
    }));

    // 6. Community posts + nested comments
    const commentsByPost = new Map<string, CommunityComment[]>();
    for (const c of commentsRes.data ?? []) {
      const list = commentsByPost.get(c.post_id) ?? [];
      list.push({
        id: c.id,
        authorId: mapAuthorId(c.author_id),
        authorName: c.author_name,
        authorHandle: c.author_handle,
        authorAvatarUrl: c.author_avatar_url ?? undefined,
        authorAvatarPreset: c.author_avatar_preset || 'alex',
        authorRankCode: normalizeRankCode(c.author_rank_code),
        isCoach: Boolean(c.is_coach),
        content: c.content,
        createdAt: c.created_at || new Date().toISOString(),
        likes: Number(c.likes ?? 0),
      });
      commentsByPost.set(c.post_id, list);
    }

    const communityPosts: CommunityPost[] = (postsRes.data ?? []).map((row) => ({
      id: row.id,
      channel: (row.channel || 'general') as CommunityChannel,
      authorId: mapAuthorId(row.author_id),
      authorName: row.author_name,
      authorHandle: row.author_handle,
      authorAvatarUrl: row.author_avatar_url ?? undefined,
      authorAvatarPreset: row.author_avatar_preset || 'alex',
      authorRankCode: normalizeRankCode(row.author_rank_code),
      isCoach: Boolean(row.is_coach),
      content: row.content,
      imageUrl: row.image_url ?? undefined,
      workoutTag: row.workout_tag ?? undefined,
      createdAt: row.created_at || new Date().toISOString(),
      isPinned: Boolean(row.is_pinned),
      commentsLocked: Boolean(row.comments_locked),
      likes: Number(row.likes ?? 0),
      comments: commentsByPost.get(row.id) ?? [],
    }));

    // 7. 24h Rank-up Tableau d'Honneur
    const rankUpFeed: RankUpBannerEvent[] = (rankUpsRes.data ?? []).map((row) => ({
      id: row.id,
      memberId: mapAuthorId(row.member_id),
      name: row.name,
      handle: row.handle,
      avatarUrl: row.avatar_url ?? undefined,
      avatarPreset: row.avatar_preset || 'alex',
      fromCode: normalizeRankCode(row.from_code),
      toCode: normalizeRankCode(row.to_code),
      toLetter: (row.to_letter || 'E') as RankLetter,
      toLevel: Math.min(3, Math.max(1, Number(row.to_level ?? 1))) as RankLevel,
      streakDays: Number(row.streak_days ?? 1),
      promotedAt: row.promoted_at || new Date().toISOString(),
      expiresAt: row.expires_at || new Date(Date.now() + 86400000).toISOString(),
      cheers: Number(row.cheers ?? 1),
      isUser: Boolean(currentMemberId && row.member_id === currentMemberId),
    }));

    // 8. Settings
    const settingsRow = settingsRes.data;
    const communitySettings: CommunitySettings = {
      coachOnlyMode: Boolean(settingsRow?.coach_only_mode),
      allowCommentsGlobally: settingsRow ? Boolean(settingsRow.allow_comments_globally) : true,
      slowModeSec: Number(settingsRow?.slow_mode_sec ?? 0),
    };
    const shopWhatsappPhone = settingsRow?.shop_whatsapp_phone || '+221 77 000 00 00';
    const rankRulesConfig = settingsRow?.rank_rules_config
      ? mergeRankRulesConfig(settingsRow.rank_rules_config as Partial<RankRulesConfig>)
      : undefined;
    const ascensionTrials = Array.isArray(settingsRow?.ascension_trials_config)
      ? mergeAscensionTrials(settingsRow.ascension_trials_config as AscensionTrialSpec[])
      : undefined;

    return {
      squad,
      selfRestriction,
      focusWorkouts,
      coachWorkouts,
      coachChallenges,
      shopProducts,
      communityPosts,
      rankUpFeed,
      communitySettings,
      shopWhatsappPhone,
      rankRulesConfig,
      ascensionTrials,
    };
  } catch {
    return null;
  }
}

export function subscribeToClubRealtime(onChange: () => void): () => void {
  if (!supabase || !isSupabaseConfigured) return () => {};
  let timer: number | null = null;
  const trigger = () => {
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      onChange();
    }, 280);
  };

  const tables = [
    'club_settings',
    'members',
    'focus_workouts',
    'coach_workouts',
    'coach_challenges',
    'shop_products',
    'community_posts',
    'community_comments',
    'rank_up_events',
  ];

  const channel = supabase.channel('zero-excuse-live');
  for (const tbl of tables) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table: tbl }, trigger);
  }
  channel.subscribe();

  return () => {
    if (timer) window.clearTimeout(timer);
    supabase?.removeChannel(channel);
  };
}

// ============================================================================
// COACH PORTAL SERVER-SIDE AUTHENTICATION & ADMIN RPCs
// ============================================================================
export async function coachLoginRemote(
  username: string,
  password: string
): Promise<{ ok: boolean; sessionToken?: string; username?: string }> {
  if (!supabase) return { ok: false };
  const { data, error } = await supabase.rpc('coach_login', {
    p_username: username,
    p_password: password,
  });
  if (error || !data?.ok) return { ok: false };
  return { ok: true, sessionToken: data.session_token, username: data.username };
}

export async function coachValidateSessionRemote(
  sessionToken: string
): Promise<{ valid: boolean; username?: string }> {
  if (!supabase || !sessionToken) return { valid: false };
  const { data, error } = await supabase.rpc('coach_validate_session', {
    p_session_token: sessionToken,
  });
  if (error || !data?.valid) return { valid: false };
  return { valid: true, username: data.username };
}

export async function coachLogoutRemote(sessionToken: string | null): Promise<void> {
  if (!supabase || !sessionToken) return;
  await supabase.rpc('coach_logout', { p_session_token: sessionToken });
}

export async function coachUpdateCredentialsRemote(
  sessionToken: string,
  currentPassword: string,
  newUsername: string,
  newPassword: string
): Promise<{ ok: boolean; sessionToken?: string; username?: string; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase non configuré.' };
  const { data, error } = await supabase.rpc('coach_update_credentials', {
    p_session_token: sessionToken,
    p_current_password: currentPassword,
    p_new_username: newUsername,
    p_new_password: newPassword,
  });
  if (error) return { ok: false, error: 'Session expirée ou erreur serveur.' };
  if (!data?.ok) return { ok: false, error: data?.error || 'Impossible de modifier.' };
  return { ok: true, sessionToken: data.session_token, username: data.username };
}

export async function fetchCoachModerationLogs(
  sessionToken: string
): Promise<ModerationLogEntry[] | null> {
  if (!supabase || !sessionToken) return null;
  const { data, error } = await supabase.rpc('coach_get_moderation_logs', {
    p_session_token: sessionToken,
  });
  if (error || !Array.isArray(data)) return null;
  return data.map((r) => ({
    id: r.id,
    action: r.action as ModerationActionType,
    targetName: r.target_name,
    reason: r.reason ?? undefined,
    detail: r.detail ?? undefined,
    byCoachName: r.by_coach_name || 'Coach ZE',
    createdAt: r.created_at || new Date().toISOString(),
  }));
}

function resolveRemoteMemberId(memberId: string): string {
  if (memberId === USER_SELF_ID) {
    return getStoredMemberIdentity()?.memberId ?? memberId;
  }
  return memberId;
}

export async function coachUpsertFocusWorkoutRemote(
  workout: Omit<FocusWorkoutCard, 'id'> & { id?: string }
): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  const thumbnail = await uploadMediaIfDataUrl('covers', workout.thumbnail);
  await supabase.rpc('coach_upsert_focus_workout', {
    p_session_token: token,
    p_payload: { ...workout, thumbnail },
  });
}

export async function coachDeleteFocusWorkoutRemote(workoutId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_delete_focus_workout', {
    p_session_token: token,
    p_workout_id: workoutId,
  });
}

export async function coachResetFocusWorkoutsRemote(defaults: FocusWorkoutCard[]): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_replace_all_focus_workouts', {
    p_session_token: token,
    p_workouts: defaults,
  });
}

export async function coachUpsertWorkoutRemote(
  workout: Omit<CoachWorkout, 'id' | 'isCoachOfficial' | 'updatedAt'> & { id?: string }
): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  const coverImage = await uploadMediaIfDataUrl('covers', workout.coverImage);
  await supabase.rpc('coach_upsert_coach_workout', {
    p_session_token: token,
    p_payload: { ...workout, coverImage },
  });
}

export async function coachDeleteWorkoutRemote(workoutId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_delete_coach_workout', {
    p_session_token: token,
    p_workout_id: workoutId,
  });
}

export async function coachUpsertChallengeRemote(
  challenge: Omit<
    CoachChallenge,
    'id' | 'createdAt' | 'participantsCount' | 'userJoined' | 'userProgress'
  > & { id?: string; announceInClub?: boolean }
): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  const coverImage = await uploadMediaIfDataUrl('covers', challenge.coverImage);
  await supabase.rpc('coach_upsert_challenge', {
    p_session_token: token,
    p_payload: { ...challenge, coverImage },
    p_announce_in_club: Boolean(challenge.announceInClub),
  });
}

export async function coachToggleChallengeActiveRemote(challengeId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_toggle_challenge_active', {
    p_session_token: token,
    p_challenge_id: challengeId,
  });
}

export async function coachDeleteChallengeRemote(challengeId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_delete_challenge', {
    p_session_token: token,
    p_challenge_id: challengeId,
  });
}

export async function coachUpsertProductRemote(
  product: Omit<CoachProduct, 'id'> & { id?: string }
): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  const imageUrl = await uploadMediaIfDataUrl('products', product.imageUrl);
  await supabase.rpc('coach_upsert_product', {
    p_session_token: token,
    p_payload: { ...product, imageUrl },
  });
}

export async function coachToggleProductStockRemote(productId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_toggle_product_stock', {
    p_session_token: token,
    p_product_id: productId,
  });
}

export async function coachDeleteProductRemote(productId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_delete_product', {
    p_session_token: token,
    p_product_id: productId,
  });
}

export async function coachUpdateClubSettingsRemote(patch: {
  coachOnlyMode?: boolean;
  allowCommentsGlobally?: boolean;
  slowModeSec?: number;
  shopWhatsappPhone?: string;
}): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_update_club_settings', {
    p_session_token: token,
    p_coach_only_mode: patch.coachOnlyMode ?? null,
    p_allow_comments: patch.allowCommentsGlobally ?? null,
    p_slow_mode_sec: patch.slowModeSec ?? null,
    p_whatsapp_phone: patch.shopWhatsappPhone ?? null,
  });
}

export async function coachUpdateRankRulesRemote(rules: RankRulesConfig): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_update_rank_rules', {
    p_session_token: token,
    p_rank_rules: rules,
  });
}

export async function coachUpdateAscensionTrialsRemote(
  trials: AscensionTrialSpec[]
): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  // Upload any newly picked data-URL cover images to Supabase Storage before saving
  const uploaded = await Promise.all(
    trials.map(async (t) => ({
      ...t,
      coverImage: (await uploadMediaIfDataUrl('covers', t.coverImage)) || t.coverImage,
    }))
  );
  await supabase.rpc('coach_update_ascension_trials', {
    p_session_token: token,
    p_trials: uploaded,
  });
}

export async function coachPublishPostRemote(input: {
  channel: CommunityChannel;
  content: string;
  imageUrl?: string;
  workoutTag?: string;
  pinImmediately?: boolean;
}): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  const imageUrl = await uploadMediaIfDataUrl('posts', input.imageUrl);
  await supabase.rpc('coach_publish_post', {
    p_session_token: token,
    p_channel: input.channel,
    p_content: input.content,
    p_image_url: imageUrl ?? null,
    p_workout_tag: input.workoutTag ?? null,
    p_pin_immediately: Boolean(input.pinImmediately),
  });
}

export async function coachDeletePostRemote(postId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_delete_post', { p_session_token: token, p_post_id: postId });
}

export async function coachTogglePinPostRemote(postId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_toggle_pin_post', { p_session_token: token, p_post_id: postId });
}

export async function coachToggleLockCommentsRemote(postId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_toggle_lock_comments', { p_session_token: token, p_post_id: postId });
}

export async function coachPublishCommentRemote(postId: string, content: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_publish_comment', {
    p_session_token: token,
    p_post_id: postId,
    p_content: content,
  });
}

export async function coachDeleteCommentRemote(commentId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_delete_comment', {
    p_session_token: token,
    p_comment_id: commentId,
  });
}

export async function coachMuteMemberRemote(
  memberId: string,
  duration: MuteDuration,
  reason?: string
): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_mute_member', {
    p_session_token: token,
    p_member_id: resolveRemoteMemberId(memberId),
    p_duration: duration,
    p_reason: reason ?? null,
  });
}

export async function coachUnmuteMemberRemote(memberId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_unmute_member', {
    p_session_token: token,
    p_member_id: resolveRemoteMemberId(memberId),
  });
}

export async function coachBanMemberRemote(
  memberId: string,
  reason?: string,
  purgeContent = true
): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_ban_member', {
    p_session_token: token,
    p_member_id: resolveRemoteMemberId(memberId),
    p_reason: reason ?? null,
    p_purge_content: purgeContent,
  });
}

export async function coachUnbanMemberRemote(memberId: string): Promise<void> {
  const token = getStoredCoachToken();
  if (!supabase || !token) return;
  await supabase.rpc('coach_unban_member', {
    p_session_token: token,
    p_member_id: resolveRemoteMemberId(memberId),
  });
}

// ============================================================================
// MEMBER / ATHLETE SERVER-SIDE RPCs
// ============================================================================
let inflightRegistration: Promise<MemberIdentity | null> | null = null;

export async function registerMemberRemote(
  profile: UserProfile,
  consecutiveDays: number
): Promise<MemberIdentity | null> {
  if (!supabase) return null;
  const existing = getStoredMemberIdentity();
  if (existing) return existing;
  if (inflightRegistration) return inflightRegistration;

  inflightRegistration = (async () => {
    try {
      const avatarUrl = await uploadMediaIfDataUrl('avatars', profile.avatarUrl);
      const { data, error } = await supabase.rpc('register_member', {
        p_name: profile.name,
        p_handle: profile.handle,
        p_avatar_url: avatarUrl ?? null,
        p_avatar_preset: profile.avatarPreset ?? 'alex',
        p_goal: profile.goal ?? 'athletic',
        p_bodyweight_kg: profile.bodyweightKg,
        p_weekly_goal: profile.weeklyGoal,
        p_environment: profile.environment,
        p_consecutive_days: Math.max(0, Math.floor(consecutiveDays)),
        p_xp: profile.xp,
      });
      if (error || !data?.member_id || !data?.member_token) return null;
      const identity: MemberIdentity = {
        memberId: data.member_id,
        memberToken: data.member_token,
      };
      saveMemberIdentity(identity);
      return identity;
    } finally {
      inflightRegistration = null;
    }
  })();

  return inflightRegistration;
}

export async function syncMemberProfileRemote(
  patch: Partial<UserProfile> & {
    consecutiveDays?: number;
    weeklySessions?: number;
    statusNote?: string;
  }
): Promise<void> {
  const id = getStoredMemberIdentity();
  if (!supabase || !id) return;
  const avatarUrl =
    'avatarUrl' in patch ? await uploadMediaIfDataUrl('avatars', patch.avatarUrl) : undefined;
  const payload: Record<string, unknown> = { ...patch };
  if ('avatarUrl' in patch) payload.avatarUrl = avatarUrl ?? null;
  await supabase.rpc('sync_member_profile', {
    p_member_id: id.memberId,
    p_member_token: id.memberToken,
    p_payload: payload,
  });
}

export async function memberCreatePostRemote(input: {
  channel: CommunityChannel;
  content: string;
  imageUrl?: string;
  workoutTag?: string;
  rankCode: string;
}): Promise<void> {
  const id = getStoredMemberIdentity();
  if (!supabase || !id) return;
  const imageUrl = await uploadMediaIfDataUrl('posts', input.imageUrl);
  await supabase.rpc('member_create_post', {
    p_member_id: id.memberId,
    p_member_token: id.memberToken,
    p_channel: input.channel,
    p_content: input.content,
    p_image_url: imageUrl ?? null,
    p_workout_tag: input.workoutTag ?? null,
    p_rank_code: input.rankCode,
  });
}

export async function memberDeleteOwnPostRemote(postId: string): Promise<void> {
  const id = getStoredMemberIdentity();
  if (!supabase || !id) return;
  await supabase.rpc('member_delete_own_post', {
    p_member_id: id.memberId,
    p_member_token: id.memberToken,
    p_post_id: postId,
  });
}

export async function memberAddCommentRemote(
  postId: string,
  content: string,
  rankCode: string
): Promise<void> {
  const id = getStoredMemberIdentity();
  if (!supabase || !id) return;
  await supabase.rpc('member_add_comment', {
    p_member_id: id.memberId,
    p_member_token: id.memberToken,
    p_post_id: postId,
    p_content: content,
    p_rank_code: rankCode,
  });
}

export async function memberDeleteOwnCommentRemote(commentId: string): Promise<void> {
  const id = getStoredMemberIdentity();
  if (!supabase || !id) return;
  await supabase.rpc('member_delete_own_comment', {
    p_member_id: id.memberId,
    p_member_token: id.memberToken,
    p_comment_id: commentId,
  });
}

export async function togglePostLikeRemote(postId: string, delta: 1 | -1): Promise<void> {
  if (!supabase) return;
  await supabase.rpc('toggle_post_like_delta', { p_post_id: postId, p_delta: delta });
}

export async function toggleCommentLikeRemote(commentId: string, delta: 1 | -1): Promise<void> {
  if (!supabase) return;
  await supabase.rpc('toggle_comment_like_delta', { p_comment_id: commentId, p_delta: delta });
}

export async function publishRankUpRemote(input: {
  fromCode: string;
  toCode: string;
  toLetter: string;
  toLevel: number;
  streakDays: number;
}): Promise<void> {
  const id = getStoredMemberIdentity();
  if (!supabase || !id) return;
  await supabase.rpc('member_publish_rank_up', {
    p_member_id: id.memberId,
    p_member_token: id.memberToken,
    p_from_code: input.fromCode,
    p_to_code: input.toCode,
    p_to_letter: input.toLetter,
    p_to_level: input.toLevel,
    p_streak_days: input.streakDays,
  });
}

export async function cheerRankUpRemote(eventId: string): Promise<void> {
  if (!supabase) return;
  await supabase.rpc('cheer_rank_up_event', { p_event_id: eventId });
}

export async function respectMemberRemote(memberId: string): Promise<void> {
  if (!supabase) return;
  await supabase.rpc('respect_member_once', { p_target_member_id: memberId });
}

export async function joinOrProgressChallengeRemote(
  challengeId: string,
  delta: number
): Promise<void> {
  const id = getStoredMemberIdentity();
  if (!supabase || !id) return;
  await supabase.rpc('member_join_or_progress_challenge', {
    p_member_id: id.memberId,
    p_member_token: id.memberToken,
    p_challenge_id: challengeId,
    p_delta: delta,
  });
}

