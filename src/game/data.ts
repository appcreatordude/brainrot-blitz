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
  { id: "ghost", name: "Sus Ghost", emoji: "👻", hp: 20, speed: 90, dmg: 6, xp: 3, color: "#dff", behavior: "zigzag" },
  { id: "spider", name: "Gyatt Spider", emoji: "🕷️", hp: 35, speed: 95, dmg: 8, xp: 4, color: "#a3f", behavior: "dasher" },
  { id: "ufo", name: "Ohio UFO", emoji: "🛸", hp: 70, speed: 45, dmg: 12, xp: 7, color: "#5fffaa", behavior: "shooter" },
  { id: "ohio", name: "Ohio Beast", emoji: "👹", hp: 90, speed: 50, dmg: 15, xp: 10, color: "#f33", behavior: "chase" },
  { id: "boss", name: "MEGA OHIO LORD", emoji: "🗿", hp: 800, speed: 38, dmg: 20, xp: 50, color: "#ffd35f", behavior: "boss", size: 110 },
];

export const UPGRADES: Upgrade[] = [
  { id: "dmg1", name: "Sigma Damage", emoji: "💪", desc: "+25% damage. Pure rizz.", rarity: "common", apply: s => { s.damage *= 1.25; } },
  { id: "spd1", name: "Gyatt Speed", emoji: "🏃", desc: "+15% move speed.", rarity: "common", apply: s => { s.speed *= 1.15; } },
  { id: "atk1", name: "Skibidi Fire Rate", emoji: "🔥", desc: "+20% attack speed.", rarity: "common", apply: s => { s.attackSpeed *= 1.2; } },
  { id: "hp1", name: "Ohio Heart", emoji: "❤️", desc: "+30 max HP & heal.", rarity: "rare", apply: s => { s.maxHp += 30; s.hp = Math.min(s.maxHp, s.hp + 30); } },
  { id: "heal1", name: "Full Send Heal", emoji: "💖", desc: "Heal to full HP. Refreshed.", rarity: "epic", apply: s => { s.hp = s.maxHp; } },
  { id: "proj1", name: "Extra Bussin Bullet", emoji: "✨", desc: "+1 projectile.", rarity: "epic", apply: s => { s.projectiles += 1; } },
  { id: "crit1", name: "Mewing Crit", emoji: "🦷", desc: "+15% crit chance.", rarity: "rare", apply: s => { s.critChance += 0.15; } },
  { id: "critdmg", name: "Sheesh Crit DMG", emoji: "💥", desc: "Crits hit harder (+50% dmg).", rarity: "epic", apply: s => { s.damage *= 1.15; s.critChance += 0.1; } },
  { id: "pickup1", name: "Vacuum Aura", emoji: "🧲", desc: "+50 pickup range.", rarity: "common", apply: s => { s.pickupRange += 50; } },
  { id: "xp1", name: "Brainrot Boost", emoji: "🧠", desc: "+30% XP gain.", rarity: "rare", apply: s => { s.xpGain *= 1.3; } },
  { id: "orbit1", name: "Orbiting Toilets", emoji: "🚽", desc: "+1 spinning toilet around you.", rarity: "epic", apply: s => { s.orbiters += 1; } },
  { id: "orbit2", name: "Flush Halo", emoji: "🌀", desc: "+2 orbiters. Maximum flush.", rarity: "legendary", apply: s => { s.orbiters += 2; s.damage *= 1.1; } },
  { id: "regen1", name: "Mewing Regen", emoji: "🩹", desc: "Regen +1 HP / sec.", rarity: "rare", apply: s => { s.regen += 1; } },
  { id: "armor1", name: "Sigma Armor", emoji: "🛡️", desc: "-20% damage taken.", rarity: "rare", apply: s => { s.armor += 0.2; } },
  { id: "dodge1", name: "NPC Dodge", emoji: "💨", desc: "+15% dodge chance.", rarity: "epic", apply: s => { s.dodgeChance += 0.15; } },
  { id: "cursed1", name: "CURSED FANUM TAX", emoji: "💀", desc: "DOUBLE damage but -20% HP. WORTH IT.", rarity: "legendary", apply: s => { s.damage *= 2; s.maxHp *= 0.8; s.hp = Math.min(s.hp, s.maxHp); } },
  { id: "cursed2", name: "RIZZLER MODE", emoji: "👑", desc: "+3 projectiles. Insane.", rarity: "legendary", apply: s => { s.projectiles += 3; } },
  { id: "regen2", name: "Mega Regen", emoji: "💚", desc: "+2 HP/sec & +20 max HP.", rarity: "epic", apply: s => { s.regen += 2; s.maxHp += 20; s.hp = Math.min(s.maxHp, s.hp + 20); } },
  { id: "spd2", name: "Zoomies", emoji: "💨", desc: "+25% move & +10% atk speed.", rarity: "epic", apply: s => { s.speed *= 1.25; s.attackSpeed *= 1.1; } },
  { id: "tank", name: "Sigma Tank", emoji: "🛡️", desc: "+50 max HP & -10% dmg taken.", rarity: "epic", apply: s => { s.maxHp += 50; s.hp += 50; s.armor += 0.1; } },
  { id: "magnet", name: "Mega Magnet", emoji: "🧲", desc: "+150 pickup range & +15% XP.", rarity: "rare", apply: s => { s.pickupRange += 150; s.xpGain *= 1.15; } },
  { id: "dmg2", name: "OHIO Damage", emoji: "🔥", desc: "+50% damage. Unhinged.", rarity: "epic", apply: s => { s.damage *= 1.5; } },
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
  { id: "cat", name: "Mewing Cat", emoji: "😺", price: 150, rarity: "common" as Rarity },
  { id: "dog", name: "Chad Doggo", emoji: "🐶", price: 150, rarity: "common" as Rarity },
  { id: "monkey", name: "Banana Goblin", emoji: "🐵", price: 200, rarity: "common" as Rarity },
  { id: "sigma", name: "Sigma Male", emoji: "🗿", price: 200, rarity: "rare" as Rarity },
  { id: "frog", name: "Based Frog", emoji: "🐸", price: 250, rarity: "rare" as Rarity },
  { id: "ninja", name: "Stealth Ninja", emoji: "🥷", price: 300, rarity: "rare" as Rarity },
  { id: "pizza", name: "Pizza Pope", emoji: "🍕", price: 300, rarity: "rare" as Rarity },
  { id: "burger", name: "Fanum Burger", emoji: "🍔", price: 300, rarity: "rare" as Rarity },
  { id: "zombie", name: "NPC Zombie", emoji: "🧟", price: 350, rarity: "rare" as Rarity },
  { id: "ghost", name: "Ghostly Goon", emoji: "👻", price: 400, rarity: "rare" as Rarity },
  { id: "owl", name: "Wise Goonsayer", emoji: "🦉", price: 400, rarity: "rare" as Rarity },
  { id: "bomb", name: "Boom Boom", emoji: "💣", price: 450, rarity: "rare" as Rarity },
  { id: "panda", name: "Sleepy Sigma", emoji: "🐼", price: 450, rarity: "rare" as Rarity },
  { id: "skull", name: "Bone Goon", emoji: "💀", price: 500, rarity: "rare" as Rarity },
  { id: "fox", name: "Sly Foxer", emoji: "🦊", price: 500, rarity: "rare" as Rarity },
  { id: "rizz", name: "Rizzler", emoji: "😎", price: 500, rarity: "epic" as Rarity },
  { id: "octopus", name: "Tentacle Tax", emoji: "🐙", price: 550, rarity: "epic" as Rarity },
  { id: "shark", name: "Gyatt Shark", emoji: "🦈", price: 600, rarity: "epic" as Rarity },
  { id: "knight", name: "Sigma Knight", emoji: "🤺", price: 600, rarity: "epic" as Rarity },
  { id: "robot", name: "Sigma Bot 9000", emoji: "🤖", price: 650, rarity: "epic" as Rarity },
  { id: "wolf", name: "Lone Wolf", emoji: "🐺", price: 700, rarity: "epic" as Rarity },
  { id: "pirate", name: "Booty Pirate", emoji: "🏴‍☠️", price: 750, rarity: "epic" as Rarity },
  { id: "alien", name: "Alpha Alien", emoji: "👽", price: 750, rarity: "epic" as Rarity },
  { id: "vampire", name: "Vamp Rizzler", emoji: "🧛", price: 800, rarity: "epic" as Rarity },
  { id: "wizard", name: "Mewing Wizard", emoji: "🧙", price: 850, rarity: "epic" as Rarity },
  { id: "tiger", name: "Tiger Rizz", emoji: "🐯", price: 950, rarity: "epic" as Rarity },
  { id: "skibidi", name: "Skibidi Toilet", emoji: "🚽", price: 999, rarity: "legendary" as Rarity },
  { id: "lion", name: "Alpha Lion", emoji: "🦁", price: 1000, rarity: "epic" as Rarity },
  { id: "demon", name: "Cursed Demon", emoji: "😈", price: 1100, rarity: "epic" as Rarity },
  { id: "fire", name: "Fire Lord", emoji: "🔥", price: 1200, rarity: "legendary" as Rarity },
  { id: "joker", name: "Wild Card", emoji: "🃏", price: 1300, rarity: "legendary" as Rarity },
  { id: "astronaut", name: "Space Goon", emoji: "🧑‍🚀", price: 1400, rarity: "legendary" as Rarity },
  { id: "ohio", name: "Mr Ohio", emoji: "👹", price: 1500, rarity: "legendary" as Rarity },
  { id: "devil", name: "Pure Evil", emoji: "👿", price: 1600, rarity: "legendary" as Rarity },
  { id: "ufo", name: "UFO Sigma", emoji: "🛸", price: 1700, rarity: "legendary" as Rarity },
  { id: "unicorn", name: "Rainbow Unicorn", emoji: "🦄", price: 1800, rarity: "legendary" as Rarity },
  { id: "dragon", name: "Brainrot Dragon", emoji: "🐲", price: 2000, rarity: "legendary" as Rarity },
  { id: "crown", name: "King of Ohio", emoji: "👑", price: 2500, rarity: "legendary" as Rarity },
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
