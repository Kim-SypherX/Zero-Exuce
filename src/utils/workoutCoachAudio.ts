import { playRankUpFanfare, vibrate } from './audio';

export type GymMusicStyle = 'hybrid' | 'trap' | 'off';
export type GymMusicEnergy = 'ready' | 'active' | 'rest';

let sharedCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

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
  const length = Math.floor(ctx.sampleRate * 0.6);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buf;
  return buf;
}

/**
 * Call synchronously inside the user's tap on "DÉMARRER" so iOS Safari and Chrome
 * immediately unlock both Web Audio and SpeechSynthesis.
 */
export function unlockWorkoutAudio() {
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
}

// ============================================================================
// DETONATOR & COUNTDOWN SFX (3, 2, 1, GOOO!)
// ============================================================================

export function playCountdownBeep(count: 3 | 2 | 1) {
  vibrate(count === 1 ? 55 : 28);
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const freq = count === 3 ? 660 : count === 2 ? 784 : 987.77;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.012);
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
 * Punchy "Détonateur" start signal: sub-bass impact drop + energetic dual-horn hit.
 */
export function playDetonatorGo() {
  vibrate([70, 35, 110]);
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    // 1. Sub-bass impact drop (180 Hz -> 42 Hz)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(180, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.28);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.exponentialRampToValueAtTime(0.45, now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.36);

    // 2. Crisp athletic start horn triad (F5 + A5 + C6)
    const notes = [698.46, 880, 1046.5];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.11, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    });

    // 3. Punchy explosive noise transient
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1400, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.18, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    noise.connect(hp);
    hp.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.16);
  } catch {
    // ignore
  }
}

// ============================================================================
// PROCEDURAL GYM WORKOUT MUSIC ENGINE (100% Web Audio API — Zero External Files)
// ============================================================================

class GymBeatEngine {
  private style: GymMusicStyle = 'off';
  private energy: GymMusicEnergy = 'ready';
  private ducked = false;
  private isPlaying = false;
  private step = 0;
  private nextStepTime = 0;
  private schedulerId: number | null = null;
  private masterGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;

