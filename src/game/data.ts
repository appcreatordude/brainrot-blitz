import type { Upgrade, Rarity } from "./types";
import { getLang } from "./i18n";

export type EnemyBehavior = "chase" | "zigzag" | "dasher" | "shooter" | "boss";
export type BossPattern = "spread" | "spiral" | "wave" | "cross";

export interface SkinDef {
  id: string;
  name: string;
  emoji: string;
  price: number;        // Coin-Preis (-1 = nicht mit Coins kaufbar)
  rarity: Rarity;
  gemPrice?: number;    // gesetzt = exklusiv mit Diamanten kaufbar (Flex-Skins)
}

export const SKINS: SkinDef[] = [
  { id: "default",    name: "Default Goon",      emoji: "🤡", price: 0,     rarity: "common" },
  { id: "cat",        name: "Mewing Cat",         emoji: "😺", price: 500,   rarity: "common" },
  { id: "dog",        name: "Chad Doggo",         emoji: "🐶", price: 500,   rarity: "common" },
  { id: "monkey",     name: "Banana Goblin",      emoji: "🐵", price: 700,   rarity: "common" },
  { id: "sigma",      name: "Sigma Male",         emoji: "🗿", price: 800,   rarity: "rare" },
  { id: "frog",       name: "Based Frog",         emoji: "🐸", price: 1000,  rarity: "rare" },
  { id: "ninja",      name: "Stealth Ninja",      emoji: "🥷", price: 1200,  rarity: "rare" },
  { id: "pizza",      name: "Pizza Pope",         emoji: "🍕", price: 1200,  rarity: "rare" },
  { id: "burger",     name: "Fanum Burger",       emoji: "🍔", price: 1300,  rarity: "rare" },
  { id: "zombie",     name: "NPC Zombie",         emoji: "🧟", price: 1500,  rarity: "rare" },
  { id: "ghost",      name: "Ghostly Goon",       emoji: "👻", price: 1700,  rarity: "rare" },
  { id: "owl",        name: "Wise Goonsayer",     emoji: "🦉", price: 1800,  rarity: "rare" },
  { id: "bomb",       name: "Boom Boom",          emoji: "💣", price: 2000,  rarity: "rare" },
  { id: "panda",      name: "Sleepy Sigma",       emoji: "🐼", price: 2000,  rarity: "rare" },
  { id: "skull",      name: "Bone Goon",          emoji: "💀", price: 2200,  rarity: "rare" },
  { id: "fox",        name: "Sly Foxer",          emoji: "🦊", price: 2200,  rarity: "rare" },
  { id: "rizz",       name: "Rizzler",            emoji: "😎", price: 2500,  rarity: "epic" },
  { id: "octopus",    name: "Tentacle Tax",       emoji: "🐙", price: 2800,  rarity: "epic" },
  { id: "shark",      name: "Gyatt Shark",        emoji: "🦈", price: 3200,  rarity: "epic" },
  { id: "knight",     name: "Sigma Knight",       emoji: "🤺", price: 3500,  rarity: "epic" },
  { id: "robot",      name: "Sigma Bot 9000",     emoji: "🤖", price: 3800,  rarity: "epic" },
  { id: "wolf",       name: "Lone Wolf",          emoji: "🐺", price: 4200,  rarity: "epic" },
  { id: "pirate",     name: "Booty Pirate",       emoji: "🏴‍☠️", price: 4600,  rarity: "epic" },
  { id: "alien",      name: "Alpha Alien",        emoji: "👽", price: 4800,  rarity: "epic" },
  { id: "vampire",    name: "Vamp Rizzler",       emoji: "🧛", price: 5200,  rarity: "epic" },
  { id: "wizard",     name: "Mewing Wizard",      emoji: "🧙", price: 5600,  rarity: "epic" },
  { id: "tiger",      name: "Tiger Rizz",         emoji: "🐯", price: 6500,  rarity: "epic" },
  { id: "lion",       name: "Alpha Lion",         emoji: "🦁", price: 7000,  rarity: "epic" },
  { id: "demon",      name: "Cursed Demon",       emoji: "😈", price: 7500,  rarity: "epic" },
  { id: "skibidi",    name: "Skibidi Toilet",     emoji: "🚽", price: 8000,  rarity: "legendary" },
  { id: "fire",       name: "Fire Lord",          emoji: "🔥", price: 10000, rarity: "legendary" },
  { id: "joker",      name: "Wild Card",          emoji: "🃏", price: 12000, rarity: "legendary" },
  { id: "astronaut",  name: "Space Goon",         emoji: "🧑‍🚀", price: 14000, rarity: "legendary" },
  { id: "ohio",       name: "Mr Ohio",            emoji: "👹", price: 16000, rarity: "legendary" },
  { id: "devil",      name: "Pure Evil",          emoji: "👿", price: 18000, rarity: "legendary" },
  { id: "ufo",        name: "UFO Sigma",          emoji: "🛸", price: 20000, rarity: "legendary" },
  { id: "unicorn",    name: "Rainbow Unicorn",    emoji: "🦄", price: 24000, rarity: "legendary" },
  { id: "dragon",     name: "Brainrot Dragon",    emoji: "🐲", price: 28000, rarity: "legendary" },
  { id: "crown",      name: "King of Ohio",       emoji: "👑", price: 35000, rarity: "legendary" },
  // ── 💎 MYTHIC: exklusiv mit Diamanten — die ultimativen Flex-Skins ──────────
  { id: "diamond_goon",   name: "Diamond Goon",    emoji: "💠", price: -1, gemPrice: 200, rarity: "legendary" },
  { id: "galaxy_brain",   name: "Galaxy Brain",    emoji: "🌌", price: -1, gemPrice: 280, rarity: "legendary" },
  { id: "golden_god",     name: "Golden God",      emoji: "🏆", price: -1, gemPrice: 350, rarity: "legendary" },
  { id: "cosmic_rizz",    name: "Cosmic Rizzler",  emoji: "☄️", price: -1, gemPrice: 450, rarity: "legendary" },
  { id: "ultra_instinct", name: "Ultra Instinct",  emoji: "⚡", price: -1, gemPrice: 600, rarity: "legendary" },
  { id: "the_goat",       name: "THE GOAT",        emoji: "🐐", price: -1, gemPrice: 900, rarity: "legendary" },
];

