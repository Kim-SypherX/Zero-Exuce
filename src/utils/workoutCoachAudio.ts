import { playRankUpFanfare, vibrate } from './audio';

export type GymMusicStyle = 'afro_drill' | 'dark_phonk' | 'off';
export type GymMusicEnergy = 'ready' | 'active' | 'rest';

const MUSIC_URLS: Record<Exclude<GymMusicStyle, 'off'>, string> = {
  afro_drill: '/audio/music/gym-afro-drill.mp3',
  dark_phonk: '/audio/music/gym-dark-phonk.mp3',
};

const AVAILABLE_REP_CLIPS = new Set([6, 8, 10, 12, 14, 15, 16, 18, 20, 24, 25, 30, 40]);
const AVAILABLE_SEC_CLIPS = new Set([15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90]);

const AVAILABLE_EXERCISE_CLIPS = new Set([
  'bench_press', 'db_incline_press', 'db_bench_press', 'dips_chest', 'weighted_pushups',
  'decline_pushups', 'cable_fly', 'db_fly', 'archer_pushups', 'pullups', 'lat_pulldown',
  'barbell_row', 'db_row', 'seated_cable_row', 'australian_rows', 'face_pull',
  'db_rear_delt_fly', 'rear_delt_floor_y', 'ohp_barbell', 'db_shoulder_press',
  'pike_pushups', 'lateral_raises', 'barbell_curl', 'db_hammer_curl', 'chinups',
  'triceps_pushdown', 'db_overhead_triceps', 'diamond_pushups', 'back_squat',
  'goblet_squat', 'leg_press', 'db_bulgarian_squat', 'bulgarian_split_squat_bw',
  'rdl_barbell', 'db_rdl', 'hip_thrust', 'single_leg_glute_bridge', 'calf_raises',
  'calf_raises_bw', 'hanging_leg_raises', 'cable_crunch', 'hollow_body_hold',
  'jumping_jacks', 'mountain_climbers', 'russian_twist', 'heel_touch',
  'leg_raises_floor', 'plank_hold', 'hindu_pushups',
]);

let sharedCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
const decodedCache = new Map<string, AudioBuffer>();
const inflightLoads = new Map<string, Promise<AudioBuffer | null>>();

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.5);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buf;
  return buf;
}

async function loadAudioBuffer(url: string): Promise<AudioBuffer | null> {
  const cached = decodedCache.get(url);
  if (cached) return cached;
  const existing = inflightLoads.get(url);
  if (existing) return existing;

  const ctx = getCtx();
  if (!ctx) return null;

  const p = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const buf = await ctx.decodeAudioData(arr);
      decodedCache.set(url, buf);
      return buf;
    } catch {
      return null;
    } finally {
      inflightLoads.delete(url);
    }
  })();

  inflightLoads.set(url, p);
  return p;
}

function coachClipUrl(key: string): string {
  return `/audio/coach/${key}.mp3`;
}

/**
 * Call synchronously inside the user's tap on "DÉMARRER" so iOS Safari and Chrome
 * immediately unlock Web Audio and preload core neural male Coach clips & music.
 */
export function unlockWorkoutAudio(preloadExerciseIds: string[] = []) {
  const ctx = getCtx();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // ignore
    }
  }
  // Preload core countdown/detonator voice clips + first track in background
  const coreKeys = [
    'ready_intro',
    'count_3',
    'count_2',
    'count_1',
    'go',
    'pause_next',
    'halfway',
    'finish',
    'trial_go',
    'trial_win',
  ];
  for (const k of coreKeys) {
    void loadAudioBuffer(coachClipUrl(k));
  }
  for (const exId of preloadExerciseIds.slice(0, 8)) {
    if (AVAILABLE_EXERCISE_CLIPS.has(exId)) {
      void loadAudioBuffer(coachClipUrl(`ex_${exId}`));
    }
  }
  void loadAudioBuffer(MUSIC_URLS.afro_drill);
}

// ============================================================================
// DETONATOR & COUNTDOWN SFX (3, 2, 1, GOOO!)
// ============================================================================

export function playCountdownBeep(count: 3 | 2 | 1) {
  vibrate(count === 1 ? 60 : 28);
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const freq = count === 3 ? 587.33 : count === 2 ? 739.99 : 987.77;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.28, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  } catch {
    // ignore
  }
}

