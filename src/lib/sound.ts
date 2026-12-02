import type { AudioSettings } from "../types/calendar";

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let isUnlocked = false;
let currentSettings: AudioSettings = {
  muted: false,
  volume: 0.75,
  sfxEnabled: true,
  ambientEnabled: true,
};

function getAudioContextClass(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as WebkitWindow;
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

function ensureContext(): AudioContext | null {
  const Ctor = getAudioContextClass();
  if (!Ctor) return null;

  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = currentSettings.muted ? 0 : currentSettings.volume;
      masterGain.connect(audioCtx.destination);
    } catch {
      return null;
    }
  }

  return audioCtx;
}

function canPlaySfx(): boolean {
  return !currentSettings.muted && currentSettings.sfxEnabled;
}

export function setAudioSettings(next: Partial<AudioSettings>): void {
  currentSettings = { ...currentSettings, ...next };
  if (masterGain && audioCtx) {
    const targetGain = currentSettings.muted
      ? 0
      : Math.max(0, Math.min(1, currentSettings.volume));
    masterGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.02);
  }
}

export function setMuted(muted: boolean): void {
  setAudioSettings({ muted });
}

export function getAudioSettings(): AudioSettings {
  return { ...currentSettings };
}

/**
 * Unlocks Web Audio on first user pointer/key gesture (required for iOS Safari).
 */
export function unlockAudio(): void {
  const ctx = ensureContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {
      // Ignore resume errors prior to user gesture
    });
  }

  if (!isUnlocked) {
    try {
      const silentBuffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      const source = ctx.createBufferSource();
      source.buffer = silentBuffer;
      source.connect(ctx.destination);
      source.start(0);
      isUnlocked = true;
    } catch {
      // Ignore unlock errors
    }
  }
}

/**
 * ~120ms soft bandpass-filtered noise burst sounding like a fountain-pen nib
 * moving lightly across cotton stationery paper.
 */
export function playInkScratch(): void {
  if (!canPlaySfx()) return;
  const ctx = ensureContext();
  if (!ctx || !masterGain) return;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const duration = 0.125;
  const sampleCount = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Softened pink-tinted noise with subtle nib-grain flutter
  let last = 0;
  for (let i = 0; i < sampleCount; i++) {
    const progress = i / sampleCount;
    const white = Math.random() * 2 - 1;
    last = (last + 0.08 * white) / 1.08;
    const grain = 0.72 + 0.28 * Math.sin(progress * Math.PI * 14);
    data[i] = (white * 0.35 + last * 1.4) * grain;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.setValueAtTime(1650, now);
  bandpass.frequency.exponentialRampToValueAtTime(2550, now + duration);
  bandpass.Q.setValueAtTime(2.1, now);

  const highShelf = ctx.createBiquadFilter();
  highShelf.type = "lowpass";
  highShelf.frequency.setValueAtTime(4200, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(0.11, now + 0.018);
  env.gain.exponentialRampToValueAtTime(0.045, now + 0.07);
  env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(bandpass);
  bandpass.connect(highShelf);
  highShelf.connect(env);
  env.connect(masterGain);

  source.start(now);
  source.stop(now + duration + 0.01);
}

/**
 * Soft warm muted thump/pop like breaking a wax seal on cotton paper.
 */
export function playWaxSealPop(): void {
  if (!canPlaySfx()) return;
  const ctx = ensureContext();
  if (!ctx || !masterGain) return;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;

  // Warm wax body thump
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(168, now);
  osc.frequency.exponentialRampToValueAtTime(58, now + 0.11);

  const bodyEnv = ctx.createGain();
  bodyEnv.gain.setValueAtTime(0.0001, now);
  bodyEnv.gain.linearRampToValueAtTime(0.22, now + 0.008);
  bodyEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

  osc.connect(bodyEnv);
  bodyEnv.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.14);

  // Subtle crisp seal-crack transient
  const crackLen = Math.floor(ctx.sampleRate * 0.045);
  const crackBuf = ctx.createBuffer(1, crackLen, ctx.sampleRate);
  const crackData = crackBuf.getChannelData(0);
  for (let i = 0; i < crackLen; i++) {
    const decay = Math.pow(1 - i / crackLen, 2.5);
    crackData[i] = (Math.random() * 2 - 1) * decay;
  }

  const crackSrc = ctx.createBufferSource();
  crackSrc.buffer = crackBuf;

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.setValueAtTime(980, now);

  const crackEnv = ctx.createGain();
  crackEnv.gain.setValueAtTime(0.08, now);
  crackEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

  crackSrc.connect(lowpass);
  lowpass.connect(crackEnv);
  crackEnv.connect(masterGain);
  crackSrc.start(now);
  crackSrc.stop(now + 0.05);
}

/**
 * Gentle celesta/music-box arpeggio (C5 - E5 - G5 - B5) using sine + soft triangle decay.
 */
export function playRevealChime(): void {
  if (!canPlaySfx()) return;
  const ctx = ensureContext();
  if (!ctx || !masterGain) return;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 987.77]; // C5, E5, G5, B5
  const stepSec = 0.085;

  notes.forEach((freq, idx) => {
    const start = now + idx * stepSec;
    const decaySec = idx === notes.length - 1 ? 1.35 : 0.95;

    const sineOsc = ctx.createOscillator();
    sineOsc.type = "sine";
    sineOsc.frequency.setValueAtTime(freq, start);

    const triOsc = ctx.createOscillator();
    triOsc.type = "triangle";
    triOsc.frequency.setValueAtTime(freq * 2, start);

    const triGain = ctx.createGain();
    triGain.gain.setValueAtTime(0.018, start);
    triGain.gain.exponentialRampToValueAtTime(0.0001, start + decaySec * 0.45);

    const noteEnv = ctx.createGain();
    noteEnv.gain.setValueAtTime(0.0001, start);
    noteEnv.gain.linearRampToValueAtTime(0.095, start + 0.012);
    noteEnv.gain.exponentialRampToValueAtTime(0.0001, start + decaySec);

    sineOsc.connect(noteEnv);
    triOsc.connect(triGain);
    triGain.connect(noteEnv);
    noteEnv.connect(masterGain!);

    sineOsc.start(start);
    triOsc.start(start);
    sineOsc.stop(start + decaySec + 0.02);
    triOsc.stop(start + decaySec + 0.02);
  });
}
