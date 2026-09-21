import type { PlayerStats } from "./types";
import { getLang } from "./i18n";

/**
 * Pre-Run-Booster — Einmal-Verbrauchsgegenstände, mit Diamanten gekauft und für
 * die NÄCHSTE Runde "scharf gestellt". Erzeugen wiederkehrende Gem-Nachfrage pro Session.
 */
export interface Booster {
  id: string;
  emoji: string;
  name: { en: string; de: string };
  desc: { en: string; de: string };
  gemCost: number;
  coinMult?: number;                       // multipliziert die Run-Coins
  freeRevives?: number;                     // zusätzliche Gratis-Revives in diesem Run
  applyStats?: (s: PlayerStats) => void;    // einmalige Stat-Boni zum Run-Start
}

export const BOOSTERS: Booster[] = [
  {
    id: "coins2x", emoji: "🪙", gemCost: 15, coinMult: 2,
    name: { en: "Double Coins", de: "Doppelte Coins" },
    desc: { en: "2× coins for the next run", de: "2× Coins in der nächsten Runde" },
  },
  {
    id: "xp2x", emoji: "🌟", gemCost: 12,
    name: { en: "Double XP", de: "Doppelte XP" },
    desc: { en: "2× XP for the next run", de: "2× XP in der nächsten Runde" },
    applyStats: (s) => { s.xpGain *= 2; },
  },
  {
    id: "iron", emoji: "🛡️", gemCost: 20, freeRevives: 1,
    name: { en: "Iron Start", de: "Eisen-Start" },
    desc: { en: "+100 HP & +1 free revive", de: "+100 LP & +1 Gratis-Revive" },
    applyStats: (s) => { s.maxHp += 100; s.hp = s.maxHp; },
  },
];

export const boosterName = (b: Booster) => b.name[getLang()];
export const boosterDesc = (b: Booster) => b.desc[getLang()];

/** Stat-Boni aller scharf gestellten Booster auf die Start-Stats anwenden. */
export function applyBoosters(stats: PlayerStats, ids: string[] | undefined) {
  if (!ids?.length) return;
  for (const b of BOOSTERS) if (ids.includes(b.id)) b.applyStats?.(stats);
}

/** Kombinierter Coin-Multiplikator aus Boostern (Produkt). */
export const boostCoinMult = (ids: string[] | undefined): number =>
  (ids ?? []).reduce((m, id) => m * (BOOSTERS.find(b => b.id === id)?.coinMult ?? 1), 1);

/** Summe zusätzlicher Gratis-Revives aus Boostern. */
export const boostRevives = (ids: string[] | undefined): number =>
  (ids ?? []).reduce((n, id) => n + (BOOSTERS.find(b => b.id === id)?.freeRevives ?? 0), 0);
