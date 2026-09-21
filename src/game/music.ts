// Aggressiver, prozeduraler Combat-Soundtrack (kein Audio-Asset) — düster,
// industrial, treibend: verzerrte Saw-Gitarren (WaveShaper), tiefe Drop-Bass-Chugs,
// harte Drums mit Double-Kick + Snare-Backbeat, Industrial-Noise.
// Reagiert dynamisch auf die Intensität (Combo / Gegnerzahl / Boss) via setIntensity().
// Hinweis: Das ist synthetisiertes "Cyber-Metal-Feeling" — kein echtes Mick-Gordon-
// Recording; ein echter Metalcore-Score bräuchte aufgenommene Gitarren-Stems.
import { ensureCtx, audioState } from "./audio";

const BPM = 140;
const STEP = 60 / BPM / 4; // 16tel
const LOOKAHEAD = 0.12;
const TICK = 25;
const STEPS = 64; // 4 Takte × 16

// E-Moll, tief (Drop-Feeling): i – VI – III – VII  (Em – C – G – D)
const PROG = [
  { root: 40, fifth: 47 }, // Em (E2)
  { root: 36, fifth: 43 }, // C
  { root: 43, fifth: 50 }, // G
  { root: 38, fifth: 45 }, // D
];
const LEAD_SCALE = [64, 67, 69, 71, 74, 76]; // E-Moll-Pentatonik-ish (höher)

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

let master: GainNode | null = null;
let distBus: WaveShaperNode | null = null; // verzerrte Gitarren/Bass laufen hierdurch
let noiseBuf: AudioBuffer | null = null;
let timer: number | null = null;
let nextTime = 0;
let step = 0;
let playing = false;
let intensity = 0.4;        // 0..1 — vom Spiel gesetzt
let intensityTarget = 0.4;

function makeDistCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 1024, curve = new Float32Array(new ArrayBuffer(n * 4)), k = amount;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + k) * x * 20 * Math.PI) / (180 + k * Math.abs(x) * 180);
  }
  return curve;
}

function ensureNodes(c: AudioContext) {
  if (!master || master.context !== c) {
    master = c.createGain();
    master.gain.value = 0.0001;
    master.connect(c.destination);
  }
  if (!distBus || distBus.context !== c) {
    distBus = c.createWaveShaper();
    distBus.curve = makeDistCurve(28);
    distBus.oversample = "2x";
    const post = c.createGain(); post.gain.value = 0.5;
    distBus.connect(post).connect(master);
  }
  if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) {
    noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.3), c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
}

// Verzerrte Saw-Stimme (Gitarre/Bass) → läuft durch den Dist-Bus
function dvoice(c: AudioContext, time: number, freq: number, dur: number, vol: number) {
  if (!distBus) return;
  const o = c.createOscillator(); const g = c.createGain();
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600;
  o.type = "sawtooth"; o.frequency.setValueAtTime(freq, time);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(vol, time + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.connect(g).connect(lp).connect(distBus);
  o.start(time); o.stop(time + dur + 0.02);
}

// Cleaner Lead-Ton (Synth-Layer) direkt an Master
function lead(c: AudioContext, time: number, freq: number, dur: number, vol: number) {
  if (!master) return;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = "square"; o.frequency.setValueAtTime(freq, time);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(vol, time + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.connect(g).connect(master);
  o.start(time); o.stop(time + dur + 0.02);
}

function kick(c: AudioContext, time: number) {
  if (!master) return;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(150, time);
  o.frequency.exponentialRampToValueAtTime(42, time + 0.1);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(1.0, time + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);
  o.connect(g).connect(master);
  o.start(time); o.stop(time + 0.16);
}

function snare(c: AudioContext, time: number) {
  if (!master || !noiseBuf) return;
  const src = c.createBufferSource(); src.buffer = noiseBuf;
  const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1900; bp.Q.value = 0.8;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.5, time + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
  src.connect(bp).connect(g).connect(master);
  src.start(time); src.stop(time + 0.16);
}

function hat(c: AudioContext, time: number, open: boolean) {
  if (!master || !noiseBuf) return;
  const src = c.createBufferSource(); src.buffer = noiseBuf;
  const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 8000;
  const g = c.createGain();
  const dur = open ? 0.08 : 0.025;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.16, time + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  src.connect(hp).connect(g).connect(master);
  src.start(time); src.stop(time + dur + 0.02);
}

function scheduleStep(st: number, time: number, c: AudioContext) {
  const I = intensity;
  const bar = Math.floor(st / 16) % PROG.length;
  const chord = PROG[bar];
  const within = st % 16;

  // ── Drop-Bass-Chug: treibende 16tel auf der tiefen Wurzel (Palm-Mute-Feeling) ──
  const accent = within % 4 === 0;
  dvoice(c, time, mtof(chord.root - 12), accent ? 0.12 : 0.08, accent ? 0.5 : 0.32 + I * 0.1);

  // ── Power-Chords (Wurzel+Quinte) auf den Taktschwerpunkten, ab mittlerer Intensität ──
  if (I > 0.35 && (within === 0 || within === 8)) {
    dvoice(c, time, mtof(chord.root), 0.42, 0.34);
    dvoice(c, time, mtof(chord.fifth), 0.42, 0.3);
  }

  // ── Lead-Riff bei hoher Intensität ──
  if (I > 0.68 && (within === 6 || within === 10 || within === 14)) {
    lead(c, time, mtof(LEAD_SCALE[(st * 3) % LEAD_SCALE.length]), 0.16, 0.05);
  }

  // ── Drums ──
  if (within % 4 === 0) kick(c, time);                         // Viertel-Kick
  if (I > 0.5 && (within === 6 || within === 14)) kick(c, time); // Double-Kick
  if (I > 0.8 && within % 2 === 1) kick(c, time);              // Blast-Feel bei Boss/Highcombo
  if (within === 4 || within === 12) snare(c, time);          // Backbeat
  if (within % 2 === 1) hat(c, time, within === 15);
}

function loop() {
  const c = ensureCtx();
  if (!c) return;
  ensureNodes(c);
  // Intensität sanft annähern
  intensity += (intensityTarget - intensity) * 0.08;
  while (nextTime < c.currentTime + LOOKAHEAD) {
    if (!audioState.muted) scheduleStep(step, nextTime, c);
    nextTime += STEP;
    step = (step + 1) % STEPS;
  }
  // Lautstärke leicht mit Intensität koppeln
  if (master && c) {
    const target = 0.13 + intensity * 0.07;
    master.gain.setTargetAtTime(target, c.currentTime, 0.5);
  }
}

export const music = {
  start() {
    if (playing) return;
    const c = ensureCtx();
    if (!c) return;
    ensureNodes(c);
    playing = true;
    step = 0;
    nextTime = c.currentTime + 0.08;
    if (master) {
      master.gain.cancelScheduledValues(c.currentTime);
      master.gain.setValueAtTime(0.0001, c.currentTime);
      master.gain.exponentialRampToValueAtTime(0.15, c.currentTime + 1.2);
    }
    timer = window.setInterval(loop, TICK);
  },
  stop() {
    if (!playing) return;
    playing = false;
    if (timer != null) { clearInterval(timer); timer = null; }
    const c = ensureCtx();
    if (c && master) {
      master.gain.cancelScheduledValues(c.currentTime);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), c.currentTime);
      master.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.4);
    }
  },
  /** 0..1 — vom Spiel gesetzt (Combo / Gegnerzahl / Boss). Treibt Drums/Gitarren/Lautstärke. */
  setIntensity(v: number) {
    intensityTarget = Math.max(0, Math.min(1, v));
  },
};
