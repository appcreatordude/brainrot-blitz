import type { PlayerStats } from "./types";
import { getLang } from "./i18n";

/**
 * Permanente Meta-Upgrades — mit Diamanten gekauft, gelten in JEDER Runde.
 * Das ist die "echte" Verwendung für Gems: dauerhafte Stärke statt nur Skins.
 *
 * `apply` modifiziert die Start-Stats vor dem Run. Spezielle Effekte (Coin-Boost,
 * Gratis-Revives) haben kein `apply`, sondern werden über Helfer unten ausgelesen.
 */
export interface MetaUpgrade {
  id: string;
  emoji: string;
  name: { en: string; de: string };
  desc: { en: string; de: string };
  maxLevel: number;
  baseCost: number; // Gems für Level 1
  costMul: number;  // Kostenfaktor je weiteres Level
  apply?: (s: PlayerStats, level: number) => void;
}

export const META_UPGRADES: MetaUpgrade[] = [
  {
    id: "damage", emoji: "🗡️", maxLevel: 10, baseCost: 40, costMul: 1.4,
    name: { en: "Power Surge", de: "Power-Schub" },
    desc: { en: "+10% damage per level", de: "+10% Schaden pro Level" },
    apply: (s, l) => { s.damage *= 1 + 0.1 * l; },
  },
  {
    id: "hp", emoji: "❤️", maxLevel: 10, baseCost: 35, costMul: 1.38,
    name: { en: "Iron Body", de: "Eisen-Körper" },
    desc: { en: "+20 max HP per level", de: "+20 max. LP pro Level" },
    apply: (s, l) => { s.maxHp += 20 * l; },
  },
  {
    id: "speed", emoji: "👟", maxLevel: 6, baseCost: 50, costMul: 1.5,
    name: { en: "Sigma Sprint", de: "Sigma-Sprint" },
    desc: { en: "+5% move speed per level", de: "+5% Tempo pro Level" },
    apply: (s, l) => { s.speed *= 1 + 0.05 * l; },
  },
  {
    id: "atkspd", emoji: "⚡", maxLevel: 6, baseCost: 60, costMul: 1.5,
    name: { en: "Rapid Fire", de: "Schnellfeuer" },
    desc: { en: "+6% attack speed per level", de: "+6% Angriffstempo pro Level" },
    apply: (s, l) => { s.attackSpeed *= 1 + 0.06 * l; },
  },
  {
    id: "pickup", emoji: "🧲", maxLevel: 6, baseCost: 30, costMul: 1.4,
    name: { en: "Magnet Core", de: "Magnet-Kern" },
    desc: { en: "+15% pickup range per level", de: "+15% Aufsammel-Reichweite pro Level" },
    apply: (s, l) => { s.pickupRange *= 1 + 0.15 * l; },
  },
  {
    id: "xp", emoji: "⭐", maxLevel: 8, baseCost: 45, costMul: 1.4,
    name: { en: "Big Brain", de: "Mega-Hirn" },
    desc: { en: "+8% XP gain per level", de: "+8% XP-Gewinn pro Level" },
    apply: (s, l) => { s.xpGain *= 1 + 0.08 * l; },
  },
  {
    id: "crit", emoji: "🎯", maxLevel: 6, baseCost: 50, costMul: 1.45,
    name: { en: "Lucky Hits", de: "Glückstreffer" },
    desc: { en: "+3% crit chance per level", de: "+3% Krit-Chance pro Level" },
    apply: (s, l) => { s.critChance += 0.03 * l; },
  },
  {
    id: "armor", emoji: "🛡️", maxLevel: 6, baseCost: 55, costMul: 1.5,
    name: { en: "Tank Plating", de: "Panzerung" },
    desc: { en: "+4% damage reduction per level", de: "+4% Schadensreduktion pro Level" },
    apply: (s, l) => { s.armor += 0.04 * l; },
  },
  {
    id: "regen", emoji: "❤️‍🩹", maxLevel: 6, baseCost: 45, costMul: 1.45,
    name: { en: "Regen Field", de: "Regenerations-Feld" },
    desc: { en: "+0.5 HP/s regen per level", de: "+0,5 LP/s Regeneration pro Level" },
    apply: (s, l) => { s.regen += 0.5 * l; },
  },
  {
    id: "proj", emoji: "🔱", maxLevel: 2, baseCost: 350, costMul: 2.2,
    name: { en: "Extra Shot", de: "Extra-Schuss" },
    desc: { en: "+1 starting projectile per level", de: "+1 Start-Projektil pro Level" },
    apply: (s, l) => { s.projectiles += l; },
  },
  {
    id: "greed", emoji: "🪙", maxLevel: 8, baseCost: 40, costMul: 1.4,
    name: { en: "Golden Touch", de: "Goldene Hand" },
    desc: { en: "+12% coins earned per level", de: "+12% Coins pro Level" },
    // Spezialeffekt — siehe getCoinMultiplier()
  },
  {
    id: "revive", emoji: "😇", maxLevel: 2, baseCost: 150, costMul: 2.5,
    name: { en: "Second Life", de: "Zweites Leben" },
    desc: { en: "+1 FREE revive each run per level", de: "+1 GRATIS-Revive pro Runde je Level" },
    // Spezialeffekt — siehe getStartRevives()
  },
];

export const metaName = (u: MetaUpgrade) => u.name[getLang()];
export const metaDesc = (u: MetaUpgrade) => u.desc[getLang()];

/** Gems-Kosten für das nächste Level (owned = aktuell besessenes Level). */
export const metaCost = (u: MetaUpgrade, owned: number) =>
  Math.round(u.baseCost * Math.pow(u.costMul, owned));

/** Wendet alle gekauften Stat-Upgrades auf die Start-Stats an. */
export function applyMetaUpgrades(stats: PlayerStats, owned: Record<string, number> | undefined) {
  for (const u of META_UPGRADES) {
    const lvl = owned?.[u.id] ?? 0;
    if (lvl > 0 && u.apply) u.apply(stats, lvl);
  }
  stats.armor = Math.min(0.9, stats.armor);
  stats.hp = stats.maxHp; // mit voller (ggf. erhöhter) HP starten
}

/** Coin-Multiplikator aus dem "Golden Touch"-Upgrade. */
export const getCoinMultiplier = (owned: Record<string, number> | undefined) =>
  1 + 0.12 * (owned?.greed ?? 0);

/** Anzahl Gratis-Revives pro Runde aus dem "Second Life"-Upgrade. */
export const getStartRevives = (owned: Record<string, number> | undefined) =>
  owned?.revive ?? 0;
