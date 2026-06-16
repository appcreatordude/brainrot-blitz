// Procedural chiptune soundtrack — no audio assets, everything synthesized via
// WebAudio. An energetic, loopable "four chords" progression (I–V–vi–IV) with a
// pentatonic arp, driving bass, kick + hats. Catchy and a little addictive, sits
// UNDER the SFX, and fully respects the global mute. Lookahead scheduling keeps
// timing rock-solid even when the main thread is busy rendering the game.
import { ensureCtx, audioState } from "./audio";

const BPM = 124;
const STEP = 60 / BPM / 4; // one 16th note, in seconds
const LOOKAHEAD = 0.12; // schedule this far ahead (s)
const TICK = 25; // scheduler wake-up interval (ms)
const STEPS = 64; // 4 bars (8 chords × 8 sixteenths) — long enough to not feel repetitive

// An 8-chord pop loop in C major (C–G–Am–F ×, resolving) — bass = root (low
// octave), arp = a 4-note figure over the chord tones. Longer cycle = catchier,
// less fatiguing over a long run.
const PROG = [
  { bass: 36, arp: [60, 64, 67, 72] }, // C
  { bass: 31, arp: [55, 59, 62, 67] }, // G
  { bass: 33, arp: [57, 60, 64, 69] }, // Am
  { bass: 29, arp: [53, 57, 60, 65] }, // F
  { bass: 36, arp: [60, 64, 67, 72] }, // C
  { bass: 31, arp: [55, 59, 62, 67] }, // G
  { bass: 29, arp: [53, 57, 60, 65] }, // F
  { bass: 31, arp: [62, 67, 71, 74] }, // G (raised — lifts into the loop point)
];

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let timer: number | null = null;
let nextTime = 0;
let step = 0;
let playing = false;

function ensureNodes(c: AudioContext) {
  if (!master || master.context !== c) {
    master = c.createGain();
    master.gain.value = 0.0001;
    master.connect(c.destination);
  }
  if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) {
    noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.2), c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
}

function voice(c: AudioContext, time: number, freq: number, type: OscillatorType, dur: number, vol: number) {
  if (!master) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, time);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(vol, time + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.connect(g).connect(master);
  o.start(time);
  o.stop(time + dur + 0.03);
}

function kick(c: AudioContext, time: number) {
  if (!master) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(130, time);
  o.frequency.exponentialRampToValueAtTime(45, time + 0.12);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.9, time + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);
  o.connect(g).connect(master);
  o.start(time);
  o.stop(time + 0.2);
}

function hat(c: AudioContext, time: number, open: boolean) {
  if (!master || !noiseBuf) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 7000;
  const g = c.createGain();
  const dur = open ? 0.09 : 0.03;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.22, time + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  src.connect(hp).connect(g).connect(master);
  src.start(time);
  src.stop(time + dur + 0.02);
}

function scheduleStep(st: number, time: number, c: AudioContext) {
  const chord = PROG[Math.floor(st / 8) % 8];
  const within = st % 8;
  // Bass pulse on the half-beat
  if (within === 0 || within === 4) voice(c, time, mtof(chord.bass), "triangle", 0.45, 0.34);
  // Arp — a 16th-note figure, cycles the 4 chord tones twice per chord
  voice(c, time, mtof(chord.arp[within % 4]), "square", 0.13, 0.10);
  // Sparkle lead an octave up for hooky brightness
  if (within === 2 || within === 6) voice(c, time, mtof(chord.arp[3] + 12), "square", 0.16, 0.055);
  // Drums: kick on every quarter, hats on the offbeats (open hat at bar-ends)
  if (st % 4 === 0) kick(c, time);
  if (st % 2 === 1) hat(c, time, st % 8 === 7);
}

function loop() {
  const c = ensureCtx();
  if (!c) return;
  ensureNodes(c);
  while (nextTime < c.currentTime + LOOKAHEAD) {
    if (!audioState.muted) scheduleStep(step, nextTime, c);
    nextTime += STEP;
    step = (step + 1) % STEPS;
  }
}

export const music = {
  /** Start (or resume) the loop. Idempotent. Silent while muted, resumes seamlessly. */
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
      master.gain.exponentialRampToValueAtTime(0.16, c.currentTime + 1.4);
    }
    timer = window.setInterval(loop, TICK);
  },
  /** Fade out and stop scheduling. */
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
};