export interface EnemyDef {
  id: string;
  name: string;
  emoji: string;
  hp: number;
  speed: number;
  dmg: number;
  xp: number;
  color: string;
  behavior?: EnemyBehavior;
  size?: number;
  bossPattern?: BossPattern;
  bossAnnounce?: string;
}

// Regular enemy roster (no bosses here)
export const ENEMIES: EnemyDef[] = [
  { id: "fridge",    name: "Sigma Refrigerator",  emoji: "🧊", hp: 30,  speed: 40,  dmg: 8,  xp: 3,  color: "#9ad",    behavior: "chase"   },
  { id: "goblin",    name: "Tax Fraud Goblin",     emoji: "👺", hp: 18,  speed: 75,  dmg: 5,  xp: 2,  color: "#7d4",    behavior: "chase"   },
  { id: "croissant", name: "Croissant Demon",      emoji: "🥐", hp: 22,  speed: 60,  dmg: 6,  xp: 2,  color: "#fb6",    behavior: "zigzag"  },
  { id: "bat",       name: "Skibidi Bat",          emoji: "🦇", hp: 14,  speed: 110, dmg: 4,  xp: 2,  color: "#c97aff", behavior: "zigzag"  },
  { id: "dasher",    name: "Rizz Sprinter",        emoji: "👟", hp: 26,  speed: 60,  dmg: 9,  xp: 3,  color: "#5feaff", behavior: "dasher"  },
  { id: "microwave", name: "Skibidi Microwave",    emoji: "📺", hp: 55,  speed: 35,  dmg: 10, xp: 5,  color: "#f4d",    behavior: "shooter" },
  { id: "wizard",    name: "Cursed Wizard NPC",    emoji: "🧙", hp: 40,  speed: 28,  dmg: 7,  xp: 4,  color: "#7f5fff", behavior: "shooter" },
  { id: "ghost",     name: "Sus Ghost",            emoji: "👻", hp: 20,  speed: 90,  dmg: 6,  xp: 3,  color: "#dff",    behavior: "zigzag"  },
  { id: "spider",    name: "Gyatt Spider",         emoji: "🕷️", hp: 35,  speed: 95,  dmg: 8,  xp: 4,  color: "#a3f",    behavior: "dasher"  },
  { id: "ufo",       name: "Ohio UFO",             emoji: "🛸", hp: 70,  speed: 45,  dmg: 12, xp: 7,  color: "#5fffaa", behavior: "shooter" },
  { id: "ohio",      name: "Ohio Beast",           emoji: "👹", hp: 90,  speed: 50,  dmg: 15, xp: 10, color: "#f33",    behavior: "chase"   },
];