/**
 * Punchy "Détonateur" start signal: deep sub impact drop + stadium brass stab.
 */
export function playDetonatorGo() {
  vibrate([70, 35, 110]);
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // 1. Sub-bass impact drop (190 Hz -> 44 Hz)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(44, now + 0.28);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.exponentialRampToValueAtTime(0.55, now + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.38);

    // 2. Warm energetic brass start chord (F4 + C5 + F5)
    [349.23, 523.25, 698.46].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    });

    // 3. Punchy explosive snap
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1500, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.16);
  } catch {
    // ignore
  }
}

// ============================================================================
// MASTERED STEREO GYM MUSIC PLAYER (Seamless Looped MP3 + Volume + Auto-Duck)
// ============================================================================

class GymMusicPlayer {
  private style: GymMusicStyle = 'off';
  private energy: GymMusicEnergy = 'ready';
  private userVolume = 0.82; // Loud, clear default (0..1)
  private ducked = false;
  private source: AudioBufferSourceNode | null = null;
  private masterGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private playRequestId = 0;

  private ensureGraph(ctx: AudioContext) {
    if (this.masterGain && this.masterFilter) return;
    this.masterFilter = ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = 16000;
    this.masterFilter.Q.value = 0.6;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.getTargetGain();

    this.masterFilter.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);
  }

  private getTargetGain(): number {
    if (this.style === 'off' || this.userVolume <= 0.001) return 0.0001;
    // Noticeably louder & clearer gym presence, with smooth ducking when Coach speaks
    const base = this.userVolume * 0.92;
    if (this.ducked) return Math.max(0.05, base * 0.34);
    if (this.energy === 'rest') return base * 0.72;
    if (this.energy === 'ready') return base * 0.8;
    return base;
  }

  private getTargetCutoff(): number {
    if (this.energy === 'rest') return 1450;
    if (this.energy === 'ready') return 4200;
    return 18000;
  }

  private updateMix() {
    const ctx = getCtx();
    if (!ctx || !this.masterGain || !this.masterFilter) return;
    const now = ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.getTargetGain(), now, this.ducked ? 0.04 : 0.14);

      this.masterFilter.frequency.cancelScheduledValues(now);
      this.masterFilter.frequency.setTargetAtTime(this.getTargetCutoff(), now, 0.18);
    } catch {
      // ignore
    }
  }

  public async start(style: GymMusicStyle, energy: GymMusicEnergy = 'ready') {
    const prevStyle = this.style;
    this.style = style;
    this.energy = energy;

    if (style === 'off') {
      this.stop();
      return;
    }

    const ctx = getCtx();
    if (!ctx) return;
    this.ensureGraph(ctx);
    this.updateMix();

    // If same track is already looping, just update energy/volume mix
    if (this.source && prevStyle === style) {
      return;
    }

    this.stopSourceOnly();
    const reqId = ++this.playRequestId;
    const buf = await loadAudioBuffer(MUSIC_URLS[style]);
    if (!buf || reqId !== this.playRequestId || this.style !== style) return;

    const liveCtx = getCtx();
    if (!liveCtx || !this.masterFilter) return;
    try {
      const src = liveCtx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.masterFilter);
      src.start(0);
      this.source = src;
      this.updateMix();
    } catch {
      // ignore
    }
  }

  public setEnergy(energy: GymMusicEnergy) {
    this.energy = energy;
    this.updateMix();
  }

  public setVolume(vol01: number) {
    this.userVolume = Math.max(0, Math.min(1, vol01));
    this.updateMix();
  }

  public getVolume(): number {
    return this.userVolume;
  }

  public setDucked(ducked: boolean) {
    this.ducked = ducked;
    this.updateMix();
  }

  private stopSourceOnly() {
    if (this.source) {
      try {
        this.source.stop();
        this.source.disconnect();
      } catch {
        // ignore
      }
      this.source = null;
    }
  }

  public stop() {
    this.playRequestId++;
    this.stopSourceOnly();
  }
}

export const gymBeat = new GymMusicPlayer();

// ============================================================================
// NATURAL FRENCH MALE COACH VOICE (Pre-rendered RemyMultilingualNeural MP3s!)
// ============================================================================

