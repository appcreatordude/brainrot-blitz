import type { Upgrade, Rarity } from "./types";

export const ENEMIES = [
  { id: "fridge", name: "Sigma Refrigerator", emoji: "🧊", hp: 30, speed: 40, dmg: 8, xp: 3, color: "#9ad" },
  { id: "goblin", name: "Tax Fraud Goblin", emoji: "👺", hp: 18, speed: 70, dmg: 5, xp: 2, color: "#7d4" },
  { id: "croissant", name: "Croissant Demon", emoji: "🥐", hp: 22, speed: 55, dmg: 6, xp: 2, color: "#fb6" },
  { id: "microwave", name: "Skibidi Microwave", emoji: "📺", hp: 45, speed: 35, dmg: 10, xp: 5, color: "#f4d" },
  { id: "ohio", name: "Ohio Beast", emoji: "👹", hp: 80, speed: 50, dmg: 15, xp: 10, color: "#f33" },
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
