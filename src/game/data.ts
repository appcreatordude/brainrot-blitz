import type { Upgrade, Rarity } from "./types";

export type EnemyBehavior = "chase" | "zigzag" | "dasher" | "shooter" | "boss";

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
}

export const ENEMIES: EnemyDef[] = [
  { id: "fridge", name: "Sigma Refrigerator", emoji: "🧊", hp: 30, speed: 40, dmg: 8, xp: 3, color: "#9ad", behavior: "chase" },
  { id: "goblin", name: "Tax Fraud Goblin", emoji: "👺", hp: 18, speed: 75, dmg: 5, xp: 2, color: "#7d4", behavior: "chase" },
  { id: "croissant", name: "Croissant Demon", emoji: "🥐", hp: 22, speed: 60, dmg: 6, xp: 2, color: "#fb6", behavior: "zigzag" },
  { id: "bat", name: "Skibidi Bat", emoji: "🦇", hp: 14, speed: 110, dmg: 4, xp: 2, color: "#c97aff", behavior: "zigzag" },
  { id: "dasher", name: "Rizz Sprinter", emoji: "👟", hp: 26, speed: 60, dmg: 9, xp: 3, color: "#5feaff", behavior: "dasher" },
  { id: "microwave", name: "Skibidi Microwave", emoji: "📺", hp: 55, speed: 35, dmg: 10, xp: 5, color: "#f4d", behavior: "shooter" },
  { id: "wizard", name: "Cursed Wizard NPC", emoji: "🧙", hp: 40, speed: 28, dmg: 7, xp: 4, color: "#7f5fff", behavior: "shooter" },
  { id: "ohio", name: "Ohio Beast", emoji: "👹", hp: 90, speed: 50, dmg: 15, xp: 10, color: "#f33", behavior: "chase" },
  { id: "boss", name: "MEGA OHIO LORD", emoji: "🗿", hp: 800, speed: 38, dmg: 20, xp: 50, color: "#ffd35f", behavior: "boss", size: 110 },
];

export const UPGRADES: Upgrade[] = [
  { id: "dmg1", name: "Sigma Damage", emoji: "💪", desc: "+25% damage. Pure rizz.", rarity: "common", apply: s => { s.damage *= 1.25; } },
  { id: "spd1", name: "Gyatt Speed", emoji: "🏃", desc: "+15% move speed.", rarity: "common", apply: s => { s.speed *= 1.15; } },
  { id: "atk1", name: "Skibidi Fire Rate", emoji: "🔥", desc: "+20% attack speed.", rarity: "common", apply: s => { s.attackSpeed *= 1.2; } },
  { id: "hp1", name: "Ohio Heart", emoji: "❤️", desc: "+30 max HP & heal.", rarity: "rare", apply: s => { s.maxHp += 30; s.hp = Math.min(s.maxHp, s.hp + 30); } },
  { id: "proj1", name: "Extra Bussin Bullet", emoji: "✨", desc: "+1 projectile.", rarity: "epic", apply: s => { s.projectiles += 1; } },
  { id: "crit1", name: "Mewing Crit", emoji: "🦷", desc: "+15% crit chance.", rarity: "rare", apply: s => { s.critChance += 0.15; } },
  { id: "pickup1", name: "Vacuum Aura", emoji: "🧲", desc: "+50 pickup range.", rarity: "common", apply: s => { s.pickupRange += 50; } },
  { id: "xp1", name: "Brainrot Boost", emoji: "🧠", desc: "+30% XP gain.", rarity: "rare", apply: s => { s.xpGain *= 1.3; } },
  { id: "orbit1", name: "Orbiting Toilets", emoji: "🚽", desc: "+1 spinning toilet around you.", rarity: "epic", apply: s => { s.orbiters += 1; } },
  { id: "orbit2", name: "Flush Halo", emoji: "🌀", desc: "+2 orbiters. Maximum flush.", rarity: "legendary", apply: s => { s.orbiters += 2; s.damage *= 1.1; } },
  { id: "regen1", name: "Mewing Regen", emoji: "🩹", desc: "Regen +1 HP / sec.", rarity: "rare", apply: s => { s.regen += 1; } },
  { id: "armor1", name: "Sigma Armor", emoji: "🛡️", desc: "-20% damage taken.", rarity: "rare", apply: s => { s.armor += 0.2; } },
  { id: "dodge1", name: "NPC Dodge", emoji: "💨", desc: "+15% dodge chance.", rarity: "epic", apply: s => { s.dodgeChance += 0.15; } },
  { id: "cursed1", name: "CURSED FANUM TAX", emoji: "💀", desc: "DOUBLE damage but -20% HP. WORTH IT.", rarity: "legendary", apply: s => { s.damage *= 2; s.maxHp *= 0.8; s.hp = Math.min(s.hp, s.maxHp); } },
  { id: "cursed2", name: "RIZZLER MODE", emoji: "👑", desc: "+3 projectiles. Insane.", rarity: "legendary", apply: s => { s.projectiles += 3; } },
];

export const CHAT_MESSAGES = [
  "skibidi sigma 🚽", "no way bro 💀💀💀", "RATIO + L", "this is so ohio", "bussin fr",
  "gyatt damn", "rizz overload 🔥", "fanum taxed", "mewing right now", "sheeeesh",
  "POV: you're cooked", "real ones know", "skill issue tbh", "what the helly",
  "i'm in tears 😭", "this clip going viral", "TIKTOK INCOMING", "respectfully... mid",
  "🚽🚽🚽🚽🚽", "CHAT IS THIS REAL", "i'm sigma you're beta", "ohio behavior",
  "based and rizzpilled", "L + ratio + skibidi", "MOMMY", "what the sigma 💀",
];

export const CHAT_USERS = ["skibidi420", "ohio_king", "rizzler99", "sigma_male", "gyatt_lover", "fanum_taxer", "brainrot_bot", "tiktok_npc", "mewing_max", "based_chad", "ohioBeast", "💀💀💀"];

export const SKINS = [
  { id: "default", name: "Default Goon", emoji: "🤡", price: 0, rarity: "common" as Rarity },
  { id: "sigma", name: "Sigma Male", emoji: "🗿", price: 200, rarity: "rare" as Rarity },
  { id: "rizz", name: "Rizzler", emoji: "😎", price: 500, rarity: "epic" as Rarity },
  { id: "ohio", name: "Mr Ohio", emoji: "👹", price: 1500, rarity: "legendary" as Rarity },
  { id: "skibidi", name: "Skibidi Toilet", emoji: "🚽", price: 999, rarity: "legendary" as Rarity },
  { id: "alien", name: "Alpha Alien", emoji: "👽", price: 750, rarity: "epic" as Rarity },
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
];

export const RARITY_COLOR: Record<Rarity, string> = {
  common: "var(--common)",
  rare: "var(--rare)",
  epic: "var(--epic)",
  legendary: "var(--legendary)",
};
