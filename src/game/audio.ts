// Tiny WebAudio sound effects — no asset loading.
let ctx: AudioContext | null = null;
let muted = false;
if (typeof window !== "undefined") {
  try { muted = localStorage.getItem("brainrot-muted") === "1"; } catch {}
}

/** Creates/resumes the shared AudioContext regardless of mute. Used by music.ts. */
export function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  // Mobile/Safari start the context suspended until a user gesture — resume it.
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

const getCtx = () => (muted ? null : ensureCtx());

/** Kurzer gefilterter Noise-Burst (Percussion/Impact/Industrial-Crack). */
function noiseBurst(c: AudioContext, dur: number, filter: BiquadFilterType, freq: number, gain: number) {
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len); // Decay
  const n = c.createBufferSource(); n.buffer = buf;
  const f = c.createBiquadFilter(); f.type = filter; f.frequency.value = freq;
  const g = c.createGain();
  const now = c.currentTime;
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  n.connect(f).connect(g).connect(c.destination);
  n.start(now); n.stop(now + dur);
}

/** Global mute state (persisted). When muted, getCtx() returns null → all sfx no-op. */
export const audioState = {
  get muted() { return muted; },
  toggle() {
    muted = !muted;
    try { localStorage.setItem("brainrot-muted", muted ? "1" : "0"); } catch {}
    return muted;
  },
};

/** Haptic feedback for key moments (Android/Chrome). Silenced together with audio (mute = "quiet mode"). */
export function haptic(pattern: number | number[]) {
  if (muted || typeof navigator === "undefined") return;
  try { navigator.vibrate?.(pattern); } catch { /* unsupported */ }
}

export const sfx = {
  shoot() {
    const c = getCtx(); if (!c) return;
    const now = c.currentTime;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = "square"; o.frequency.setValueAtTime(700, now);
    o.frequency.exponentialRampToValueAtTime(160, now + 0.07);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    o.connect(g).connect(c.destination); o.start(now); o.stop(now + 0.09);
    // kurzer Noise-Crack obendrauf (mehr "Knall")
    noiseBurst(c, 0.035, "highpass", 1300, 0.05);
  },
  hit() {
    const c = getCtx(); if (!c) return;
    const now = c.currentTime;
    // tiefer Sub-Thump für Wucht
    const o = c.createOscillator(); const g = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(125, now);
    o.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    o.connect(g).connect(c.destination); o.start(now); o.stop(now + 0.17);
    // verzerrter Saw-Layer (Crunch)
    const o2 = c.createOscillator(); const g2 = c.createGain();
    o2.type = "sawtooth"; o2.frequency.setValueAtTime(180, now);
    o2.frequency.exponentialRampToValueAtTime(60, now + 0.1);
    g2.gain.setValueAtTime(0.12, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    o2.connect(g2).connect(c.destination); o2.start(now); o2.stop(now + 0.11);
    // Noise-Impact (Treffer fühlt sich "fett" an)
    noiseBurst(c, 0.09, "lowpass", 2400, 0.2);
  },
  xp() {
    const c = getCtx(); if (!c) return;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(600, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(1200, c.currentTime + 0.1);
    g.gain.setValueAtTime(0.08, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.12);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.12);
  },
  levelUp() {
    const c = getCtx(); if (!c) return;
    [400, 600, 900, 1200].forEach((f, i) => {
      const o = c.createOscillator(); const g = c.createGain();
      o.type = "square"; o.frequency.setValueAtTime(f, c.currentTime + i * 0.07);
      g.gain.setValueAtTime(0.08, c.currentTime + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + i * 0.07 + 0.15);
      o.connect(g).connect(c.destination); o.start(c.currentTime + i * 0.07); o.stop(c.currentTime + i * 0.07 + 0.15);
    });
  },
  chaos() {
    const c = getCtx(); if (!c) return;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = "sawtooth"; o.frequency.setValueAtTime(100, c.currentTime);
    o.frequency.linearRampToValueAtTime(2000, c.currentTime + 0.5);
    g.gain.setValueAtTime(0.1, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.5);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.5);
  },
  death() {
    const c = getCtx(); if (!c) return;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = "sawtooth"; o.frequency.setValueAtTime(400, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(40, c.currentTime + 1);
    g.gain.setValueAtTime(0.15, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 1);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 1);
  },
  reward() {
    const c = getCtx(); if (!c) return;
    [523, 659, 784, 1047].forEach((f, i) => {
      const o = c.createOscillator(); const g = c.createGain();
      o.type = "triangle"; o.frequency.setValueAtTime(f, c.currentTime + i * 0.05);
      g.gain.setValueAtTime(0.1, c.currentTime + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + i * 0.05 + 0.2);
      o.connect(g).connect(c.destination); o.start(c.currentTime + i * 0.05); o.stop(c.currentTime + i * 0.05 + 0.2);
    });
  },
  tick() {
    const c = getCtx(); if (!c) return;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = "square"; o.frequency.setValueAtTime(1100, c.currentTime);
    g.gain.setValueAtTime(0.05, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.04);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.05);
  },
};

/**
 * Schedules decelerating "tick" clicks across a spin (case/wheel) — the gaps grow
 * so it sounds like a reel slowing to a stop. Returns a cancel fn.
 */
export function spinTicks(durationMs: number): () => void {
  if (muted || typeof window === "undefined") return () => {};
  const ids: number[] = [];
  let t = 0, gap = 55;
  while (t < durationMs - 250) {
    ids.push(window.setTimeout(() => sfx.tick(), t));
    t += gap;
    gap *= 1.11;
  }
  return () => ids.forEach(clearTimeout);
}
