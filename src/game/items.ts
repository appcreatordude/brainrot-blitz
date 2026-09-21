import type { PlayerStats, Rarity } from "./types";

/**
 * Waffen-System (ersetzt das frühere Ausrüstungs-/Anzieh-System).
 * Es gibt nur noch EINEN Slot: die Waffe. Sie wird ausgerüstet, gibt echte
 * Kampf-Stats, lässt sich mit Coins aufleveln und im Markt handeln.
 */
export type ItemSlot = "weapon";

export const ITEM_SLOTS: { slot: ItemSlot; emoji: string }[] = [
  { slot: "weapon", emoji: "⚔️" },
];

export interface ItemDef {
  id: string;
  name: string;
  emoji: string;
  slot: ItemSlot;
  rarity: Rarity;
  apply: (s: PlayerStats, level: number) => void;
  blurb: { en: string; de: string };
}

export const ITEM_DEFS: ItemDef[] = [
  // ── COMMON ──────────────────────────────────────────────────────────────────
  { id: "knife",  name: "Rusty Blade",   emoji: "🔪", slot: "weapon", rarity: "common",    apply: (s, l) => { s.damage *= 1 + 0.1 * l; }, blurb: { en: "+10% damage / lvl", de: "+10% Schaden / Lv" } },
  { id: "pistol", name: "Goon Pistol",   emoji: "🔫", slot: "weapon", rarity: "common",    apply: (s, l) => { s.attackSpeed *= 1 + 0.07 * l; }, blurb: { en: "+7% fire rate / lvl", de: "+7% Feuerrate / Lv" } },
  { id: "bat",    name: "Sigma Bat",     emoji: "🏏", slot: "weapon", rarity: "common",    apply: (s, l) => { s.damage *= 1 + 0.08 * l; s.speed *= 1 + 0.02 * l; }, blurb: { en: "+8% dmg & +2% speed / lvl", de: "+8% Schaden & +2% Tempo / Lv" } },
  // ── RARE ────────────────────────────────────────────────────────────────────
  { id: "dagger", name: "Shadow Dagger", emoji: "🗡️", slot: "weapon", rarity: "rare",      apply: (s, l) => { s.damage *= 1 + 0.09 * l; s.critChance += 0.02 * l; }, blurb: { en: "+9% dmg & +2% crit / lvl", de: "+9% Schaden & +2% Krit / Lv" } },
  { id: "bow",    name: "Triple Bow",    emoji: "🏹", slot: "weapon", rarity: "rare",      apply: (s, l) => { s.projectiles += 1; s.damage *= 1 + 0.05 * l; }, blurb: { en: "+1 projectile, +5% dmg / lvl", de: "+1 Projektil, +5% Schaden / Lv" } },
  { id: "axe",    name: "Ohio Axe",      emoji: "🪓", slot: "weapon", rarity: "rare",      apply: (s, l) => { s.damage *= 1 + 0.13 * l; }, blurb: { en: "+13% damage / lvl", de: "+13% Schaden / Lv" } },
  // ── EPIC ────────────────────────────────────────────────────────────────────
  { id: "swords", name: "Rizz Blades",   emoji: "⚔️", slot: "weapon", rarity: "epic",      apply: (s, l) => { s.damage *= 1 + 0.14 * l; s.critChance += 0.025 * l; }, blurb: { en: "+14% dmg & +2.5% crit / lvl", de: "+14% Schaden & +2,5% Krit / Lv" } },
  { id: "hammer", name: "Mega Hammer",   emoji: "🔨", slot: "weapon", rarity: "epic",      apply: (s, l) => { s.damage *= 1 + 0.18 * l; }, blurb: { en: "+18% damage / lvl", de: "+18% Schaden / Lv" } },
  { id: "boomer", name: "Gyatt Rang",    emoji: "🪃", slot: "weapon", rarity: "epic",      apply: (s, l) => { s.attackSpeed *= 1 + 0.1 * l; s.damage *= 1 + 0.06 * l; }, blurb: { en: "+10% rate & +6% dmg / lvl", de: "+10% Feuerrate & +6% Schaden / Lv" } },
  // ── LEGENDARY ───────────────────────────────────────────────────────────────
  { id: "trident", name: "God Trident",  emoji: "🔱", slot: "weapon", rarity: "legendary", apply: (s, l) => { s.damage *= 1 + 0.2 * l; s.critChance += 0.03 * l; }, blurb: { en: "+20% dmg & +3% crit / lvl", de: "+20% Schaden & +3% Krit / Lv" } },
  { id: "cluster", name: "Cluster Nuke", emoji: "🧨", slot: "weapon", rarity: "legendary", apply: (s, l) => { s.projectiles += 2; s.damage *= 1 + 0.08 * l; }, blurb: { en: "+2 projectiles, +8% dmg / lvl", de: "+2 Projektile, +8% Schaden / Lv" } },
  { id: "laser",  name: "Plasma Laser",  emoji: "⚡", slot: "weapon", rarity: "legendary", apply: (s, l) => { s.attackSpeed *= 1 + 0.14 * l; s.damage *= 1 + 0.1 * l; }, blurb: { en: "+14% rate & +10% dmg / lvl", de: "+14% Feuerrate & +10% Schaden / Lv" } },
];