// 8-boss rotating roster — difficulty escalates each full rotation (+30% stats per loop)
export const BOSS_ROSTER: EnemyDef[] = [
  {
    id: "ohio_lord", name: "MEGA OHIO LORD", emoji: "🗿",
    hp: 800, speed: 38, dmg: 20, xp: 50, color: "#ffd35f",
    behavior: "boss", size: 110,
    bossPattern: "spread",
    bossAnnounce: "👑 MEGA OHIO LORD HAS ARRIVED 👑",
  },
  {
    id: "skibidi_king", name: "SKIBIDI KING", emoji: "🚽",
    hp: 650, speed: 60, dmg: 17, xp: 55, color: "#5feaff",
    behavior: "boss", size: 100,
    bossPattern: "spiral",
    bossAnnounce: "🚽 SKIBIDI KING INCOMING 🚽",
  },
  {
    id: "sigma_titan", name: "SIGMA TITAN", emoji: "💪",
    hp: 1400, speed: 22, dmg: 28, xp: 65, color: "#ff5fa0",
    behavior: "boss", size: 130,
    bossPattern: "wave",
    bossAnnounce: "💪 SIGMA TITAN RISES — TANK UP 💪",
  },
  {
    id: "italian_chef", name: "ITALIAN BRAINROT CHEF", emoji: "👨‍🍳",
    hp: 900, speed: 44, dmg: 22, xp: 60, color: "#fb6",
    behavior: "boss", size: 108,
    bossPattern: "cross",
    bossAnnounce: "🍕 ITALIAN BRAINROT CHEF — MAMA MIA 🍕",
  },
  {
    id: "gigachad_prime", name: "GIGACHAD PRIME", emoji: "😤",
    hp: 1200, speed: 52, dmg: 26, xp: 70, color: "#c97aff",
    behavior: "boss", size: 115,
    bossPattern: "spread",
    bossAnnounce: "😤 GIGACHAD PRIME IS UNDEFEATED 😤",
  },
  {
    id: "banana_overlord", name: "BANANA OVERLORD", emoji: "🍌",
    hp: 750, speed: 72, dmg: 19, xp: 65, color: "#ffe033",
    behavior: "boss", size: 98,
    bossPattern: "spiral",
    bossAnnounce: "🍌 BANANA OVERLORD HAS GONE WILD 🍌",
  },
  {
    id: "void_ohio", name: "VOID OHIO", emoji: "🌑",
    hp: 1800, speed: 30, dmg: 34, xp: 80, color: "#7b5fff",
    behavior: "boss", size: 124,
    bossPattern: "wave",
    bossAnnounce: "🌑 VOID OHIO CONSUMES ALL 🌑",
  },
  {
    id: "brainrot_god", name: "ULTIMATE BRAINROT GOD", emoji: "🧠",
    hp: 2600, speed: 46, dmg: 42, xp: 100, color: "#ff4444",
    behavior: "boss", size: 140,
    bossPattern: "cross",
    bossAnnounce: "🧠 THE ULTIMATE BRAINROT GOD HAS AWAKENED 🧠",
  },
];