let activeVoiceSources: AudioBufferSourceNode[] = [];
let voiceDuckTimer: number | null = null;
let voiceSeqId = 0;

export function stopCoachVoice() {
  voiceSeqId++;
  for (const s of activeVoiceSources) {
    try {
      s.stop();
      s.disconnect();
    } catch {
      // ignore
    }
  }
  activeVoiceSources = [];
  if (voiceDuckTimer !== null) {
    window.clearTimeout(voiceDuckTimer);
    voiceDuckTimer = null;
  }
  gymBeat.setDucked(false);

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * Plays a sequence of real studio-recorded neural French Male Coach clips seamlessly
 * with automatic music ducking and crystal-clear vocal presence.
 */
async function playCoachClipSequence(clipKeys: string[], fallbackText?: string) {
  const ctx = getCtx();
  if (!ctx || clipKeys.length === 0) {
    if (fallbackText) speakMaleBrowserFallback(fallbackText);
    return;
  }

  stopCoachVoice();
  const seqId = ++voiceSeqId;

  const buffers = await Promise.all(clipKeys.map((k) => loadAudioBuffer(coachClipUrl(k))));
  if (seqId !== voiceSeqId) return;

  const valid = buffers.filter((b): b is AudioBuffer => b !== null);
  if (valid.length === 0) {
    if (fallbackText) speakMaleBrowserFallback(fallbackText);
    return;
  }

  try {
    const voiceGain = ctx.createGain();
    voiceGain.gain.value = 1.18;
    voiceGain.connect(ctx.destination);

    let cursor = ctx.currentTime + 0.02;
    const sources: AudioBufferSourceNode[] = [];

    for (const buf of valid) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(voiceGain);
      src.start(cursor);
      sources.push(src);
      cursor += buf.duration + 0.05; // natural 50ms coach phrasing breath
    }

    activeVoiceSources = sources;
    const totalMs = Math.max(350, Math.round((cursor - ctx.currentTime) * 1000));
    gymBeat.setDucked(true);
    voiceDuckTimer = window.setTimeout(() => {
      if (seqId === voiceSeqId) {
        gymBeat.setDucked(false);
        activeVoiceSources = [];
      }
      voiceDuckTimer = null;
    }, totalMs);
  } catch {
    gymBeat.setDucked(false);
    if (fallbackText) speakMaleBrowserFallback(fallbackText);
  }
}

/**
 * Fallback ONLY if offline without cached MP3s or for an unknown custom exercise name.
 * Strictly prioritizes natural French MALE voices and avoids robotic high-pitched female defaults.
 */
function pickMaleFrenchVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const fr = voices.filter((v) => v.lang.toLowerCase().startsWith('fr'));
  if (fr.length === 0) return null;

  const male = fr.find((v) =>
    /remy|r[eé]my|henri|thomas|paul|nicolas|antoine|alain|claude|mathieu|guillaume|male|homme/i.test(
      v.name
    )
  );
  if (male) return male;

  const nonFemale = fr.find(
    (v) => !/hortense|am[eé]lie|denise|julie|celine|c[eé]line|claire|marie|audrey|aurelie|female|femme/i.test(v.name)
  );
  return nonFemale ?? fr[0];
}

function speakMaleBrowserFallback(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voice = pickMaleFrenchVoice();
    if (voice) utter.voice = voice;
    utter.lang = voice?.lang || 'fr-FR';
    utter.rate = 0.98;
    utter.pitch = 0.82; // deeper, calmer male register
    utter.volume = 1.0;

    gymBeat.setDucked(true);
    if (voiceDuckTimer !== null) window.clearTimeout(voiceDuckTimer);
    voiceDuckTimer = window.setTimeout(() => {
      gymBeat.setDucked(false);
      voiceDuckTimer = null;
    }, Math.min(6000, Math.max(1500, text.length * 90)));

    utter.onend = () => {
      gymBeat.setDucked(false);
    };
    utter.onerror = () => {
      gymBeat.setDucked(false);
    };
    window.speechSynthesis.speak(utter);
  } catch {
    gymBeat.setDucked(false);
  }
}