  private ensureGraph(ctx: AudioContext) {
    if (this.masterGain && this.masterFilter) return;
    this.masterFilter = ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = 4600;
    this.masterFilter.Q.value = 0.8;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.24;

    this.masterFilter.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);
  }

  private getTargetGain(): number {
    if (this.ducked) return 0.065;
    if (this.energy === 'rest') return 0.16;
    if (this.energy === 'ready') return 0.19;
    return 0.25;
  }

  private getTargetCutoff(): number {
    if (this.energy === 'rest') return 820;
    if (this.energy === 'ready') return 1800;
    return 5200;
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

  public start(style: GymMusicStyle, energy: GymMusicEnergy = 'ready') {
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

    if (this.isPlaying) return;
    this.isPlaying = true;
    this.step = 0;
    this.nextStepTime = ctx.currentTime + 0.05;

    this.schedulerId = window.setInterval(() => {
      this.scheduleAhead();
    }, 55);
  }

  public setStyle(style: GymMusicStyle) {
    if (style === 'off') {
      this.style = 'off';
      this.stop();
      return;
    }
    this.style = style;
    if (!this.isPlaying) {
      this.start(style, this.energy);
    }
  }

  public setEnergy(energy: GymMusicEnergy) {
    this.energy = energy;
    this.updateMix();
  }

  public setDucked(ducked: boolean) {
    this.ducked = ducked;
    this.updateMix();
  }

  public stop() {
    this.isPlaying = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private scheduleAhead() {
    const ctx = getCtx();
    if (!ctx || !this.isPlaying || !this.masterFilter || this.style === 'off') return;
    const bpm = this.style === 'trap' ? 136 : 126;
    const stepDur = 60 / bpm / 4; // 16th note

    while (this.nextStepTime < ctx.currentTime + 0.16) {
      this.triggerStep(ctx, this.step, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.step = (this.step + 1) % 32; // 2-bar groove
    }
  }

  private triggerStep(ctx: AudioContext, step: number, time: number, stepDur: number) {
    if (!this.masterFilter) return;
    const barStep = step % 16;

    if (this.style === 'hybrid') {
      // 4-on-the-floor punchy gym club kick (steps 0, 4, 8, 12)
      if (barStep % 4 === 0) {
        this.playKick(ctx, time, 148, 44, 0.95);
      }
      // Crisp snare/clap on 2 & 4 (steps 4, 12)
      if (barStep === 4 || barStep === 12) {
        this.playClap(ctx, time, 0.36);
      }
      // Off-beat open/closed hi-hat groove
      if (barStep % 2 === 0 || barStep === 15) {
        this.playHat(ctx, time, barStep % 4 === 2 ? 0.22 : 0.09, barStep % 4 === 2 ? 0.09 : 0.04);
      }
      // Driving F minor dark bassline
      const bassPattern: Record<number, number> = {
        0: 43.65, // F1
        3: 43.65,
        6: 51.91, // Ab1
        8: 58.27, // Bb1
        10: 51.91,
        14: 65.41, // C2
      };
      const bassFreq = bassPattern[barStep];
      if (bassFreq) {
        const transposed = step >= 16 && barStep >= 8 ? bassFreq * 0.8909 : bassFreq;
        this.playBass(ctx, time, transposed, stepDur * 1.85, 0.42);
      }
      // High-energy gym synth pulse during active work
      if (this.energy === 'active' && (barStep === 0 || barStep === 6 || barStep === 10 || barStep === 14)) {
        const leadNotes = [349.23, 415.3, 466.16, 523.25]; // F4 Ab4 Bb4 C5
        const note = leadNotes[(Math.floor(step / 4) + barStep) % leadNotes.length];
        this.playLeadPulse(ctx, time, note, stepDur * 1.4, 0.12);
      }
    } else if (this.style === 'trap') {
      // Heavy Street Workout Trap 808 pattern
      if (barStep === 0 || barStep === 6 || barStep === 10 || (step >= 16 && barStep === 14)) {
        this.playKick(ctx, time, 125, 38, 1.0);
        const subNote = step < 16 ? 43.65 : barStep < 8 ? 38.89 : 48.99; // F1 -> Eb1 -> G1
        this.playBass(ctx, time, subNote, stepDur * 3.2, 0.5);
      }
      // Sharp trap snare on beat 3 (step 8)
      if (barStep === 8) {
        this.playClap(ctx, time, 0.48);
      }
      // Fast trap hi-hats + roll on steps 13, 14, 15
      if (barStep % 2 === 0 || barStep >= 13) {
        this.playHat(ctx, time, barStep >= 13 ? 0.16 : 0.12, 0.035);
      }
      // Dark athletic bell pluck on active phase
      if (this.energy === 'active' && (barStep === 0 || barStep === 4 || barStep === 12)) {
        const notes = [349.23, 415.3, 392.0, 523.25];
        this.playLeadPulse(ctx, time, notes[(step >> 2) % notes.length], stepDur * 1.6, 0.11);
      }
    }
  }

  private playKick(ctx: AudioContext, time: number, startHz: number, endHz: number, level: number) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(endHz, time + 0.085);
    g.gain.setValueAtTime(level, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);
    osc.connect(g);
    g.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + 0.22);
  }

  private playClap(ctx: AudioContext, time: number, level: number) {
    if (!this.masterFilter) return;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, time);
    bp.Q.setValueAtTime(1.1, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterFilter);
    src.start(time);
    src.stop(time + 0.13);
  }

  private playHat(ctx: AudioContext, time: number, level: number, dur: number) {
    if (!this.masterFilter) return;
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7200, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterFilter);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private playBass(ctx: AudioContext, time: number, freq: number, dur: number, level: number) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, time);
    lp.frequency.exponentialRampToValueAtTime(160, time + dur);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(level, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playLeadPulse(ctx: AudioContext, time: number, freq: number, dur: number, level: number) {
    if (!this.masterFilter) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(level, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(this.masterFilter);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }
}

export const gymBeat = new GymBeatEngine();

// ============================================================================
// FRENCH VOICE COACH (Web Speech Synthesis + Auto-Ducking)
// ============================================================================

let duckSafetyTimer: number | null = null;

function pickFrenchVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const frVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('fr'));
  if (frVoices.length === 0) return null;

  const preferred = frVoices.find((v) =>
    /google|thomas|denise|am[eé]lie|hortense|paul|henri/i.test(v.name)
  );
  return preferred ?? frVoices[0];
}

