import { useEffect, useRef, useState, useCallback } from "react";
import { ENEMIES, BOSS_ROSTER, UPGRADES, RARITY_COLOR, upgradeDesc, chaosEvents, bossAnnounceFor, type EnemyDef, type EnemyBehavior, type BossPattern } from "./data";
import { defaultStats, type PlayerStats, type Upgrade, type SaveData } from "./types";
import { applyMetaUpgrades, getCoinMultiplier, getStartRevives } from "./metaUpgrades";
import { applyItems, rollRunDrops, itemDef, type OwnedItem, type ItemSlot } from "./items";
import { applyBoosters, boostCoinMult, boostRevives } from "./boosters";
import { t } from "./i18n";
import { music } from "./music";
import { sfx, audioState, haptic } from "./audio";
import type { GameMap } from "./maps";
import type { GameMode } from "./modes";

interface Vec { x: number; y: number; }
interface Enemy {
  id: string; emoji: string; pos: Vec; hp: number; maxHp: number;
  speed: number; dmg: number; xp: number; color: string; size: number;
  behavior: EnemyBehavior;
  phase: number; // for zigzag
  shootTimer: number; // for shooter
  dashTimer: number; dashVel: Vec; dashState: "idle" | "wind" | "dash"; // for dasher
  flash: number; // hit flash 0..1
  isBoss?: boolean;
  bossPattern?: BossPattern;
  bossAnnounce?: string;
}
interface EnemyBullet { pos: Vec; vel: Vec; life: number; dmg: number; emoji: string; rot: number; }
interface Bullet { pos: Vec; vel: Vec; dmg: number; life: number; crit: boolean; emoji: string; rot: number; rotSpeed: number; trail: Vec[]; color: string; }
interface Orb { pos: Vec; xp: number; emoji: string; born: number; vx: number; vy: number; }
interface Particle { pos: Vec; vel: Vec; life: number; color: string; size: number; }
interface FloatText { pos: Vec; text: string; life: number; maxLife?: number; color: string; size: number; vx?: number; vy?: number; rot?: number; }

interface Props {
  save: SaveData;
  onEnd: (score: number, coins: number, time: number, kills: number, gemsEarned: number, bossesKilled: number, drops: OwnedItem[]) => void;
  onClip: (frames: string[]) => void;
  skin: string;
  gems: number;
  /** Attempt to spend gems for a revive; returns true if the player could afford it. */
  onSpendGems: (n: number) => boolean;
  map: GameMap;
  mode: GameMode;
  /** Pre-run boosters armed for this run (ids). */
  boosts?: string[];
}

const REVIVE_COST = 25;

interface WorldProp { x: number; y: number; emoji: string; size: number; r: number; }

// Deterministic scatter of SOLID landmark props (houses/trees/planets) across the
// world — der Spieler kann nicht hindurch und muss ausweichen. `r` = Kollisionsradius.
// Bewusst nicht zu dicht, damit Bewegung & Ausweichen sich gut anfühlen.
function buildProps(map: GameMap, worldW: number, worldH: number): WorldProp[] {
  if (map.props.length === 0) return [];
  const out: WorldProp[] = [];
  const spacing = 600;
  const cx = worldW / 2, cy = worldH / 2;
  let n = 0;
  for (let gx = spacing * 0.6; gx < worldW - 200; gx += spacing) {
    for (let gy = spacing * 0.6; gy < worldH - 200; gy += spacing) {
      n++;
      const h = ((gx * 73856093) ^ (gy * 19349663) ^ (n * 83492791)) >>> 0;
      if (h % 100 < 28) continue; // mehr Lücken → weniger, klarere Hindernisse
      const x = gx + ((h >>> 3) % 220) - 110;
      const y = gy + ((h >>> 9) % 220) - 110;
      if (Math.hypot(x - cx, y - cy) < 560) continue; // Spawn-Bereich frei halten
      const prop = map.props[h % map.props.length];
      out.push({ x, y, emoji: prop.emoji, size: prop.size, r: prop.size * 0.4 });
    }
  }
  return out;
}

const CANVAS_W = 800;
const CANVAS_H = 1200;
const WORLD_W = 2800;
const WORLD_H = 3600;
// PC erkennen → weniger stark zoomen (mehr Übersicht); Handy: kompakter, damit nichts winzig wird.
const IS_DESKTOP = typeof window !== "undefined"
  && !!window.matchMedia?.("(min-width: 1024px) and (pointer: fine)")?.matches;
const CAMERA_ZOOM = IS_DESKTOP ? 0.56 : 0.66;

