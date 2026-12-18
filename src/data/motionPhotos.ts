/**
 * Exercises that have real photographic motion frames of Coach ZE.
 * Each id maps to 2 frames in /public/images/motion/:
 *   <id>-a.jpg (start / top position) and <id>-b.jpg (end / bottom position).
 * Exercises missing from this list fall back to the vector animation.
 */
export const MOTION_PHOTO_IDS: ReadonlySet<string> = new Set<string>([
  'weighted_pushups',
  'dips_chest',
  'db_bench_press',
  'bulgarian_split_squat_bw',
  'diamond_pushups',
]);

/** Exercises sharing the exact same movement can reuse another exercise's frames. */
const MOTION_PHOTO_ALIASES: Record<string, string> = {};

export function getMotionPhotoFrames(exerciseId: string): [string, string] | null {
  const id = MOTION_PHOTO_ALIASES[exerciseId] ?? exerciseId;
  if (!MOTION_PHOTO_IDS.has(id)) return null;
  return [`/images/motion/${id}-a.jpg`, `/images/motion/${id}-b.jpg`];
}