export const UPGRADES: Upgrade[] = [
  // ── COMMON ──────────────────────────────────────────────────────────────────
  { id: "dmg1",    name: "Sigma Damage",      emoji: "💪", desc: "+25% damage. Pure rizz.",                   rarity: "common",    apply: s => { s.damage *= 1.25; } },
  { id: "spd1",    name: "Gyatt Speed",       emoji: "🏃", desc: "+15% move speed.",                          rarity: "common",    apply: s => { s.speed *= 1.15; } },
  { id: "atk1",    name: "Skibidi Fire Rate", emoji: "🔥", desc: "+20% attack speed.",                        rarity: "common",    apply: s => { s.attackSpeed *= 1.2; } },
  { id: "pickup1", name: "Vacuum Aura",       emoji: "🧲", desc: "+50 pickup range.",                         rarity: "common",    apply: s => { s.pickupRange += 50; } },
  { id: "hp1",     name: "Ohio Heart",        emoji: "❤️", desc: "+30 max HP & heal 30.",                     rarity: "common",    apply: s => { s.maxHp += 30; s.hp = Math.min(s.maxHp, s.hp + 30); } },
  // ── RARE ────────────────────────────────────────────────────────────────────
  { id: "crit1",   name: "Mewing Crit",       emoji: "🦷", desc: "+15% crit chance.",                         rarity: "rare",      apply: s => { s.critChance += 0.15; } },
  { id: "xp1",     name: "Brainrot Boost",    emoji: "🧠", desc: "+30% XP gain.",                             rarity: "rare",      apply: s => { s.xpGain *= 1.3; } },
  { id: "regen1",  name: "Mewing Regen",      emoji: "🩹", desc: "Regen +2 HP/sec.",                          rarity: "rare",      apply: s => { s.regen += 2; } },
  { id: "armor1",  name: "Sigma Armor",       emoji: "🛡️", desc: "-20% damage taken.",                        rarity: "rare",      apply: s => { s.armor += 0.2; } },
  { id: "magnet",  name: "Mega Magnet",       emoji: "💠", desc: "+150 pickup range & +15% XP.",              rarity: "rare",      apply: s => { s.pickupRange += 150; s.xpGain *= 1.15; } },
  { id: "spd2",    name: "Zoomies",           emoji: "⚡", desc: "+25% move & +10% attack speed.",            rarity: "rare",      apply: s => { s.speed *= 1.25; s.attackSpeed *= 1.1; } },
  // ── EPIC ────────────────────────────────────────────────────────────────────
  { id: "heal1",   name: "Full Send Heal",    emoji: "💖", desc: "Heal to full HP.",                          rarity: "epic",      apply: s => { s.hp = s.maxHp; } },
  { id: "proj1",   name: "Bussin Bullet",     emoji: "✨", desc: "+1 projectile.",                            rarity: "epic",      apply: s => { s.projectiles += 1; } },
  { id: "critdmg", name: "Sheesh Crits",      emoji: "💥", desc: "+10% crit chance +15% damage.",            rarity: "epic",      apply: s => { s.damage *= 1.15; s.critChance += 0.1; } },
  { id: "orbit1",  name: "Orbiting Toilets",  emoji: "🚽", desc: "+1 spinning toilet orbiter.",              rarity: "epic",      apply: s => { s.orbiters += 1; } },
  { id: "dodge1",  name: "NPC Dodge",         emoji: "💨", desc: "+15% dodge chance.",                       rarity: "epic",      apply: s => { s.dodgeChance += 0.15; } },
  { id: "regen2",  name: "Mega Regen",        emoji: "💚", desc: "+3 HP/sec & +20 max HP.",                  rarity: "epic",      apply: s => { s.regen += 3; s.maxHp += 20; s.hp = Math.min(s.maxHp, s.hp + 20); } },
  { id: "tank",    name: "Sigma Tank",        emoji: "🪨", desc: "+50 max HP & -10% dmg taken.",             rarity: "epic",      apply: s => { s.maxHp += 50; s.hp += 50; s.armor += 0.1; } },
  { id: "dmg2",    name: "OHIO Damage",       emoji: "🌋", desc: "+50% damage. Unhinged.",                   rarity: "epic",      apply: s => { s.damage *= 1.5; } },
  { id: "proj2",   name: "Triple Threat",     emoji: "🎯", desc: "+2 projectiles. Spread the rizz.",         rarity: "epic",      apply: s => { s.projectiles += 2; } },
  // ── LEGENDARY ───────────────────────────────────────────────────────────────
  { id: "orbit2",  name: "Flush Halo",        emoji: "🌀", desc: "+2 orbiters & +10% damage.",               rarity: "legendary", apply: s => { s.orbiters += 2; s.damage *= 1.1; } },
  { id: "cursed1", name: "CURSED FANUM TAX",  emoji: "💀", desc: "2× damage but -20% max HP.",               rarity: "legendary", apply: s => { s.damage *= 2; s.maxHp *= 0.8; s.hp = Math.min(s.hp, s.maxHp); } },
  { id: "cursed2", name: "RIZZLER MODE",      emoji: "👑", desc: "+3 projectiles. Absolute menace.",         rarity: "legendary", apply: s => { s.projectiles += 3; } },
  { id: "godmode", name: "GOD OF OHIO",       emoji: "🗿", desc: "+40% all stats. COOKED.",                  rarity: "legendary", apply: s => { s.damage *= 1.4; s.speed *= 1.4; s.attackSpeed *= 1.4; s.maxHp += 40; s.hp = Math.min(s.maxHp, s.hp + 40); } },
  { id: "invincible", name: "SIGMA SHIELD",   emoji: "🔮", desc: "+30% dodge & -25% dmg taken & +2 regen.", rarity: "legendary", apply: s => { s.dodgeChance += 0.3; s.armor += 0.25; s.regen += 2; } },
];