const colorWithAlpha = (color: string, alpha: number) => {
  if (!color.startsWith("#")) return color;
  const hex = color.slice(1);
  const full = hex.length === 3
    ? hex.split("").map(c => c + c).join("")
    : hex.padEnd(6, "0").slice(0, 6);
  const value = Number.parseInt(full, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r},${g},${b},${alpha})`;
};

// Pre-rendered radial-glow sprites, cached per (color,radius). Building a fresh
// gradient for every enemy every frame was the single biggest GC/CPU cost on
// mobile (up to ~30 createRadialGradient calls/frame). drawImage of a cached
// canvas is dramatically cheaper and pixel-identical. Enemy colors/sizes are
// fixed per type → only ~11 unique sprites are ever created.
const glowCache = new Map<string, HTMLCanvasElement>();
function getGlowSprite(color: string, radius: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const r = Math.max(1, Math.ceil(radius));
  const key = color + "|" + r;
  let cv = glowCache.get(key);
  if (!cv) {
    cv = document.createElement("canvas");
    cv.width = r * 2;
    cv.height = r * 2;
    const c = cv.getContext("2d");
    if (!c) return null;
    const grad = c.createRadialGradient(r, r, 4, r, r, r);
    grad.addColorStop(0, colorWithAlpha(color, 0.9));
    grad.addColorStop(0.6, colorWithAlpha(color, 0.45));
    grad.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = grad;
    c.beginPath();
    c.arc(r, r, r, 0, Math.PI * 2);
    c.fill();
    glowCache.set(key, cv);
  }
  return cv;
}

// Pre-rendered emoji sprites (outline + optional colored glow baked in), cached
// per (emoji,size,glow). Drawing emoji text with ctx.shadowBlur every frame for
// up to 30 enemies + 80 bullets + 60 enemy-bullets was the main cause of the
// boss-fight slowdown — shadowBlur on text is one of the most expensive canvas
// ops. drawImage of a cached sprite is an order of magnitude cheaper.
const emojiCache = new Map<string, HTMLCanvasElement>();
function getEmojiSprite(emoji: string, fontSize: number, glowColor?: string): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const fs = Math.max(8, Math.round(fontSize));
  const key = emoji + "|" + fs + "|" + (glowColor ?? "");
  let cv = emojiCache.get(key);
  if (!cv) {
    const blur = glowColor ? Math.min(30, Math.round(fs * 0.22)) : 0;
    const pad = blur + Math.ceil(fs * 0.12) + 4;
    const dim = fs + pad * 2;
    cv = document.createElement("canvas");
    cv.width = dim;
    cv.height = dim;
    const c = cv.getContext("2d");
    if (!c) return null;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `${fs}px sans-serif`;
    const cx = dim / 2, cy = dim / 2;
    if (glowColor) { c.shadowBlur = blur; c.shadowColor = glowColor; }
    c.lineWidth = Math.max(3, fs * 0.09);
    c.strokeStyle = "rgba(0,0,0,0.95)";
    c.strokeText(emoji, cx, cy);
    c.shadowBlur = 0;
    c.fillText(emoji, cx, cy);
    emojiCache.set(key, cv);
  }
  return cv;
}

export function Game({ save, onEnd, onClip, skin, gems, onSpendGems, map, mode, boosts }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const [levelUpChoices, setLevelUpChoices] = useState<Upgrade[] | null>(null);
  const [rerollCount, setRerollCount] = useState(0);
  const [hud, setHud] = useState({ hp: 100, maxHp: 100, level: 1, xp: 0, xpNeeded: 5, time: 0, kills: 0, coins: 0, wave: 1, waveXp: 0, lastXp: 0, lastXpAt: -10, combo: 0, comboTime: 0 });
  const [chaosBanner, setChaosBanner] = useState<string | null>(null);
  const [screenShake, setScreenShake] = useState(0);
  const [rainbowMode, setRainbowMode] = useState(false);
  const [muted, setMuted] = useState(() => audioState.muted);

  // Mutable game state in refs so we don't re-render every frame
  const state = useRef({
    player: { pos: { x: WORLD_W / 2, y: WORLD_H / 2 } },
    camera: { x: WORLD_W / 2 - CANVAS_W / 2, y: WORLD_H / 2 - CANVAS_H / 2 },
    // Start-Stats: Basis → Meta-Upgrades → Ausrüstung → Booster.
    stats: (() => { const st = defaultStats(); applyMetaUpgrades(st, save.metaUpgrades); applyItems(st, save.equipped, save.inventory); applyBoosters(st, boosts); st.armor = Math.min(0.9, st.armor); st.hp = st.maxHp; return st; })(),
    enemies: [] as Enemy[],
    bullets: [] as Bullet[],
    enemyBullets: [] as EnemyBullet[],
    orbs: [] as Orb[],
    particles: [] as Particle[],
    floats: [] as FloatText[],
    keys: new Set<string>(),
    joystick: { active: false, dx: 0, dy: 0 },
    time: 0,
    kills: 0,
    coins: 0,
    level: 1,
    xp: 0,
    xpNeeded: 5,
    spawnTimer: 0,
    attackTimer: 0,
    chaosTimer: 0,
    chaosLevel: 0,
    bossTimer: mode.firstBoss, // first boss timing comes from the mode
    bossesKilled: 0,
    revivesUsed: 0, // gem revives spent this run (cap enforced below)
    freeRevives: getStartRevives(save.metaUpgrades) + boostRevives(boosts), // Meta + Booster
    regenAcc: 0,
    iframes: 0,
    hitFlash: 0,
    aimAngle: 0,    // Richtung, in die die Waffe zeigt
    recoil: 0,      // 0..1 Rückstoß, klingt ab
    muzzleFlash: 0, // Mündungsfeuer-Timer
    lastFrame: 0,
    alive: true,
    pausedRef: false,
    rainbow: false,
    gravityFlip: 0,
    combo: 0,
    comboTime: 0,
    clipFrames: [] as string[],
    clipTimer: 0,
    wave: 1,
    waveXp: 0,
    lastXpGained: 0,
    lastXpAt: -10,
    bossActive: false,
    enemyCap: 30, // dynamic: lowered while a boss is active so the screen stays readable + fast
    fpsAvg: 60,
    perfScale: 1, // 1 = full quality, 0.5 = low quality
  });

  // Stable refs for props the render loop reads, so the RAF effect can run ONCE
  // for the whole game instead of tearing down whenever the parent re-renders
  // (onEnd is an inline closure → new identity every parent render).
  const onEndRef = useRef(onEnd);
  const saveRef = useRef(save);
  const boostsRef = useRef(boosts);
  const onClipRef = useRef(onClip);
  const skinRef = useRef(skin);
  const gemsRef = useRef(gems);
  const onSpendGemsRef = useRef(onSpendGems);
  const mapRef = useRef(map);
  const modeRef = useRef(mode);
  onEndRef.current = onEnd;
  saveRef.current = save;
  boostsRef.current = boosts;
  onClipRef.current = onClip;

  // Sichtbare, getragene Ausrüstung am Charakter (Emoji je Slot). Einmal pro Run.
  const gearRef = useRef<Partial<Record<ItemSlot, string>>>({});
  {
    const g: Partial<Record<ItemSlot, string>> = {};
    for (const slot of Object.keys(save.equipped) as ItemSlot[]) {
      const uid = save.equipped[slot];
      const it = uid ? save.inventory.find(i => i.uid === uid) : undefined;
      const def = it ? itemDef(it.defId) : undefined;
      if (def) g[slot] = def.emoji;
    }
    gearRef.current = g;
  }
  skinRef.current = skin;
  gemsRef.current = gems;
  onSpendGemsRef.current = onSpendGems;
  mapRef.current = map;
  modeRef.current = mode;

  // Revive / continue flow (gem monetization + retention).
  const [reviveOpen, setReviveOpen] = useState(false);
  const [reviveCountdown, setReviveCountdown] = useState(6);

  const finishRun = useCallback(() => {
    const s = state.current;
    // Balanced scoring: kills & bosses rewarded equally to survival time
    const base = Math.floor(s.time) * 8 + s.kills * 8 + s.bossesKilled * 300;
    const score = Math.round(base * modeRef.current.scoreMul);
    onClipRef.current(s.clipFrames);
    // "Golden Touch"-Meta-Upgrade + "Double Coins"-Booster erhöhen die Run-Coins.
    const coins = Math.round(s.coins * getCoinMultiplier(saveRef.current.metaUpgrades) * boostCoinMult(boostsRef.current));
    const drops = rollRunDrops(s.bossesKilled, score);
    onEndRef.current(score, coins, Math.floor(s.time), s.kills, s.bossesKilled * 2, s.bossesKilled, drops);
  }, []);

  const doRevive = useCallback(() => {
    if (!onSpendGemsRef.current(REVIVE_COST)) return;
    const s = state.current;
    s.revivesUsed++;
    s.alive = true;
    s.stats.hp = s.stats.maxHp;
    s.iframes = 3; // grace period so you don't instantly die again
    s.enemies = s.enemies.filter(e => e.isBoss); // clear trash mobs, keep the boss
    s.enemyBullets = [];
    s.combo = 0;
    haptic(50);
    setReviveOpen(false);
    setPaused(false);
  }, []);

  const declineRevive = useCallback(() => {
    setReviveOpen(false);
    finishRun();
  }, [finishRun]);

  // Auto-decline the revive offer after the countdown elapses.
  useEffect(() => {
    if (!reviveOpen) return;
    setReviveCountdown(6);
    const iv = window.setInterval(() => {
      setReviveCountdown(c => {
        if (c <= 1) { clearInterval(iv); declineRevive(); return 0; }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [reviveOpen, declineRevive]);

  // Perf caps (mobile-friendly)
  const MAX_ENEMIES = 30;
  const MAX_BULLETS = 80;
  const MAX_ENEMY_BULLETS = 60;
  const MAX_PARTICLES = 140;
  const MAX_FLOATS = 80;
  const DESPAWN_DIST = 1400; // far-from-player cleanup
  const DESPAWN_DIST2 = DESPAWN_DIST * DESPAWN_DIST;

  const rollChoices = useCallback((): Upgrade[] => {
    const pool = [...UPGRADES];
    const picks: Upgrade[] = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      // weight legendary low
      const weighted = pool.flatMap(u => {
        const w = u.rarity === "legendary" ? 1 : u.rarity === "epic" ? 3 : u.rarity === "rare" ? 6 : 10;
        return Array(w).fill(u);
      });
      const choice = weighted[Math.floor(Math.random() * weighted.length)];
      picks.push(choice);
      pool.splice(pool.indexOf(choice), 1);
    }
    return picks;
  }, []);

  const showLevelUp = useCallback(() => {
    setRerollCount(0);
    setLevelUpChoices(rollChoices());
    sfx.levelUp();
    haptic(30);
  }, [rollChoices]);

  // In-run gem sink: re-roll the three upgrade choices. Cost escalates each reroll.
  const rerollCost = 3 + rerollCount * 3;
  const rerollUpgrades = () => {
    if (gems < rerollCost) return;
    if (!onSpendGemsRef.current(rerollCost)) return;
    setRerollCount(c => c + 1);
    setLevelUpChoices(rollChoices());
    sfx.reward();
    haptic(20);
  };

  const pickUpgrade = (u: Upgrade) => {
    u.apply(state.current.stats);
    setLevelUpChoices(null);
  };

  // sync paused ref
  useEffect(() => { state.current.pausedRef = paused || !!levelUpChoices; }, [paused, levelUpChoices]);

  // Desktop shortcuts on the level-up screen: 1/2/3 pick, R reroll.
  useEffect(() => {
    if (!levelUpChoices) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((k === "1" || k === "2" || k === "3") && levelUpChoices[+k - 1]) {
        pickUpgrade(levelUpChoices[+k - 1]);
      } else if (k === "r") {
        rerollUpgrades();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelUpChoices, rerollCount, gems]);

  // keyboard
  useEffect(() => {
    const dn = (e: KeyboardEvent) => state.current.keys.add(e.key.toLowerCase());
    const up = (e: KeyboardEvent) => state.current.keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", dn);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", dn); window.removeEventListener("keyup", up); };
  }, []);

  // Auto-pause when the tab/app goes to the background (mobile: screen off, app
  // switch, incoming call). Prevents "I died while not even looking" frustration.
  useEffect(() => {
    const onVis = () => { if (document.hidden) setPaused(true); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // main loop
  useEffect(() => {
    const s = state.current;
    let raf = 0;
    let lastMinimapDraw = 0;
    const clipCanvas = document.createElement("canvas");
    clipCanvas.width = 240;
    clipCanvas.height = 360;
    const clipCtx = clipCanvas.getContext("2d");

    // Static world decoration (houses/trees/planets) for the selected map.
    const worldProps = buildProps(mapRef.current, WORLD_W, WORLD_H);

    const NUGGET_EMOJIS = ["🧠","🚽","🗿","💩","👁️","🍑","🤡","👽","🦷","🫠"];
    const makeNugget = (pos: Vec, xp: number): Orb => ({
      pos: { ...pos },
      xp,
      emoji: NUGGET_EMOJIS[Math.floor(Math.random() * NUGGET_EMOJIS.length)],
      born: s.time,
      vx: (Math.random() - 0.5) * 180,
      vy: -120 - Math.random() * 120,
    });

    const triggerChaos = () => {
      const events = chaosEvents();
      const evt = events[Math.floor(Math.random() * events.length)];
      setChaosBanner(evt);
      sfx.chaos();
      setScreenShake(15);
      setTimeout(() => setChaosBanner(null), 2500);

      const roll = Math.random();
      if (roll < 0.2) {
        // boss rush
        for (let i = 0; i < 3; i++) spawnEnemy(ENEMIES[4]);
      } else if (roll < 0.4) {
        setRainbowMode(true); s.rainbow = true;
        setTimeout(() => { setRainbowMode(false); s.rainbow = false; }, 6000);
      } else if (roll < 0.55) {
        // loot goblin: drop nuggets around player
        for (let i = 0; i < 20; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = 80 + Math.random() * 300;
          s.orbs.push(makeNugget({ x: s.player.pos.x + Math.cos(a) * r, y: s.player.pos.y + Math.sin(a) * r }, 5));
        }
      } else if (roll < 0.7) {
        s.gravityFlip = 5;
      } else {
        // mass spawn
        for (let i = 0; i < 15 + s.chaosLevel * 5; i++) {
          spawnEnemy(ENEMIES[Math.floor(Math.random() * ENEMIES.length)]);
        }
      }
    };

    const spawnEnemy = (type: EnemyDef) => {
      const isBoss = type.behavior === "boss";
      // ENEMY CAP — recycle oldest non-boss when full
      if (s.enemies.length >= s.enemyCap) {
        if (isBoss) {
          // make room for boss by killing the oldest non-boss
          const idx = s.enemies.findIndex(e => !e.isBoss);
          if (idx >= 0) s.enemies.splice(idx, 1);
          else return; // already capped with bosses
        } else {
          return; // skip spawning trash mobs over cap
        }
      }
      const angle = Math.random() * Math.PI * 2;
      const dist = 600;
      const pos = {
        x: s.player.pos.x + Math.cos(angle) * dist,
        y: s.player.pos.y + Math.sin(angle) * dist,
      };
      const t = s.time;
      const scale = 1 + Math.max(0, (t - 60) / 240) + s.chaosLevel * 0.1;
      s.enemies.push({
        id: type.id, emoji: type.emoji,
        pos, hp: type.hp * scale, maxHp: type.hp * scale,
        speed: type.speed, dmg: type.dmg, xp: type.xp,
        color: type.color,
        size: type.size ?? (type.id === "ohio" ? 66 : 48),
        behavior: type.behavior ?? "chase",
        phase: Math.random() * Math.PI * 2,
        shootTimer: 1.5 + Math.random() * 1.5,
        dashTimer: 2 + Math.random() * 2,
        dashVel: { x: 0, y: 0 },
        dashState: "idle",
        flash: 0,
        isBoss,
        bossPattern: type.bossPattern,
        bossAnnounce: type.bossAnnounce,
      });
      if (isBoss) {
        const announce = bossAnnounceFor(type);
        setChaosBanner(announce);
        setScreenShake(20);
        setTimeout(() => setChaosBanner(null), 2400);
      }
    };

    const burst = (pos: Vec, color: string, n = 12) => {
      // BOSS_MODE + perf scaling
      const scaled = Math.max(1, Math.floor(n * s.perfScale * (s.bossActive ? 0.4 : 1)));
      const budget = Math.max(0, MAX_PARTICLES - s.particles.length);
      const count = Math.min(scaled, budget);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 80 + Math.random() * 150;
        s.particles.push({
          pos: { ...pos }, vel: { x: Math.cos(a) * sp, y: Math.sin(a) * sp },
          life: 0.6, color, size: 2 + Math.random() * 4,
        });
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!s.lastFrame) s.lastFrame = now;
      const dt = Math.min(0.05, (now - s.lastFrame) / 1000);
      s.lastFrame = now;

      // FPS tracking + adaptive perf scale
      if (dt > 0) {
        const fps = 1 / dt;
        s.fpsAvg = s.fpsAvg * 0.9 + fps * 0.1;
        let target = s.fpsAvg < 40 ? 0.45 : s.fpsAvg < 50 ? 0.7 : 1;
        if (saveRef.current.perfMode) target = Math.min(target, 0.55); // Performance-Modus: Effekte drosseln
        s.perfScale += (target - s.perfScale) * Math.min(1, dt * 1.5);
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      if (!s.pausedRef && s.alive) {
        s.time += dt;
        // BOSS_MODE flag — true while any boss is alive
        s.bossActive = false;
        for (const e of s.enemies) { if (e.isBoss) { s.bossActive = true; break; } }
        // Fewer enemies while a boss is on screen → smoother, less visual noise, focus on the boss.
        s.enemyCap = s.bossActive ? 14 : MAX_ENEMIES;

        s.chaosTimer += dt;
        if (s.chaosTimer >= 20) {
          s.chaosTimer = 0;
          s.chaosLevel++;
          if (!s.bossActive) triggerChaos(); // skip chaos during boss
        }
        s.gravityFlip = Math.max(0, s.gravityFlip - dt);

        // movement
        let mx = 0, my = 0;
        if (s.keys.has("w") || s.keys.has("arrowup")) my -= 1;
        if (s.keys.has("s") || s.keys.has("arrowdown")) my += 1;
        if (s.keys.has("a") || s.keys.has("arrowleft")) mx -= 1;
        if (s.keys.has("d") || s.keys.has("arrowright")) mx += 1;
        if (s.joystick.active) { mx = s.joystick.dx; my = s.joystick.dy; }
        const len = Math.hypot(mx, my);
        if (len > 1) { mx /= len; my /= len; }
        if (s.gravityFlip > 0) { mx = -mx; my = -my; }
        s.player.pos.x += mx * s.stats.speed * dt;
        s.player.pos.y += my * s.stats.speed * dt;
        // Kollision mit soliden Props — Spieler wird herausgedrückt (gleitet außen entlang)
        const PR = 22;
        for (const p of worldProps) {
          const dx = s.player.pos.x - p.x, dy = s.player.pos.y - p.y;
          const min = PR + p.r;
          if (dx > min || dx < -min || dy > min || dy < -min) continue; // schneller AABB-Vorabtest
          const d = Math.hypot(dx, dy);
          if (d < min && d > 0.01) {
            const push = (min - d) / d;
            s.player.pos.x += dx * push;
            s.player.pos.y += dy * push;
          }
        }
        s.player.pos.x = Math.max(20, Math.min(WORLD_W - 20, s.player.pos.x));
        s.player.pos.y = Math.max(20, Math.min(WORLD_H - 20, s.player.pos.y));

        // camera follows player (snappy) — zoomed out so more world is visible
        const camTargetX = s.player.pos.x - CANVAS_W / (2 * CAMERA_ZOOM);
        const camTargetY = s.player.pos.y - CANVAS_H / (2 * CAMERA_ZOOM);
        s.camera.x += (camTargetX - s.camera.x) * Math.min(1, dt * 12);
        s.camera.y += (camTargetY - s.camera.y) * Math.min(1, dt * 12);
        s.camera.x = Math.max(0, Math.min(WORLD_W - CANVAS_W / CAMERA_ZOOM, s.camera.x));
        s.camera.y = Math.max(0, Math.min(WORLD_H - CANVAS_H / CAMERA_ZOOM, s.camera.y));

        // spawn (gentler early, ramps after 60s) — throttled in BOSS_MODE + by perf
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const t = s.time;
          let interval = Math.max(0.35, 2.2 - t / 180 - s.chaosLevel * 0.08) * modeRef.current.spawnMul;
          if (s.bossActive) interval *= 3.5;          // ~25-30% spawn rate during boss
          if (s.perfScale < 0.8) interval *= 1.6;     // back off when FPS sags
          s.spawnTimer = interval;
          if (s.enemies.length < s.enemyCap) {
            const pool = ENEMIES.filter(e => e.behavior !== "boss");
            const maxIdx = Math.min(pool.length, 2 + Math.floor(t / 30));
            const pick = pool[Math.floor(Math.random() * maxIdx)];
            spawnEnemy(pick);
            if (!s.bossActive && t > 120 && Math.random() < 0.08) spawnEnemy(pool[pool.length - 1]);
          }
        }

        // Boss on the mode's cadence — rotates through BOSS_ROSTER, scaling each loop
        s.bossTimer -= dt;
        if (s.bossTimer <= 0) {
          s.bossTimer = modeRef.current.bossEvery;
          if (!s.bossActive) {
            const rosterIdx = s.bossesKilled % BOSS_ROSTER.length;
            const loopCount = Math.floor(s.bossesKilled / BOSS_ROSTER.length);
            const baseBoss = BOSS_ROSTER[rosterIdx];
            // Each full rotation adds 30% more HP/DMG so late game stays challenging
            const loopMul = 1 + loopCount * 0.3;
            const scaledBoss: EnemyDef = {
              ...baseBoss,
              hp: Math.round(baseBoss.hp * loopMul),
              dmg: Math.round(baseBoss.dmg * loopMul),
            };
            spawnEnemy(scaledBoss);
          }
        }

        // Time-limited modes (Time Attack): end the run when the clock runs out.
        if (modeRef.current.timeLimit > 0 && s.time >= modeRef.current.timeLimit && s.alive) {
          s.alive = false;
          sfx.reward();
          haptic([0, 40, 30, 60]);
          setChaosBanner(t("game.timeGG"));
          setScreenShake(16);
          setTimeout(() => finishRun(), 900);
        }

        // regen
        if (s.stats.regen > 0 && s.stats.hp < s.stats.maxHp) {
          s.regenAcc += s.stats.regen * dt;
          if (s.regenAcc >= 1) {
            const heal = Math.floor(s.regenAcc);
            s.regenAcc -= heal;
            s.stats.hp = Math.min(s.stats.maxHp, s.stats.hp + heal);
          }
        }
        s.iframes = Math.max(0, s.iframes - dt);
        s.hitFlash = Math.max(0, s.hitFlash - dt * 3);
        s.recoil = Math.max(0, s.recoil - dt * 6);
        s.muzzleFlash = Math.max(0, s.muzzleFlash - dt);

        // auto attack: find nearest enemy
        s.attackTimer -= dt;
        if (s.attackTimer <= 0 && s.enemies.length) {
          s.attackTimer = 1 / s.stats.attackSpeed;
          let nearest: Enemy | null = null; let nd = Infinity;
          for (const e of s.enemies) {
            const dx = e.pos.x - s.player.pos.x;
            const dy = e.pos.y - s.player.pos.y;
            const d = dx * dx + dy * dy;
            if (d < nd) { nd = d; nearest = e; }
          }
          if (nearest) {
            const baseAng = Math.atan2(nearest.pos.y - s.player.pos.y, nearest.pos.x - s.player.pos.x);
            s.aimAngle = baseAng;       // Waffe richtet sich zum Ziel
            s.recoil = 1;               // Rückstoß
            s.muzzleFlash = 0.07;       // Mündungsfeuer
            // Projektile entstehen am Waffenlauf (Muzzle), nicht im Charakterzentrum.
            const MUZZLE = 46;
            const mx = s.player.pos.x + Math.cos(baseAng) * MUZZLE;
            const my = s.player.pos.y + Math.sin(baseAng) * MUZZLE;
            const spread = 0.25;
            const BULLET_EMOJIS = ["🚽","💀","🗿","🤡","👽","🦷","🍑","👁️","🧠","💩"];
            const BULLET_COLORS = ["#ff5fa0","#5feaff","#b8ff5f","#ffd35f","#c97aff"];
            for (let i = 0; i < s.stats.projectiles; i++) {
              const a = baseAng + (i - (s.stats.projectiles - 1) / 2) * spread;
              const crit = Math.random() < s.stats.critChance;
              s.bullets.push({
                pos: { x: mx, y: my },
                vel: { x: Math.cos(a) * 560, y: Math.sin(a) * 560 },
                dmg: s.stats.damage * (crit ? 2 : 1),
                life: 1.4, crit,
                emoji: crit ? "💥" : BULLET_EMOJIS[Math.floor(Math.random() * BULLET_EMOJIS.length)],
                rot: a,
                rotSpeed: (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10),
                trail: [],
                color: crit ? "#ffd35f" : BULLET_COLORS[Math.floor(Math.random() * BULLET_COLORS.length)],
              });
            }
            sfx.shoot();
          }
        }

        const hurtPlayer = (raw: number) => {
          if (s.iframes > 0 || !s.alive) return;
          if (Math.random() < s.stats.dodgeChance) {
            s.floats.push({ pos: { x: s.player.pos.x, y: s.player.pos.y - 40 }, text: t("game.dodge"), life: 0.6, color: "#5feaff", size: 16, vy: -60, vx: 0 });
            return;
          }
          const dmg = raw * (1 - Math.min(0.9, s.stats.armor));
          s.stats.hp -= dmg;
          s.combo = 0;
          s.comboTime = 0;
          s.hitFlash = 1;
          if (s.stats.hp <= 0 && s.alive) {
            s.alive = false;
            sfx.death();
            haptic(120);
            setScreenShake(30);
            // 1) Gratis-Revive aus "Second Life"-Meta-Upgrade (automatisch).
            if (s.freeRevives > 0) {
              s.freeRevives--;
              setChaosBanner(t("game.freeRevive"));
              setTimeout(() => setChaosBanner(null), 2200);
              setTimeout(() => {
                const st = state.current;
                if (st.alive) return;
                st.alive = true;
                st.stats.hp = st.stats.maxHp;
                st.iframes = 3;
                st.enemies = st.enemies.filter(e => e.isBoss);
                st.enemyBullets = [];
                st.combo = 0;
                sfx.levelUp();
                haptic(50);
              }, 500);
            // 2) Sonst: einmaliger Gem-Revive, falls leistbar.
            } else if (s.revivesUsed < 1 && gemsRef.current >= REVIVE_COST) {
              setTimeout(() => { if (!state.current.alive) setReviveOpen(true); }, 600);
            } else {
              setTimeout(() => finishRun(), 800);
            }
          }
        };

        // update enemies (behaviors)
        for (const e of s.enemies) {
          e.flash = Math.max(0, e.flash - dt * 4);
          const dx = s.player.pos.x - e.pos.x;
          const dy = s.player.pos.y - e.pos.y;
          const d = Math.hypot(dx, dy) || 1;
          const nx = dx / d, ny = dy / d;

          if (e.behavior === "zigzag") {
            e.phase += dt * 4;
            const px = -ny, py = nx; // perpendicular
            const wob = Math.sin(e.phase) * 1.1;
            e.pos.x += (nx + px * wob) * e.speed * dt;
            e.pos.y += (ny + py * wob) * e.speed * dt;
          } else if (e.behavior === "dasher") {
            e.dashTimer -= dt;
            if (e.dashState === "idle") {
              e.pos.x += nx * e.speed * 0.5 * dt;
              e.pos.y += ny * e.speed * 0.5 * dt;
              if (e.dashTimer <= 0) { e.dashState = "wind"; e.dashTimer = 0.4; }
            } else if (e.dashState === "wind") {
              if (e.dashTimer <= 0) {
                e.dashState = "dash"; e.dashTimer = 0.35;
                e.dashVel = { x: nx * 520, y: ny * 520 };
              }
            } else {
              e.pos.x += e.dashVel.x * dt;
              e.pos.y += e.dashVel.y * dt;
              if (e.dashTimer <= 0) { e.dashState = "idle"; e.dashTimer = 1.6 + Math.random(); }
            }
          } else if (e.behavior === "shooter") {
            // keep distance ~280
            const desired = 280;
            const dir = d > desired ? 1 : d < desired - 60 ? -1 : 0;
            e.pos.x += nx * e.speed * dir * dt;
            e.pos.y += ny * e.speed * dir * dt;
            e.shootTimer -= dt;
            if (e.shootTimer <= 0) {
              e.shootTimer = 2 + Math.random() * 1.5;
              const speed = 260;
              if (s.enemyBullets.length < MAX_ENEMY_BULLETS) {
                s.enemyBullets.push({
                  pos: { ...e.pos }, vel: { x: nx * speed, y: ny * speed },
                  life: 3.5, dmg: e.dmg * 0.7, emoji: "🪄", rot: Math.atan2(ny, nx),
                });
              }
            }
          } else if (e.behavior === "boss") {
            e.pos.x += nx * e.speed * dt;
            e.pos.y += ny * e.speed * dt;
            e.shootTimer -= dt;
            if (e.shootTimer <= 0) {
              e.shootTimer = s.perfScale < 0.8 ? 2.8 : 2.2;
              const pattern = e.bossPattern ?? "spread";
              if (pattern === "spiral") {
                // Rotating spiral — fast rotation, narrow spread
                const nBullets = s.perfScale < 0.7 ? 3 : 5;
                if (s.enemyBullets.length + nBullets <= MAX_ENEMY_BULLETS) {
                  for (let i = 0; i < nBullets; i++) {
                    const a = (i / nBullets) * Math.PI * 2 + s.time * 2.8;
                    s.enemyBullets.push({ pos: { ...e.pos }, vel: { x: Math.cos(a) * 250, y: Math.sin(a) * 250 }, life: 3.5, dmg: e.dmg * 0.45, emoji: "🚽", rot: a });
                  }
                }
              } else if (pattern === "wave") {
                // Aimed fan burst — most dangerous, aimed directly at player
                const nBullets = s.perfScale < 0.7 ? 3 : 5;
                if (s.enemyBullets.length + nBullets <= MAX_ENEMY_BULLETS) {
                  const baseA = Math.atan2(ny, nx);
                  for (let i = 0; i < nBullets; i++) {
                    const a = baseA + (i - Math.floor(nBullets / 2)) * 0.35;
                    s.enemyBullets.push({ pos: { ...e.pos }, vel: { x: Math.cos(a) * 270, y: Math.sin(a) * 270 }, life: 3.5, dmg: e.dmg * 0.6, emoji: "💪", rot: a });
                  }
                }
              } else if (pattern === "cross") {
                // Spinning cross/star — fills space, requires active dodging
                const nBullets = s.perfScale < 0.7 ? 4 : 8;
                if (s.enemyBullets.length + nBullets <= MAX_ENEMY_BULLETS) {
                  for (let i = 0; i < nBullets; i++) {
                    const a = (i / nBullets) * Math.PI * 2 + s.time * 0.6;
                    s.enemyBullets.push({ pos: { ...e.pos }, vel: { x: Math.cos(a) * 200, y: Math.sin(a) * 200 }, life: 3.8, dmg: e.dmg * 0.45, emoji: "🧠", rot: a });
                  }
                }
              } else {
                // spread (default) — symmetric ring
                const nBullets = s.perfScale < 0.7 ? 4 : 6;
                if (s.enemyBullets.length + nBullets <= MAX_ENEMY_BULLETS) {
                  for (let i = 0; i < nBullets; i++) {
                    const a = (i / nBullets) * Math.PI * 2 + s.time;
                    s.enemyBullets.push({ pos: { ...e.pos }, vel: { x: Math.cos(a) * 220, y: Math.sin(a) * 220 }, life: 3.5, dmg: e.dmg * 0.5, emoji: "💀", rot: a });
                  }
                }
              }
            }
          } else {
            // chase
            e.pos.x += nx * e.speed * dt;
            e.pos.y += ny * e.speed * dt;
          }

          if (d < (e.isBoss ? 60 : 30)) {
            hurtPlayer(e.dmg * dt * 2);
          }
        }

        // orbiters (spinning satellites)
        if (s.stats.orbiters > 0) {
          const radius = 90;
          const orbDmg = s.stats.damage * 0.5;
          for (let i = 0; i < s.stats.orbiters; i++) {
            const a = s.time * 2.2 + (i / s.stats.orbiters) * Math.PI * 2;
            const ox = s.player.pos.x + Math.cos(a) * radius;
            const oy = s.player.pos.y + Math.sin(a) * radius;
            for (const e of s.enemies) {
              if (Math.hypot(ox - e.pos.x, oy - e.pos.y) < e.size / 2 + 18) {
                e.hp -= orbDmg * dt * 6; // continuous DPS
                e.flash = 1;
                if (Math.random() < 0.3) burst({ x: ox, y: oy }, "#5feaff", 2);
              }
            }
          }
        }

        // enemy bullets
        for (const b of s.enemyBullets) {
          b.pos.x += b.vel.x * dt;
          b.pos.y += b.vel.y * dt;
          b.life -= dt;
          if (Math.hypot(b.pos.x - s.player.pos.x, b.pos.y - s.player.pos.y) < 26) {
            hurtPlayer(b.dmg);
            b.life = 0;
          }
        }
        s.enemyBullets = s.enemyBullets.filter(b => b.life > 0);


        // bullets
        for (const b of s.bullets) {
          b.trail.push({ x: b.pos.x, y: b.pos.y });
          if (b.trail.length > 6) b.trail.shift();
          b.pos.x += b.vel.x * dt;
          b.pos.y += b.vel.y * dt;
          b.rot += b.rotSpeed * dt;
          b.life -= dt;
        }
        s.bullets = s.bullets.filter(b => b.life > 0);

        // collision bullet-enemy
        for (const b of s.bullets) {
          if (b.life <= 0) continue;
          for (const e of s.enemies) {
            const dx = b.pos.x - e.pos.x;
            const dy = b.pos.y - e.pos.y;
            const hitRadius = e.size / 2 + 5;
            if (dx * dx + dy * dy < hitRadius * hitRadius) {
              e.hp -= b.dmg;
              e.flash = 1;
              s.floats.push({ pos: { x: e.pos.x, y: e.pos.y - 20 }, text: b.crit ? `${Math.floor(b.dmg)}!` : `${Math.floor(b.dmg)}`, life: 0.6, color: b.crit ? "#ffd35f" : "#fff", size: b.crit ? 22 : 16 });
              burst(b.pos, e.color, 4);
              b.life = 0;
              sfx.hit();
              break;
            }
          }
        }

        // dead enemies
        const SPLAT_EMOJIS = ["💀","🗿","🧠","👁️","🤡","💩","🥩","🦴","👽","🫠","😵","🤯","🍑","🧌","👹"];
        const SPLAT_WORDS = ["SKIBIDI!","OHIO!","RIZZED!","COOKED!","FANUM!","GYATT!","SIGMA!","L+RATIO","NPC DOWN","BRAINROT!"];
        const stillAlive: Enemy[] = [];
        for (const e of s.enemies) {
          if (e.hp <= 0) {
            s.kills++;
            s.combo++;
            s.comboTime = 4;
            const comboMultiplier = s.combo >= 30 ? 3 : s.combo >= 15 ? 2 : s.combo >= 5 ? 1.5 : 1;
            s.coins += Math.ceil((1 + (e.id === "ohio" ? 5 : 0) + (e.isBoss ? 50 : 0)) * comboMultiplier);
            if (e.isBoss) {
              s.bossesKilled++; setScreenShake(25); haptic([0, 40, 30, 40]);
              sfx.levelUp();
              s.floats.push({ pos: { x: e.pos.x, y: e.pos.y - 60 }, text: `${e.emoji} BOSS COOKED · +${s.waveXp} XP · 💎+2`, life: 2.4, color: "#ffd35f", size: 34 });
              s.wave++;
              s.waveXp = 0;
            }
            burst(e.pos, e.color, e.isBoss ? 36 : 14);
            // brutal emoji splatter — scaled by perf + capped by float budget
            const baseSplat = (e.isBoss ? 22 : 8) + Math.floor(Math.random() * 4);
            const splatCount = Math.min(
              Math.max(2, Math.floor(baseSplat * s.perfScale)),
              Math.max(0, MAX_FLOATS - s.floats.length - 2)
            );
            for (let k = 0; k < splatCount; k++) {
              const a = Math.random() * Math.PI * 2;
              const sp = 120 + Math.random() * 280;
              const emoji = SPLAT_EMOJIS[Math.floor(Math.random() * SPLAT_EMOJIS.length)];
              s.floats.push({
                pos: { x: e.pos.x, y: e.pos.y },
                text: emoji,
                life: 0.8 + Math.random() * 0.5,
                color: "#fff",
                size: 18 + Math.random() * 22,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                rot: (Math.random() - 0.5) * 8,
              });
            }
            // big center word
            if (s.floats.length < MAX_FLOATS) s.floats.push({
              pos: { x: e.pos.x, y: e.pos.y - 10 },
              text: e.isBoss ? "BOSS COOKED!!" : SPLAT_WORDS[Math.floor(Math.random() * SPLAT_WORDS.length)],
              life: e.isBoss ? 1.6 : 0.9, color: e.isBoss ? "#ffd35f" : "#ff5fa0", size: e.isBoss ? 44 : 30,
              vx: 0, vy: -60, rot: (Math.random() - 0.5) * 0.6,
            });
            sfx.hit();
            const dropCount = e.isBoss ? 20 : e.id === "ohio" ? 4 : e.id === "microwave" ? 2 : 1;
            for (let k = 0; k < dropCount; k++) {
              s.orbs.push(makeNugget(e.pos, Math.max(2, Math.ceil(e.xp * 1.8))));
            }
          } else {
            // Auto-cleanup: despawn non-boss enemies that drifted far from player
            if (!e.isBoss) {
              const ddx = e.pos.x - s.player.pos.x;
              const ddy = e.pos.y - s.player.pos.y;
              if (ddx * ddx + ddy * ddy > DESPAWN_DIST2) continue;
            }
            stillAlive.push(e);
          }
        }
        s.enemies = stillAlive;

        // Trim down to the active cap (e.g. a boss just arrived) — drop oldest non-boss.
        while (s.enemies.length > s.enemyCap) {
          const idx = s.enemies.findIndex(en => !en.isBoss);
          if (idx < 0) break;
          s.enemies.splice(idx, 1);
        }

        // Hard caps — drop oldest if anything got over budget
        if (s.bullets.length > MAX_BULLETS) s.bullets.splice(0, s.bullets.length - MAX_BULLETS);
        if (s.enemyBullets.length > MAX_ENEMY_BULLETS) s.enemyBullets.splice(0, s.enemyBullets.length - MAX_ENEMY_BULLETS);
        if (s.particles.length > MAX_PARTICLES) s.particles.splice(0, s.particles.length - MAX_PARTICLES);
        if (s.floats.length > MAX_FLOATS) s.floats.splice(0, s.floats.length - MAX_FLOATS);

        // nuggets: physics toss + gentle magnet only when close
        for (const o of s.orbs) {
          // toss physics decays
          o.pos.x += o.vx * dt;
          o.pos.y += o.vy * dt;
          o.vx *= 0.92;
          o.vy = o.vy * 0.92 + 240 * dt; // gravity-ish settle
          if (Math.abs(o.vy) < 30) o.vy = 0;
          if (Math.abs(o.vx) < 10) o.vx = 0;

          const dx = s.player.pos.x - o.pos.x;
          const dy = s.player.pos.y - o.pos.y;
          const d = Math.hypot(dx, dy) || 1;
          const magnetRange = Math.max(90, s.stats.pickupRange * 2);
          if (d < magnetRange) {
            const pull = 320 * (1 - d / magnetRange) + 100;
            o.pos.x += (dx / d) * pull * dt;
            o.pos.y += (dy / d) * pull * dt;
          }
        }
        s.orbs = s.orbs.filter(o => {
          if (Math.hypot(o.pos.x - s.player.pos.x, o.pos.y - s.player.pos.y) < 26) {
            const gained = Math.ceil(o.xp * s.stats.xpGain);
            s.xp += gained;
            s.waveXp += gained;
            s.lastXpGained = gained;
            s.lastXpAt = s.time;
            sfx.xp();
            s.floats.push({
              pos: { x: o.pos.x, y: o.pos.y - 10 },
              text: `+${gained} XP ${o.emoji}`,
              life: 0.9, color: "#b8ff5f", size: 20,
              vx: 0, vy: -90,
            });
            if (s.xp >= s.xpNeeded) {
              s.xp -= s.xpNeeded;
              s.level++;
              s.xpNeeded = Math.floor(s.xpNeeded * 1.5);
              showLevelUp();
            }
            return false;
          }
          return true;
        });

        // particles
        for (const p of s.particles) {
          p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt;
          p.vel.x *= 0.92; p.vel.y *= 0.92;
          p.life -= dt;
        }
        s.particles = s.particles.filter(p => p.life > 0);

        // floats
        for (const f of s.floats) {
          if (f.vx !== undefined || f.vy !== undefined) {
            f.pos.x += (f.vx ?? 0) * dt;
            f.pos.y += (f.vy ?? 0) * dt;
            // gravity + drag for splatter chunks
            f.vy = (f.vy ?? 0) + 600 * dt;
            f.vx = (f.vx ?? 0) * 0.96;
            if (f.rot !== undefined) f.rot += dt * 4;
          } else {
            f.pos.y -= 40 * dt;
          }
          f.life -= dt;
        }
        s.floats = s.floats.filter(f => f.life > 0);

        if (s.comboTime > 0) {
          s.comboTime = Math.max(0, s.comboTime - dt);
          if (s.comboTime === 0) s.combo = 0;
        }

        // update HUD ~6 times/sec
        if (Math.floor(s.time * 6) !== Math.floor((s.time - dt) * 6)) {
          // Musik-Intensität dynamisch: Boss > Combo > Gegnerzahl
          music.setIntensity(Math.min(1,
            0.32 + (s.bossActive ? 0.42 : 0) + Math.min(0.26, s.combo * 0.02) + Math.min(0.18, s.enemies.length * 0.012)));
          setHud({
            hp: Math.max(0, s.stats.hp), maxHp: s.stats.maxHp,
            level: s.level, xp: s.xp, xpNeeded: s.xpNeeded,
            time: Math.floor(s.time), kills: s.kills, coins: s.coins,
            wave: s.wave, waveXp: s.waveXp,
            lastXp: s.lastXpGained, lastXpAt: s.lastXpAt - s.time,
            combo: s.combo, comboTime: s.comboTime,
          });
        }
      }

      // render
      const theme = mapRef.current.theme;
      ctx.fillStyle = s.rainbow
        ? `hsl(${(s.time * 200) % 360}, 70%, 15%)`
        : theme.bg;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // ===== GIANT BRAINROT BOSS FACE (background, faded so foreground stays readable) =====
      {
        ctx.save();
        ctx.globalAlpha = 0.28;
        const t = s.time;
        const cx = CANVAS_W / 2;
        const cy = CANVAS_H / 2 - 40;
        const breathe = Math.sin(t * 1.4) * 18;
        const headW = 620;
        const headH = 760 + breathe;

        const auraHue = s.rainbow ? (t * 200) % 360 : theme.faceHue + Math.sin(t * 0.7) * 30;
        const grad = ctx.createRadialGradient(cx, cy, 60, cx, cy, 700);
        grad.addColorStop(0, `hsla(${auraHue}, 90%, 35%, 0.55)`);
        grad.addColorStop(0.4, `hsla(${(auraHue + 60) % 360}, 80%, 18%, 0.35)`);
        grad.addColorStop(1, "rgba(15,8,30,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        ctx.strokeStyle = `hsla(${auraHue}, 100%, 60%, 0.18)`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const r = 320 + i * 70 + Math.sin(t * 2 + i) * 12;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        }

        ctx.save();
        ctx.shadowBlur = 80;
        ctx.shadowColor = `hsl(${auraHue}, 100%, 55%)`;
        const headGrad = ctx.createLinearGradient(cx, cy - headH / 2, cx, cy + headH / 2);
        headGrad.addColorStop(0, "rgba(40, 18, 70, 0.85)");
        headGrad.addColorStop(0.5, "rgba(70, 25, 110, 0.8)");
        headGrad.addColorStop(1, "rgba(20, 10, 40, 0.85)");
        ctx.fillStyle = headGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, headW / 2, headH / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.beginPath();
        ctx.ellipse(cx, cy + 220, 220, 110, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `hsla(${auraHue}, 100%, 75%, 0.12)`;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 250, 200, 90, 0, 0, Math.PI * 2);
        ctx.fill();

        // === EYES that follow player ===
        const eyeOffX = 130;
        const eyeY = cy - 90;
        const px = s.player.pos.x - s.camera.x;
        const py = s.player.pos.y - s.camera.y;
        const drawEye = (ex: number) => {
          ctx.fillStyle = "rgba(0,0,0,0.75)";
          ctx.beginPath();
          ctx.ellipse(ex, eyeY, 90, 70, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#fff8e7";
          ctx.beginPath();
          ctx.ellipse(ex, eyeY, 72, 54, 0, 0, Math.PI * 2);
          ctx.fill();

          const dx = px - ex, dy = py - eyeY;
          const dist = Math.hypot(dx, dy) || 1;
          const maxOff = 32;
          const pxOff = (dx / dist) * Math.min(maxOff, dist / 8);
          const pyOff = (dy / dist) * Math.min(maxOff * 0.75, dist / 10);

          const irisHue = s.rainbow ? (t * 300) % 360 : 320;
          const irisGrad = ctx.createRadialGradient(ex + pxOff, eyeY + pyOff, 4, ex + pxOff, eyeY + pyOff, 32);
          irisGrad.addColorStop(0, `hsl(${irisHue}, 100%, 70%)`);
          irisGrad.addColorStop(1, `hsl(${(irisHue + 40) % 360}, 100%, 35%)`);
          ctx.fillStyle = irisGrad;
          ctx.beginPath();
          ctx.arc(ex + pxOff, eyeY + pyOff, 30, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#000";
          ctx.beginPath();
          ctx.arc(ex + pxOff, eyeY + pyOff, 14 + Math.sin(t * 3) * 2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "rgba(255,255,255,0.9)";
          ctx.beginPath();
          ctx.arc(ex + pxOff - 6, eyeY + pyOff - 6, 4, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "rgba(255,40,80,0.4)";
          ctx.lineWidth = 1.2;
          for (let i = 0; i < 5; i++) {
            const a = i * 1.3 + t * 0.2;
            ctx.beginPath();
            ctx.moveTo(ex + Math.cos(a) * 60, eyeY + Math.sin(a) * 45);
            ctx.lineTo(ex + Math.cos(a) * 30, eyeY + Math.sin(a) * 22);
            ctx.stroke();
          }
        };
        drawEye(cx - eyeOffX);
        drawEye(cx + eyeOffX);

        ctx.strokeStyle = `hsla(${auraHue}, 100%, 60%, 0.7)`;
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - 220, eyeY - 80 + Math.sin(t * 2) * 6);
        ctx.quadraticCurveTo(cx - 130, eyeY - 110, cx - 50, eyeY - 70);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 50, eyeY - 70);
        ctx.quadraticCurveTo(cx + 130, eyeY - 110, cx + 220, eyeY - 80 + Math.sin(t * 2 + 1) * 6);
        ctx.stroke();

        const mouthY = cy + 160;
        const mouthOpen = 30 + Math.abs(Math.sin(t * 1.8)) * 30;
        ctx.fillStyle = "#1a0510";
        ctx.beginPath();
        ctx.ellipse(cx, mouthY, 180, mouthOpen, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4e9c1";
        const teeth = 9;
        const tw = 320 / teeth;
        for (let i = 0; i < teeth; i++) {
          const tx = cx - 160 + i * tw + tw / 2;
          const th = 14 + ((i % 2) * 6);
          ctx.fillRect(tx - tw / 2 + 2, mouthY - mouthOpen + 2, tw - 4, th);
          ctx.fillRect(tx - tw / 2 + 2, mouthY + mouthOpen - th - 2, tw - 4, th);
        }

        ctx.font = "28px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const orbitEmojis = ["💀","🗿","👁️","🧠","🤡","👽","🫠"];
        for (let i = 0; i < orbitEmojis.length; i++) {
          const a = t * 0.3 + (i / orbitEmojis.length) * Math.PI * 2;
          const r = 380 + Math.sin(t + i) * 20;
          const ox = cx + Math.cos(a) * r;
          const oy = cy + Math.sin(a) * r * 0.9;
          ctx.globalAlpha = 0.35;
          ctx.fillText(orbitEmojis[i], ox, oy);
        }
        ctx.globalAlpha = 1;

        const vg = ctx.createRadialGradient(cx, cy, 200, cx, cy, 900);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, "rgba(0,0,0,0.32)");
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.restore();
      }

      // ===== WORLD SPACE (camera-translated + zoomed out) =====
      ctx.save();
      ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
      ctx.translate(-s.camera.x, -s.camera.y);

      // world bounds glow
      ctx.strokeStyle = colorWithAlpha(theme.bounds, 0.35);
      ctx.lineWidth = 6;
      ctx.shadowBlur = 30; ctx.shadowColor = theme.bounds;
      ctx.strokeRect(0, 0, WORLD_W, WORLD_H);
      ctx.shadowBlur = 0;

      // world grid — bold + dotted intersections so movement feels alive
      const camX = s.camera.x, camY = s.camera.y;
      const VW = CANVAS_W / CAMERA_ZOOM;
      const VH = CANVAS_H / CAMERA_ZOOM;
      const viewL = Math.max(0, camX - 20), viewR = Math.min(WORLD_W, camX + VW + 20);
      const viewT = Math.max(0, camY - 20), viewB = Math.min(WORLD_H, camY + VH + 20);
      // minor grid
      ctx.strokeStyle = theme.gridMinor;
      ctx.lineWidth = 1;
      const gx0 = Math.floor(camX / 60) * 60;
      const gy0 = Math.floor(camY / 60) * 60;
      for (let x = gx0; x < camX + VW + 60; x += 60) {
        ctx.beginPath(); ctx.moveTo(x, viewT); ctx.lineTo(x, viewB); ctx.stroke();
      }
      for (let y = gy0; y < camY + VH + 60; y += 60) {
        ctx.beginPath(); ctx.moveTo(viewL, y); ctx.lineTo(viewR, y); ctx.stroke();
      }
      // major grid (every 240px) — bright neon, strong parallax cues
      ctx.strokeStyle = theme.gridMajor;
      ctx.lineWidth = 2;
      ctx.shadowBlur = 8; ctx.shadowColor = theme.gridGlow;
      const Mx0 = Math.floor(camX / 240) * 240;
      const My0 = Math.floor(camY / 240) * 240;
      for (let x = Mx0; x < camX + VW + 240; x += 240) {
        ctx.beginPath(); ctx.moveTo(x, viewT); ctx.lineTo(x, viewB); ctx.stroke();
      }
      for (let y = My0; y < camY + VH + 240; y += 240) {
        ctx.beginPath(); ctx.moveTo(viewL, y); ctx.lineTo(viewR, y); ctx.stroke();
      }
      ctx.shadowBlur = 0;
      // pulsing intersection dots — strong sense of position
      ctx.fillStyle = theme.dot;
      for (let x = Mx0; x < camX + VW + 240; x += 240) {
        for (let y = My0; y < camY + VH + 240; y += 240) {
          const pulse = 2.5 + Math.sin(s.time * 3 + x * 0.01 + y * 0.01) * 1.2;
          ctx.beginPath(); ctx.arc(x, y, pulse, 0, Math.PI * 2); ctx.fill();
        }
      }
      // scattered decorative emojis — cached SPRITES (drawImage) statt fillText/font
      // pro Zelle (Font-Reparse + Text-Rendering war ein großer Per-Frame-Kostenfaktor).
      const TILE = s.perfScale < 0.8 ? 280 : 180; // weniger Deko-Zellen bei schwacher Performance
      const DECO = mapRef.current.deco;
      const tx0 = Math.floor(camX / TILE) * TILE;
      const ty0 = Math.floor(camY / TILE) * TILE;
      for (let x = tx0; x < camX + VW + TILE; x += TILE) {
        for (let y = ty0; y < camY + VH + TILE; y += TILE) {
          const h = ((x * 374761393) ^ (y * 668265263)) >>> 0;
          const emoji = DECO[h % DECO.length];
          const ox = ((h >>> 4) % 80) - 40;
          const oy = ((h >>> 11) % 80) - 40;
          const wob = Math.sin(s.time * 1.2 + h * 0.0001) * 4;
          const size = 30 + ((h >>> 21) % 14);
          const spr = getEmojiSprite(emoji, size);
          if (!spr) continue;
          ctx.globalAlpha = 0.10 + ((h >>> 17) % 8) * 0.012;
          ctx.drawImage(spr, x + ox - spr.width / 2, y + oy + wob - spr.height / 2);
        }
      }
      ctx.globalAlpha = 1;

      // drifting ambient layer (embers/leaves/stardust) — cached sprites, und bei
      // schwacher Performance komplett übersprungen (rein dekorativ).
      const amb = mapRef.current.ambient;
      if (amb && s.perfScale > 0.75) {
        const A = 230;
        const drift = ((s.time * amb.fall) % A + A) % A;
        const ax0 = Math.floor(camX / A) * A;
        const ay0 = Math.floor(camY / A) * A;
        for (let x = ax0 - A; x < camX + VW + A; x += A) {
          for (let y = ay0 - A; y < camY + VH + A; y += A) {
            const h = ((x * 2246822519) ^ (y * 3266489917)) >>> 0;
            const emoji = amb.emojis[h % amb.emojis.length];
            const oy = (h >>> 11) % A;
            const py = y + ((oy + drift) % A);
            const sway = Math.sin(s.time * 0.8 + h * 0.0004) * amb.sway;
            const tw = amb.twinkle ? 0.55 + 0.45 * Math.sin(s.time * 3 + h * 0.01) : 1;
            const spr = getEmojiSprite(emoji, amb.size + ((h >>> 23) % 6));
            if (!spr) continue;
            ctx.globalAlpha = amb.alpha * (0.6 + ((h >>> 19) % 5) * 0.1) * tw;
            ctx.drawImage(spr, x + ((h >>> 3) % A) + sway - spr.width / 2, py - spr.height / 2);
          }
        }
        ctx.globalAlpha = 1;
      }

      // big landmark props (houses / trees / planets) — populate the world. Drawn
      // here so entities/orbs render on top, giving a sense of depth.
      for (const p of worldProps) {
        if (p.x < viewL - p.size * 2 || p.x > viewR + p.size * 2 || p.y < viewT - p.size * 2 || p.y > viewB + p.size * 2) continue;
        // ground shadow
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + p.size * 0.42, p.size * 0.5, p.size * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        const spr = getEmojiSprite(p.emoji, p.size);
        if (spr) ctx.drawImage(spr, p.x - spr.width / 2, p.y + p.size * 0.42 - spr.height);
      }

      // XP orbs — solid, unmistakable neon pickups
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const o of s.orbs) {
        if (o.pos.x < viewL - 40 || o.pos.x > viewR + 40 || o.pos.y < viewT - 40 || o.pos.y > viewB + 40) continue;
        const age = s.time - o.born;
        const bob = Math.sin((s.time + o.born) * 6) * 3;
        const pulse = 1 + Math.sin(s.time * 8 + o.born * 9) * 0.12;
        const radius = 17 * pulse;
        ctx.save();
        ctx.shadowBlur = 26; ctx.shadowColor = "#7cff00";
        ctx.fillStyle = "#baff00";
        ctx.beginPath(); ctx.arc(o.pos.x, o.pos.y + bob, radius, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 8;
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#102000";
        ctx.font = "900 11px sans-serif";
        ctx.fillText("XP", o.pos.x, o.pos.y + bob + 0.5);
        ctx.restore();
        if (age < 0.25) {
          ctx.globalAlpha = 1 - age / 0.25;
          ctx.strokeStyle = "#b8ff5f"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(o.pos.x, o.pos.y + bob, 14 + age * 60, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      ctx.shadowBlur = 0;

      // enemies — beefy glow + outlined emoji for visibility
      for (const e of s.enemies) {
        if (e.pos.x < viewL - e.size * 2 || e.pos.x > viewR + e.size * 2 || e.pos.y < viewT - e.size * 2 || e.pos.y > viewB + e.size * 2) continue;
        // ground shadow → hebt Gegner vom Hintergrund ab (bei schwacher Perf aus)
        if (s.perfScale > 0.7) {
          ctx.fillStyle = "rgba(0,0,0,0.33)";
          ctx.beginPath(); ctx.ellipse(e.pos.x, e.pos.y + e.size * 0.7, e.size * 0.6, e.size * 0.22, 0, 0, Math.PI * 2); ctx.fill();
        }
        const glow = getGlowSprite(e.color, e.size * 1.45);
        if (glow) ctx.drawImage(glow, e.pos.x - glow.width / 2, e.pos.y - glow.height / 2);
        ctx.strokeStyle = e.color; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(e.pos.x, e.pos.y, e.size * 0.86, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(0,0,0,0.82)";
        ctx.beginPath(); ctx.arc(e.pos.x, e.pos.y, e.size * 0.7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.92)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.pos.x, e.pos.y, e.size * 0.72, 0, Math.PI * 2); ctx.stroke();
        const eSpr = getEmojiSprite(e.emoji, Math.floor(e.size * 1.55), e.color);
        if (eSpr) {
          ctx.drawImage(eSpr, e.pos.x - eSpr.width / 2, e.pos.y - eSpr.height / 2);
          // hit flash overlay — redraw sprite brighter
          if (e.flash > 0) {
            ctx.globalAlpha = e.flash;
            ctx.drawImage(eSpr, e.pos.x - eSpr.width / 2, e.pos.y - eSpr.height / 2);
            ctx.globalAlpha = 1;
          }
        }
        // boss crown
        if (e.isBoss) {
          ctx.font = "44px sans-serif";
          ctx.fillText("👑", e.pos.x, e.pos.y - e.size - 18);
        }
        const w = e.isBoss ? 140 : 46, pct = e.hp / e.maxHp;
        ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(e.pos.x - w / 2, e.pos.y - e.size, w, e.isBoss ? 8 : 5);
        ctx.fillStyle = pct > 0.5 ? "#7d4" : pct > 0.25 ? "#fb6" : "#f44";
        ctx.fillRect(e.pos.x - w / 2, e.pos.y - e.size, w * pct, e.isBoss ? 8 : 5);
        ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1;
        ctx.strokeRect(e.pos.x - w / 2, e.pos.y - e.size, w, e.isBoss ? 8 : 5);
      }

      // enemy bullets — cached glow sprites, rotated
      for (const b of s.enemyBullets) {
        if (b.pos.x < viewL - 30 || b.pos.x > viewR + 30 || b.pos.y < viewT - 30 || b.pos.y > viewB + 30) continue;
        const spr = getEmojiSprite(b.emoji, 22, "#ff5fa0");
        if (!spr) continue;
        ctx.save();
        ctx.translate(b.pos.x, b.pos.y);
        ctx.rotate(b.rot + s.time * 6);
        ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
        ctx.restore();
      }

      // orbiters (spinning toilets/halos around player)
      if (s.stats.orbiters > 0) {
        const radius = 90;
        const orbSpr = getEmojiSprite("🚽", 30, "#5feaff");
        for (let i = 0; orbSpr && i < s.stats.orbiters; i++) {
          const a = s.time * 2.2 + (i / s.stats.orbiters) * Math.PI * 2;
          const ox = s.player.pos.x + Math.cos(a) * radius;
          const oy = s.player.pos.y + Math.sin(a) * radius;
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(s.time * 8);
          ctx.drawImage(orbSpr, -orbSpr.width / 2, -orbSpr.height / 2);
          ctx.restore();
        }
      }

      // bullets — spinning brainrot emoji projectiles with neon trail
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const b of s.bullets) {
        if (b.pos.x < viewL - 60 || b.pos.x > viewR + 60 || b.pos.y < viewT - 60 || b.pos.y > viewB + 60) continue;
        // neon trail (ohne shadowBlur → günstig; Glow kommt vom kräftigen Kern)
        ctx.fillStyle = b.color;
        for (let i = 0; i < b.trail.length; i++) {
          const t = b.trail[i];
          const a = (i + 1) / b.trail.length;
          ctx.globalAlpha = a * 0.6;
          ctx.beginPath(); ctx.arc(t.x, t.y, 2 + a * (b.crit ? 6 : 4), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        // spinning emoji (cached glow sprite)
        const bSpr = getEmojiSprite(b.emoji, b.crit ? 30 : 22, b.color);
        if (bSpr) {
          ctx.save();
          ctx.translate(b.pos.x, b.pos.y);
          ctx.rotate(b.rot);
          ctx.drawImage(bSpr, -bSpr.width / 2, -bSpr.height / 2);
          ctx.restore();
        }
      }
      ctx.shadowBlur = 0;

      // player — shadow + halo ring + glowing emoji, dressed in socket-mounted gear
      {
        const px = s.player.pos.x, py = s.player.pos.y;
        const CHAR = 72; // ~+30% größer als zuvor (56)

        // ground shadow (Charakter steht im Raum, schwebt nicht)
        ctx.save();
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.beginPath(); ctx.ellipse(px, py + CHAR * 0.46, CHAR * 0.42, CHAR * 0.15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        const pulse = 1 + Math.sin(s.time * 6) * 0.12;
        const ringR = 46 * pulse;
        const ringGrad = ctx.createRadialGradient(px, py, 8, px, py, ringR);
        ringGrad.addColorStop(0, "rgba(95,234,255,0.5)");
        ringGrad.addColorStop(0.6, "rgba(255,95,160,0.3)");
        ringGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = ringGrad;
        ctx.beginPath(); ctx.arc(px, py, ringR, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,0.82)";
        ctx.beginPath(); ctx.arc(px, py, 42, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,1)"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(px, py, 42, 0, Math.PI * 2); ctx.stroke();

        // emoji glyph at a body socket (dx,dy) with optional rotation/mirroring
        const weapon = gearRef.current.weapon;
        const a = s.aimAngle, cosA = Math.cos(a), sinA = Math.sin(a);
        const aimingLeft = Math.abs(a) > Math.PI / 2;

        // ── Body/Head mesh (Skin) — gecachtes Sprite (drawImage) statt Live-Text ──
        const skinSpr = getEmojiSprite(skinRef.current, CHAR, "#5feaff");
        if (skinSpr) ctx.drawImage(skinSpr, px - skinSpr.width / 2, py - skinSpr.height / 2);

        // ── Waffe in der Hand, zielt mit Rückstoß (gecachtes Sprite) ──
        if (weapon) {
          const handDist = 28 - s.recoil * 9;
          const hx = px + cosA * handDist, hy = py + sinA * handDist + 8;
          const wspr = getEmojiSprite(weapon, 44);
          if (wspr) {
            ctx.save();
            ctx.translate(hx, hy);
            ctx.rotate(a);
            if (aimingLeft) ctx.scale(1, -1); // Waffe bleibt aufrecht beim Zielen nach links
            ctx.drawImage(wspr, 8 - wspr.width / 2, -wspr.height / 2);
            ctx.restore();
          }

          // Mündungsfeuer am Lauf (nur kurz beim Schuss aktiv)
          if (s.muzzleFlash > 0) {
            const MUZZLE = 50;
            const fx = px + cosA * MUZZLE, fy = py + sinA * MUZZLE;
            const fa = s.muzzleFlash / 0.07;
            ctx.save();
            ctx.globalAlpha = fa;
            ctx.fillStyle = "#fff7cc";
            ctx.beginPath(); ctx.arc(fx, fy, 5 + fa * 8, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "#ffd35f"; ctx.lineWidth = 3;
            for (let k = 0; k < 4; k++) {
              const ang = a + k * Math.PI / 2;
              ctx.beginPath(); ctx.moveTo(fx, fy);
              ctx.lineTo(fx + Math.cos(ang) * (9 + fa * 10), fy + Math.sin(ang) * (9 + fa * 10));
              ctx.stroke();
            }
            ctx.restore();
          }
        }
      }
      ctx.shadowBlur = 0;

      // particles
      for (const p of s.particles) {
        if (p.pos.x < viewL || p.pos.x > viewR || p.pos.y < viewT || p.pos.y > viewB) continue;
        ctx.globalAlpha = Math.max(0, p.life / 0.6);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.pos.x - p.size / 2, p.pos.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // floats
      for (const f of s.floats) {
        if (f.pos.x < viewL - 100 || f.pos.x > viewR + 100 || f.pos.y < viewT - 100 || f.pos.y > viewB + 100) continue;
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.6));
        ctx.font = `bold ${f.size}px Impact, sans-serif`;
        ctx.fillStyle = f.color;
        ctx.strokeStyle = "#000"; ctx.lineWidth = 3;
        if (f.rot) {
          ctx.save();
          ctx.translate(f.pos.x, f.pos.y);
          ctx.rotate(f.rot);
          ctx.strokeText(f.text, 0, 0);
          ctx.fillText(f.text, 0, 0);
          ctx.restore();
        } else {
          ctx.strokeText(f.text, f.pos.x, f.pos.y);
          ctx.fillText(f.text, f.pos.x, f.pos.y);
        }
      }
      ctx.globalAlpha = 1;

      // ===== END WORLD SPACE =====
      ctx.restore();

      // hit vignette
      if (s.hitFlash > 0) {
        const hg = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 200, CANVAS_W / 2, CANVAS_H / 2, 800);
        hg.addColorStop(0, "rgba(255,0,0,0)");
        hg.addColorStop(1, `rgba(255,0,40,${0.55 * s.hitFlash})`);
        ctx.fillStyle = hg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // ===== MINIMAP (separate overlay canvas) =====
      if (s.time - lastMinimapDraw >= 0.1) {
        lastMinimapDraw = s.time;
        const mm = minimapRef.current;
        if (mm) {
          const mctx = mm.getContext("2d");
          if (mctx) {
            const mmW = mm.width, mmH = mm.height;
            mctx.clearRect(0, 0, mmW, mmH);
            mctx.fillStyle = "rgba(0,0,0,0.55)";
            mctx.fillRect(0, 0, mmW, mmH);
            mctx.strokeStyle = "#ff5fa0"; mctx.lineWidth = 2;
            mctx.strokeRect(1, 1, mmW - 2, mmH - 2);
            const sx = mmW / WORLD_W, sy = mmH / WORLD_H;
            mctx.strokeStyle = "rgba(95,234,255,0.7)"; mctx.lineWidth = 1;
            mctx.strokeRect(s.camera.x * sx, s.camera.y * sy, CANVAS_W * sx, CANVAS_H * sy);
            mctx.fillStyle = "#ff4060";
            for (const e of s.enemies) {
              mctx.fillRect(e.pos.x * sx - 1.5, e.pos.y * sy - 1.5, 3, 3);
            }
            mctx.fillStyle = "#5feaff";
            mctx.shadowBlur = 8; mctx.shadowColor = "#5feaff";
            mctx.beginPath(); mctx.arc(s.player.pos.x * sx, s.player.pos.y * sy, 3.5, 0, Math.PI * 2); mctx.fill();
            mctx.shadowBlur = 0;
          }
        }
      }

      // capture last few seconds for "clip"
      s.clipTimer += dt;
      if (s.clipTimer > 0.75 && clipCtx) {
        s.clipTimer = 0;
        try {
          clipCtx.drawImage(canvas, 0, 0, clipCanvas.width, clipCanvas.height);
          const data = clipCanvas.toDataURL("image/jpeg", 0.45);
          s.clipFrames.push(data);
          if (s.clipFrames.length > 8) s.clipFrames.shift();
        } catch {}
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Runs ONCE per game (showLevelUp is a stable useCallback). onEnd/onClip/skin
    // are read via refs above, so the loop never tears down mid-game.
  }, [showLevelUp]);

  // shake decay
  useEffect(() => {
    if (screenShake <= 0) return;
    const t = setTimeout(() => setScreenShake(v => Math.max(0, v - 2)), 50);
    return () => clearTimeout(t);
  }, [screenShake]);

  // joystick handlers
  const joyRef = useRef<HTMLDivElement>(null);
  const [joyPos, setJoyPos] = useState({ x: 0, y: 0 });
  const onJoyStart = (e: React.PointerEvent) => {
    state.current.joystick.active = true;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    onJoyMove(e);
  };
  const onJoyMove = (e: React.PointerEvent) => {
    if (!state.current.joystick.active) return;
    const rect = joyRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const max = rect.width / 2;
    const len = Math.hypot(dx, dy);
    const nx = len > max ? (dx / len) : dx / max;
    const ny = len > max ? (dy / len) : dy / max;
    state.current.joystick.dx = nx;
    state.current.joystick.dy = ny;
    setJoyPos({ x: nx, y: ny });
  };
  const onJoyEnd = () => {
    state.current.joystick.active = false;
    state.current.joystick.dx = 0; state.current.joystick.dy = 0;
    setJoyPos({ x: 0, y: 0 });
  };

  const xPct = Math.min(100, (hud.xp / hud.xpNeeded) * 100);
  const hpPct = Math.min(100, (hud.hp / hud.maxHp) * 100);

  return (
    <div className={`relative w-full h-full overflow-hidden ${rainbowMode ? "animate-pulse-glow" : ""}`}
      style={{ transform: screenShake ? `translate(${(Math.random() - 0.5) * screenShake}px, ${(Math.random() - 0.5) * screenShake}px)` : "none" }}>
      <canvas
        ref={canvasRef} width={CANVAS_W} height={CANVAS_H}
        className="absolute inset-0 w-full h-full object-cover"
        style={{ imageRendering: "pixelated" }}
      />
      <canvas
        ref={minimapRef} width={96} height={120}
        className="absolute top-2 right-2 z-20 rounded-md border-2 border-[var(--neon-pink)]/80 shadow-[0_0_8px_var(--neon-pink)] pointer-events-none opacity-90"
        style={{ width: 58, height: 72 }}
      />

      {/* Top HUD */}
      <div className="absolute top-0 left-0 right-0 p-2 flex flex-col gap-1.5 pointer-events-none z-20 pr-[96px]">
        {/* Glass status panel: HP + Level/XP */}
        <div className="rounded-2xl bg-gradient-to-b from-black/60 to-black/25 backdrop-blur-md border border-white/10 px-2.5 py-2 flex flex-col gap-2 shadow-[0_4px_18px_rgba(0,0,0,0.5)]">
          {/* HP Bar */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-red-700 flex items-center justify-center border border-white/25 shadow-[0_0_12px_rgba(244,63,94,0.7)] shrink-0">
              <span className="text-base">❤️</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between leading-none mb-1 px-0.5">
                <span className="text-[10px] font-black tracking-wider text-rose-200" style={{ textShadow: "0 1px 2px #000" }}>HP</span>
                <span className="text-[10px] font-black text-white tabular-nums" style={{ textShadow: "0 1px 2px #000" }}>{Math.floor(hud.hp)} / {Math.floor(hud.maxHp)}</span>
              </div>
              <div className={`relative h-3.5 rounded-full bg-black/55 border border-white/10 overflow-hidden shadow-[inset_0_1px_3px_rgba(0,0,0,0.9)] ${hpPct <= 25 ? "animate-pulse" : ""}`}>
                <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ease-out"
                  style={{
                    width: `${hpPct}%`,
                    background: hpPct <= 25 ? "linear-gradient(90deg,#ff1a4b,#ff6b81)" : "linear-gradient(90deg,#e11d48,#fb3b5f,#ff7a8c)",
                    boxShadow: "0 0 10px rgba(244,63,94,0.85)",
                  }} />
                <div className="absolute inset-x-0 top-0 h-1/2 rounded-t-full bg-white/25 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Level / XP Bar */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border border-white/40 shrink-0"
              style={{
                background: "linear-gradient(135deg,#39ff14,#5feaff,#ff2ad4,#fff200,#39ff14)",
                backgroundSize: "400% 400%",
                animation: "rainbow 1.5s linear infinite",
                boxShadow: "0 0 12px #39ff14",
              }}>
              <span className="text-[11px] font-black text-white" style={{ textShadow: "0 1px 3px #000" }}>LV</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between leading-none mb-1 px-0.5 gap-2">
                <span className="text-[10px] font-black tracking-wider" style={{ color: "#a6ff6b", textShadow: "0 1px 2px #000" }}>LVL {hud.level}</span>
                <div className="flex items-center gap-1">
                  {hud.lastXpAt > -1.2 && hud.lastXp > 0 && (
                    <span key={`${hud.lastXpAt}-${hud.lastXp}`} className="text-[10px] font-black animate-pop" style={{ color: "#baff5f", textShadow: "0 1px 3px #000" }}>+{hud.lastXp}</span>
                  )}
                  <span className="text-[10px] font-black text-white/90 tabular-nums" style={{ textShadow: "0 1px 2px #000" }}>{hud.xp}/{hud.xpNeeded}</span>
                </div>
              </div>
              <div className="relative h-3.5 rounded-full bg-black/55 border border-white/10 overflow-hidden shadow-[inset_0_1px_3px_rgba(0,0,0,0.9)]">
                <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-200 ease-out"
                  style={{
                    width: `${xPct}%`,
                    background: "linear-gradient(90deg,#39ff14,#5feaff,#ff2ad4,#fff200,#39ff14)",
                    backgroundSize: "300% 100%",
                    animation: "rainbow 1.5s linear infinite",
                    boxShadow: "0 0 12px #39ff14",
                  }} />
                <div className="absolute inset-x-0 top-0 h-1/2 rounded-t-full bg-white/25 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>

        {/* Stats row */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <span className="text-xl font-black neon-text-pink leading-none tabular-nums">{mode.timeLimit > 0 ? `⏱${Math.max(0, mode.timeLimit - hud.time)}s` : `${hud.time}s`}</span>
            <span className="px-2 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] font-black neon-text-yellow tabular-nums">💀 {hud.kills}</span>
            <span className="px-2 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] font-black tabular-nums" style={{ color: "var(--neon-yellow)" }}>🪙 {hud.coins}</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="px-2 py-0.5 rounded-full bg-[var(--neon-pink)]/25 border border-[var(--neon-pink)] text-[10px] font-black" style={{ color: "var(--neon-pink)", textShadow: "0 0 6px #000" }}>W{hud.wave}</span>
            <span className="px-2 py-0.5 rounded-full bg-black/60 border text-[10px] font-black tabular-nums" style={{ borderColor: "#39ff14", color: "#39ff14", textShadow: "0 0 6px #000" }}>+{hud.waveXp}</span>
          </div>
        </div>
      </div>

      {/* Kill combo replaces the old chat and rewards aggressive play */}
      {hud.combo > 1 && (
        <div className="absolute left-1/2 -translate-x-1/2 top-[38%] z-20 pointer-events-none animate-pop text-center">
          <div className="px-4 py-1 rounded-full bg-black/45 border-2 border-[var(--neon-yellow)] shadow-[0_0_18px_var(--neon-yellow)]">
            <div className="text-xl font-black leading-none animate-rainbow-text">🔥 {hud.combo}x COMBO</div>
            <div className="text-[9px] font-black text-[var(--neon-yellow)] mt-1">
              {hud.combo >= 30 ? "3x COINS" : hud.combo >= 15 ? "2x COINS" : hud.combo >= 5 ? "1.5x COINS" : t("game.comboKeep")}
            </div>
            <div className="h-1 mt-1 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full bg-[var(--neon-yellow)] transition-all" style={{ width: `${Math.min(100, hud.comboTime * 25)}%` }} />
            </div>
          </div>
        </div>
      )}

      {/* Chaos banner */}
      {chaosBanner && (
        <div className="absolute top-1/3 left-0 right-0 text-center z-30 pointer-events-none animate-pop">
          <div className="inline-block px-6 py-3 bg-black/80 border-4 border-[var(--neon-pink)] rounded-2xl">
            <div className="text-2xl md:text-4xl font-black animate-rainbow-text animate-wiggle">{chaosBanner}</div>
          </div>
        </div>
      )}

      {/* Pause button */}
      <button
        onClick={() => setPaused(p => !p)}
        className="absolute z-30 w-9 h-9 rounded-full bg-black/70 border-2 border-[var(--neon-cyan)] text-white font-black text-sm"
        style={{ top: 120, right: 8 }}
      >{paused ? "▶" : "II"}</button>

      {/* Joystick — always visible, works with mouse on desktop too */}
      <div className="absolute bottom-6 left-6 z-20">
        <div
          ref={joyRef}
          onPointerDown={onJoyStart}
          onPointerMove={onJoyMove}
          onPointerUp={onJoyEnd}
          onPointerCancel={onJoyEnd}
          className="w-24 h-24 rounded-full bg-black/40 border-4 border-[var(--neon-pink)] relative touch-none"
        >
          <div
            className="absolute w-9 h-9 rounded-full bg-[var(--neon-pink)] shadow-[0_0_16px_var(--neon-pink)]"
            style={{
              left: `calc(50% + ${joyPos.x * 22}px - 18px)`,
              top: `calc(50% + ${joyPos.y * 22}px - 18px)`,
            }}
          />
        </div>
      </div>

      {/* Level up modal */}
      {levelUpChoices && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md flex flex-col gap-3 animate-pop">
            <div className="text-center">
              <div className="text-3xl font-black animate-rainbow-text">{t("game.levelUp")}</div>
              <div className="text-sm text-white/70">{t("game.pickUpgrade")}</div>
            </div>
            {levelUpChoices.map((u, i) => (
              <button
                key={i}
                onClick={() => pickUpgrade(u)}
                className="p-4 rounded-2xl border-4 hover:scale-105 transition-transform text-left flex items-center gap-3 active:scale-95"
                style={{
                  borderColor: RARITY_COLOR[u.rarity],
                  background: `linear-gradient(135deg, oklch(0.2 0.1 290), oklch(0.15 0.08 280))`,
                  boxShadow: `0 0 30px ${RARITY_COLOR[u.rarity]}`,
                }}
              >
                <div className="text-4xl">{u.emoji}</div>
                <div className="flex-1">
                  <div className="font-black text-white text-lg" style={{ textShadow: `0 0 8px ${RARITY_COLOR[u.rarity]}` }}>{u.name}</div>
                  <div className="text-xs text-white/80">{upgradeDesc(u)}</div>
                  <div className="text-[10px] uppercase font-black" style={{ color: RARITY_COLOR[u.rarity] }}>{u.rarity}</div>
                </div>
              </button>
            ))}
            <button onClick={rerollUpgrades} disabled={gems < rerollCost}
              className="mt-1 w-full py-3 rounded-xl border-2 border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 neon-text-cyan font-black text-sm active:scale-95 transition-transform disabled:opacity-35">
              {t("game.reroll", { n: rerollCost })}
            </button>
          </div>
        </div>
      )}

      {reviveOpen && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/88 backdrop-blur-sm p-4 animate-pop">
          <div className="text-6xl animate-wiggle">💀</div>
          <div className="text-3xl font-black animate-rainbow-text">{t("game.oneMore")}</div>
          <div className="text-sm text-white/70 text-center max-w-xs">{t("game.reviveDesc")}</div>
          <button onClick={doRevive} className="chaos-btn px-8 py-4 text-xl active:[&]:chaos-btn-active">
            {t("game.continue", { n: REVIVE_COST })}
          </button>
          <button onClick={declineRevive} className="text-white/60 underline text-sm font-black">
            {t("game.noThanks", { n: reviveCountdown })}
          </button>
        </div>
      )}

      {paused && !levelUpChoices && !reviveOpen && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-black/80" onClick={() => setPaused(false)}>
          <div className="text-5xl font-black animate-rainbow-text">{t("game.paused")}</div>
          <button
            onClick={(e) => { e.stopPropagation(); setMuted(audioState.toggle()); }}
            className="px-4 py-2 rounded-full bg-black/70 border-2 border-[var(--neon-cyan)] neon-text-cyan font-black text-sm active:scale-95 transition-transform"
          >
            {muted ? t("game.soundOff") : t("game.soundOn")}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); finishRun(); }}
            className="px-4 py-2 rounded-full bg-black/70 border-2 border-[var(--neon-pink)] neon-text-pink font-black text-sm active:scale-95 transition-transform"
          >
            {t("game.quit")}
          </button>
          <div className="text-xs text-white/60">{t("game.tapResume")}</div>
        </div>
      )}
    </div>
  );
}