export function cleanExerciseNameForSpeech(name: string): string {
  return name
    .replace(/\([^)]*\)/g, '') // remove parenthetical tags like "(Triceps)"
    .replace(/\/.*$/g, '') // keep primary name before "/"
    .replace(/\s+/g, ' ')
    .trim();
}

export function stopCoachVoice() {
  if (duckSafetyTimer !== null) {
    window.clearTimeout(duckSafetyTimer);
    duckSafetyTimer = null;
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

export function speakCoach(text: string, options?: { priority?: boolean; rate?: number }) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    if (options?.priority !== false) {
      window.speechSynthesis.cancel();
    }
    const utter = new SpeechSynthesisUtterance(text);
    const voice = pickFrenchVoice();
    if (voice) utter.voice = voice;
    utter.lang = voice?.lang || 'fr-FR';
    utter.rate = options?.rate ?? 1.07;
    utter.pitch = 1.03;
    utter.volume = 1.0;

    gymBeat.setDucked(true);
    if (duckSafetyTimer !== null) window.clearTimeout(duckSafetyTimer);
    duckSafetyTimer = window.setTimeout(() => {
      gymBeat.setDucked(false);
      duckSafetyTimer = null;
    }, Math.min(6500, Math.max(1500, text.length * 95)));

    utter.onend = () => {
      if (duckSafetyTimer !== null) {
        window.clearTimeout(duckSafetyTimer);
        duckSafetyTimer = null;
      }
      gymBeat.setDucked(false);
    };
    utter.onerror = () => {
      if (duckSafetyTimer !== null) {
        window.clearTimeout(duckSafetyTimer);
        duckSafetyTimer = null;
      }
      gymBeat.setDucked(false);
    };

    window.speechSynthesis.speak(utter);
  } catch {
    gymBeat.setDucked(false);
  }
}

export function announceCountdownTick(count: 3 | 2 | 1, voiceOn: boolean) {
  playCountdownBeep(count);
  if (!voiceOn) return;
  speakCoach(String(count), { priority: true, rate: 1.15 });
}

export function announceExerciseGo(params: {
  exerciseName: string;
  targetRepsOrSec: number;
  isTimed: boolean;
  setIdx: number;
  totalSets: number;
  voiceOn: boolean;
}) {
  playDetonatorGo();
  if (!params.voiceOn) return;
  const cleanName = cleanExerciseNameForSpeech(params.exerciseName);
  const setPrefix = params.totalSets > 1 && params.setIdx > 0 ? `Série ${params.setIdx + 1}, ` : '';
  const targetPhrase = params.isTimed
    ? `${params.targetRepsOrSec} secondes de ${cleanName}`
    : `${params.targetRepsOrSec} ${cleanName}`;
  speakCoach(`Gooo, c'est parti ! ${setPrefix}${targetPhrase} !`, { priority: true, rate: 1.08 });
}

export function announceRestAndNext(params: {
  nextName: string;
  nextRepsOrSec: number;
  nextIsTimed: boolean;
  voiceOn: boolean;
}) {
  if (!params.voiceOn) return;
  const cleanName = cleanExerciseNameForSpeech(params.nextName);
  const target = params.nextIsTimed
    ? `${params.nextRepsOrSec} secondes`
    : `${params.nextRepsOrSec}`;
  speakCoach(`Pause ! Suivant : ${cleanName}, ${target}.`, { priority: true, rate: 1.05 });
}

export function announceHalfway(voiceOn: boolean) {
  if (!voiceOn) return;
  speakCoach('Mi-parcours ! Lâche rien !', { priority: false, rate: 1.08 });
}

export function announceWorkoutComplete(voiceOn: boolean) {
  gymBeat.stop();
  playRankUpFanfare();
  if (!voiceOn) return;
  speakCoach('Séance terminée ! Bravo, zéro excuse !', { priority: true, rate: 1.05 });
}