export function cleanExerciseNameForSpeech(name: string): string {
  return name
    .replace(/\([^)]*\)/g, '')
    .replace(/\/.*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function findCountClipKey(value: number, isTimed: boolean): string | null {
  const v = Math.round(value);
  if (isTimed) {
    if (AVAILABLE_SEC_CLIPS.has(v)) return `sec_${v}`;
    // Pick nearest multiple of 5 if within 2s
    const nearest = Math.round(v / 5) * 5;
    if (Math.abs(nearest - v) <= 2 && AVAILABLE_SEC_CLIPS.has(nearest)) return `sec_${nearest}`;
    return null;
  }
  if (AVAILABLE_REP_CLIPS.has(v)) return `reps_${v}`;
  return null;
}

// ============================================================================
// HIGH-LEVEL COACH CALLOUTS
// ============================================================================

export function announceReadyIntro(exerciseId: string, exerciseName: string, voiceOn: boolean) {
  if (!voiceOn) return;
  const clips = ['ready_intro'];
  if (AVAILABLE_EXERCISE_CLIPS.has(exerciseId)) {
    clips.push(`ex_${exerciseId}`);
  }
  void playCoachClipSequence(
    clips,
    `En place, respire tranquille. On démarre avec ${cleanExerciseNameForSpeech(exerciseName)}.`
  );
}

export function announceCountdownTick(count: 3 | 2 | 1, voiceOn: boolean) {
  playCountdownBeep(count);
  if (!voiceOn) return;
  void playCoachClipSequence([`count_${count}`], String(count));
}

export function announceExerciseGo(params: {
  exerciseId: string;
  exerciseName: string;
  targetRepsOrSec: number;
  isTimed: boolean;
  setIdx: number;
  totalSets: number;
  isAscensionTrial?: boolean;
  voiceOn: boolean;
}) {
  playDetonatorGo();
  if (!params.voiceOn) return;

  const clips: string[] = [];
  if (params.isAscensionTrial && params.setIdx === 0) {
    clips.push('trial_go');
  } else {
    clips.push('go');
    if (params.totalSets > 1 && params.setIdx >= 1) {
      const setKey =
        params.setIdx + 1 === params.totalSets && params.totalSets >= 3
          ? 'set_5'
          : `set_${Math.min(4, params.setIdx + 1)}`;
      clips.push(setKey);
    }
  }

  const countClip = findCountClipKey(params.targetRepsOrSec, params.isTimed);
  if (countClip) clips.push(countClip);
  if (AVAILABLE_EXERCISE_CLIPS.has(params.exerciseId)) {
    clips.push(`ex_${params.exerciseId}`);
  }

  const clean = cleanExerciseNameForSpeech(params.exerciseName);
  const fallback = params.isTimed
    ? `Gooo, c'est parti ! ${params.targetRepsOrSec} secondes de ${clean}.`
    : `Gooo, c'est parti ! ${params.targetRepsOrSec} ${clean}.`;

  void playCoachClipSequence(clips, fallback);
}

export function announceRestAndNext(params: {
  nextExerciseId: string;
  nextName: string;
  nextRepsOrSec: number;
  nextIsTimed: boolean;
  voiceOn: boolean;
}) {
  if (!params.voiceOn) return;
  const clips: string[] = ['pause_next'];
  if (AVAILABLE_EXERCISE_CLIPS.has(params.nextExerciseId)) {
    clips.push(`ex_${params.nextExerciseId}`);
  }
  const countClip = findCountClipKey(params.nextRepsOrSec, params.nextIsTimed);
  if (countClip) clips.push(countClip);

  const clean = cleanExerciseNameForSpeech(params.nextName);
  const target = params.nextIsTimed
    ? `${params.nextRepsOrSec} secondes`
    : `${params.nextRepsOrSec} répétitions`;
  void playCoachClipSequence(clips, `Pause. Suivant : ${clean}, ${target}.`);
}

export function announceHalfway(voiceOn: boolean) {
  if (!voiceOn) return;
  void playCoachClipSequence(['halfway'], 'Mi-parcours. Garde le rythme, lâche rien.');
}

export function announceWorkoutComplete(voiceOn: boolean, trialWon = false) {
  gymBeat.stop();
  playRankUpFanfare();
  if (!voiceOn) return;
  void playCoachClipSequence(
    [trialWon ? 'trial_win' : 'finish'],
    trialWon
      ? 'Épreuve validée ! Tu viens de conquérir le rang supérieur !'
      : 'Séance terminée. Super taf, zéro excuse.'
  );
}