export const CHAOS_EVENTS = [
  "🚨 OHIO MODE ACTIVATED 🚨",
  "💀 SKIBIDI ATTACK 💀",
  "🔥 EVERYTHING IS ON FIRE 🔥",
  "🌀 GRAVITY REVERSED",
  "👹 BOSS RUSH",
  "🧠 BRAINROT OVERLOAD",
  "🚽 FLUSH STORM",
  "📺 STATIC INTERFERENCE",
  "💰 LOOT GOBLIN RAID",
  "🌈 RAINBOW MODE",
  "⚡ SIGMA SURGE — SPEED BOOST",
  "🍌 BANANA OVERLOAD — SLIP HAZARD",
  "👾 NPC INVASION",
  "🌑 VOID PULSE — DARKNESS FALLS",
  "🎯 FANUM TAX — COIN DRAIN",
];

export const RARITY_COLOR: Record<Rarity, string> = {
  common:    "var(--common)",
  rare:      "var(--rare)",
  epic:      "var(--epic)",
  legendary: "var(--legendary)",
};

// Deutsche Upgrade-Beschreibungen (Namen bleiben Brainrot-Slang — identisch in DE).
const UPGRADE_DESC_DE: Record<string, string> = {
  dmg1:    "+25% Schaden. Pure Rizz.",
  spd1:    "+15% Tempo.",
  atk1:    "+20% Angriffstempo.",
  pickup1: "+50 Aufsammel-Reichweite.",
  hp1:     "+30 max. LP & heile 30.",
  crit1:   "+15% Krit-Chance.",
  xp1:     "+30% XP-Gewinn.",
  regen1:  "Regen +2 LP/Sek.",
  armor1:  "-20% erlittener Schaden.",
  magnet:  "+150 Reichweite & +15% XP.",
  spd2:    "+25% Tempo & +10% Angriffstempo.",
  heal1:   "Voll heilen.",
  proj1:   "+1 Projektil.",
  critdmg: "+10% Krit & +15% Schaden.",
  orbit1:  "+1 kreisende Toilette.",
  dodge1:  "+15% Ausweichchance.",
  regen2:  "+3 LP/Sek & +20 max. LP.",
  tank:    "+50 max. LP & -10% Schaden.",
  dmg2:    "+50% Schaden. Komplett drüber.",
  proj2:   "+2 Projektile. Verteil den Rizz.",
  orbit2:  "+2 Orbiter & +10% Schaden.",
  cursed1: "2× Schaden, aber -20% max. LP.",
  cursed2: "+3 Projektile. Absolute Bedrohung.",
  godmode: "+40% auf alle Stats. COOKED.",
  invincible: "+30% Ausweichen, -25% Schaden, +2 Regen.",
};