export interface OwnedItem {
  uid: string;
  defId: string;
  level: number;
}

export const MAX_ITEM_LEVEL = 10;

export const itemDef = (defId: string): ItemDef | undefined => ITEM_DEFS.find(d => d.id === defId);

const RARITY_RANK: Record<Rarity, number> = { common: 1, rare: 2, epic: 3, legendary: 4 };

// Ab diesem Level kosten Upgrades DIAMANTEN statt Coins (klarer Gem-Sink → Kaufanreiz).
export const UPGRADE_GEM_LEVEL = 5;
export const upgradeIsGem = (level: number) => level >= UPGRADE_GEM_LEVEL;

/** Coin-Kosten für das nächste Level (Level < UPGRADE_GEM_LEVEL). */
export function itemUpgradeCost(def: ItemDef, level: number): number {
  return Math.round(120 * RARITY_RANK[def.rarity] * Math.pow(level, 1.5));
}

/** Diamant-Kosten für High-Level-Upgrades (Level >= UPGRADE_GEM_LEVEL). */
export function itemUpgradeGemCost(def: ItemDef, level: number): number {
  return Math.round(RARITY_RANK[def.rarity] * level * 2.2);
}

/** Verkaufswert (Coins) einer Waffe. */
export function itemSellValue(def: ItemDef, level: number): number {
  return Math.round(150 * RARITY_RANK[def.rarity] * (1 + (level - 1) * 0.6));
}

/** Ausgerüstete Waffe auf die Start-Stats anwenden. */
export function applyItems(stats: PlayerStats, equipped: Record<string, string> | undefined, inventory: OwnedItem[] | undefined) {
  if (!equipped || !inventory) return;
  const uid = equipped.weapon;
  if (!uid) return;
  const it = inventory.find(i => i.uid === uid);
  const def = it && itemDef(it.defId);
  if (it && def) def.apply(stats, it.level);
}

// ── Waffen-Crates (Gacha) ───────────────────────────────────────────────────────
export interface CrateDef {
  id: string;
  emoji: string;
  name: { en: string; de: string };
  weights: Partial<Record<Rarity, number>>;
  coinCost?: number;
  gemCost?: number;
}

export const CRATES: CrateDef[] = [
  { id: "common_crate", emoji: "📦", name: { en: "Goon Crate", de: "Goon-Kiste" },     weights: { common: 70, rare: 28, epic: 2 },     coinCost: 1200 },
  { id: "epic_crate",   emoji: "🎁", name: { en: "Sigma Crate", de: "Sigma-Kiste" },   weights: { rare: 55, epic: 38, legendary: 7 },   coinCost: 6000 },
  { id: "myth_crate",   emoji: "💎", name: { en: "Cosmic Crate", de: "Kosmos-Kiste" }, weights: { epic: 60, legendary: 40 },            gemCost: 90 },
];

let uidCounter = 0;
const newUid = (): string => {
  try { if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID(); } catch { /* noop */ }
  return `it_${Date.now().toString(36)}_${(uidCounter++).toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
};

const pickRarity = (weights: Partial<Record<Rarity, number>>): Rarity => {
  const entries = Object.entries(weights) as [Rarity, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [rar, w] of entries) { if ((r -= w) <= 0) return rar; }
  return entries[0][0];
};

const rollFromWeights = (weights: Partial<Record<Rarity, number>>): OwnedItem => {
  const rarity = pickRarity(weights);
  const pool = ITEM_DEFS.filter(d => d.rarity === rarity);
  const def = pool[Math.floor(Math.random() * pool.length)] ?? ITEM_DEFS[0];
  return { uid: newUid(), defId: def.id, level: 1 };
};

/** Öffnet eine Crate → eine zufällige Waffe (Level 1). */
export const rollItem = (crate: CrateDef): OwnedItem => rollFromWeights(crate.weights);

/** Erstellt eine frische Waffen-Instanz (für Markt-Käufe etc.). */
export const makeItem = (defId: string, level: number): OwnedItem => ({ uid: newUid(), defId, level });

/** Waffen-Drops als Run-Belohnung — pro Boss eine Chance; Seltenheit steigt mit Score. */
export function rollRunDrops(bossesKilled: number, score: number): OwnedItem[] {
  const drops: OwnedItem[] = [];
  const weights: Partial<Record<Rarity, number>> =
    score >= 20000 ? { rare: 28, epic: 47, legendary: 25 } :
    score >= 8000  ? { common: 22, rare: 46, epic: 27, legendary: 5 } :
                     { common: 55, rare: 35, epic: 10 };
  const rolls = Math.min(5, bossesKilled);
  for (let i = 0; i < rolls; i++) {
    if (Math.random() < 0.55) drops.push(rollFromWeights(weights));
  }
  return drops;
}
