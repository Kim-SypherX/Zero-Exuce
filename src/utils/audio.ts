// Lightweight Web Audio API sound cues that do not hijack background music
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function vibrate(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported
    }
  }
}

export function playTone(freq: number, durationMs: number, volume = 0.08, type: OscillatorType = 'sine', delayMs = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const startTime = ctx.currentTime + delayMs / 1000;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationMs / 1000 + 0.02);
  } catch {
    // ignore audio block
  }
}

export function playSetCompleteCue() {
  vibrate(20);
  playTone(587.33, 90, 0.06, 'triangle', 0);
  playTone(880, 120, 0.05, 'triangle', 70);
}

export function playPRCue() {
  vibrate([30, 40, 60]);
  playTone(523.25, 110, 0.08, 'triangle', 0);
  playTone(659.25, 110, 0.08, 'triangle', 95);
  playTone(783.99, 130, 0.09, 'triangle', 190);
  playTone(1046.5, 240, 0.1, 'triangle', 300);
}

export function playRestFinishedCue() {
  vibrate([80, 60, 80]);
  playTone(660, 140, 0.09, 'sine', 0);
  playTone(880, 140, 0.09, 'sine', 180);
  playTone(1100, 220, 0.1, 'sine', 360);
}

export function playRankUpFanfare() {
  vibrate([40, 40, 70, 40, 110]);
  playTone(440, 120, 0.08, 'triangle', 0);
  playTone(554.37, 120, 0.085, 'triangle', 100);
  playTone(659.25, 130, 0.09, 'triangle', 200);
  playTone(880, 180, 0.1, 'triangle', 310);
  playTone(1108.73, 340, 0.11, 'sine', 440);
}