/** Lokalisierte Upgrade-Beschreibung (DE-Map mit EN-Fallback). */
export const upgradeDesc = (u: Upgrade): string =>
  getLang() === "de" ? (UPGRADE_DESC_DE[u.id] ?? u.desc) : u.desc;

// Deutsche Chaos-Events (gleiche Reihenfolge; Brainrot-Begriffe bleiben).
const CHAOS_EVENTS_DE = [
  "🚨 OHIO-MODUS AKTIVIERT 🚨",
  "💀 SKIBIDI-ANGRIFF 💀",
  "🔥 ALLES BRENNT 🔥",
  "🌀 SCHWERKRAFT UMGEKEHRT",
  "👹 BOSS-ANSTURM",
  "🧠 BRAINROT-ÜBERLADUNG",
  "🚽 SPÜL-STURM",
  "📺 STATIK-STÖRUNG",
  "💰 LOOT-GOBLIN-ÜBERFALL",
  "🌈 REGENBOGEN-MODUS",
  "⚡ SIGMA-SCHUB — TEMPO-BOOST",
  "🍌 BANANEN-CHAOS — RUTSCHGEFAHR",
  "👾 NPC-INVASION",
  "🌑 VOID-PULS — DUNKELHEIT NAHT",
  "🎯 FANUM-STEUER — COIN-ABZUG",
];

/** Lokalisierte Chaos-Event-Liste. */
export const chaosEvents = (): string[] => getLang() === "de" ? CHAOS_EVENTS_DE : CHAOS_EVENTS;

// Deutsche Boss-Ansagen (Brainrot-Namen bleiben).
const BOSS_ANNOUNCE_DE: Record<string, string> = {
  ohio_lord:       "👑 MEGA OHIO LORD IST DA 👑",
  skibidi_king:    "🚽 SKIBIDI KING IM ANMARSCH 🚽",
  sigma_titan:     "💪 SIGMA TITAN ERHEBT SICH — AUFTANKEN 💪",
  italian_chef:    "🍕 ITALIAN BRAINROT CHEF — MAMMA MIA 🍕",
  gigachad_prime:  "😤 GIGACHAD PRIME IST UNBESIEGT 😤",
  banana_overlord: "🍌 BANANA OVERLORD DREHT DURCH 🍌",
  void_ohio:       "🌑 VOID OHIO VERSCHLINGT ALLES 🌑",
  brainrot_god:    "🧠 DER ULTIMATIVE BRAINROT GOTT ERWACHT 🧠",
};

/** Lokalisierte Boss-Ansage (DE-Map mit EN-Fallback aus dem EnemyDef). */
export const bossAnnounceFor = (def: EnemyDef): string =>
  (getLang() === "de" ? BOSS_ANNOUNCE_DE[def.id] : undefined) ?? def.bossAnnounce ?? "👑 BOSS";
