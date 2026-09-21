export type Rarity = "common" | "rare" | "epic" | "legendary";

export interface Upgrade {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  rarity: Rarity;
  apply: (s: PlayerStats) => void;
}

export interface PlayerStats {
  maxHp: number;
  hp: number;
  speed: number;
  damage: number;
  attackSpeed: number; // shots per sec
  projectiles: number;
  pickupRange: number;
  critChance: number;
  xpGain: number;
  orbiters: number;
  regen: number;
  armor: number;       // 0..0.9 damage reduction
  dodgeChance: number;
}

export interface LeaderboardEntry {
  name: string;
  score: number;
  time: number;
  kills: number;
  date: number;
  skin: string;
}

export interface DailyQuest {
  id: string;
  desc: string;
  emoji: string;
  goal: number;
  stat: "kills" | "time" | "score" | "bosses";
  rewardCoins: number;
  rewardGems: number;
}

export const DAILY_QUESTS: DailyQuest[] = [
  { id: "q_kills",  desc: "Kill 75 enemies in one run",   emoji: "⚔️", goal: 75,   stat: "kills",  rewardCoins: 150, rewardGems: 0 },
  { id: "q_time",   desc: "Survive 90 seconds",           emoji: "⏱️", goal: 90,   stat: "time",   rewardCoins: 100, rewardGems: 5 },
  { id: "q_score",  desc: "Score 2,500 points",           emoji: "🏆", goal: 2500, stat: "score",  rewardCoins: 200, rewardGems: 5 },
  { id: "q_bosses", desc: "Defeat 1 boss",                emoji: "👑", goal: 1,    stat: "bosses", rewardCoins: 300, rewardGems: 10 },
];

export interface SaveData {
  highScore: number;
  totalRuns: number;
  totalKills: number;
  totalBossesKilled: number;
  coins: number;
  gems: number;
  battlePassXp: number;
  ownedSkins: string[];
  equippedSkin: string;
  lastDailyClaim: number;
  dailyStreak: number;
  unlockedItems: string[];
  leaderboard: LeaderboardEntry[];
  playerName: string;
  claimedPassTiers: number[];
  premiumUntil: number; // Timestamp, bis wann Premium aktiv ist (0 = nie). 30-Tage-Pass.
  unlockedAchievements: string[];
  lastWheelSpin: number;
  selectedMap: string;
  selectedMode: string;
  // Daily quests
  dailyQuestProgress: Record<string, number>; // questId → best stat this day
  dailyQuestsClaimed: string[];               // questIds claimed today
  questsLastReset: number;                    // timestamp of last daily reset
  // Permanent meta-upgrades bought with gems (id → owned level)
  metaUpgrades: Record<string, number>;
  // Pre-run boosters armed for the next run (consumed on run start)
  armedBoosts: string[];
  // Character gear: owned item instances + equipped item uid per slot
  inventory: { uid: string; defId: string; level: number }[];
  equipped: Record<string, string>; // slot → item uid ("" = empty)
  // UI language ("" = not yet chosen → auto-detect on first load)
  language: "" | "en" | "de";
  // Performance mode: caps graphics quality for weaker devices
  perfMode: boolean;
}

export const defaultStats = (): PlayerStats => ({
  maxHp: 100,
  hp: 100,
  speed: 180,
  damage: 10,
  attackSpeed: 1.5,
  projectiles: 1,
  pickupRange: 60,
  critChance: 0.05,
  xpGain: 1,
  orbiters: 0,
  regen: 0,
  armor: 0,
  dodgeChance: 0,
});

export const defaultSave = (): SaveData => ({
  highScore: 0,
  totalRuns: 0,
  totalKills: 0,
  totalBossesKilled: 0,
  coins: 0,
  gems: 100, // 100 starting gems for better new player experience
  battlePassXp: 0,
  ownedSkins: ["default"],
  equippedSkin: "default",
  lastDailyClaim: 0,
  dailyStreak: 0,
  unlockedItems: [],
  leaderboard: [],
  playerName: "",
  claimedPassTiers: [],
  premiumUntil: 0,
  unlockedAchievements: [],
  lastWheelSpin: 0,
  selectedMap: "streets",
  selectedMode: "endless",
  dailyQuestProgress: {},
  dailyQuestsClaimed: [],
  questsLastReset: 0,
  metaUpgrades: {},
  armedBoosts: [],
  // Start-Waffe, damit das Waffensystem von Anfang an sicht- & spürbar ist.
  inventory: [{ uid: "starter_knife", defId: "knife", level: 1 }],
  equipped: { weapon: "starter_knife" },
  language: "",
  perfMode: false,
});

// ── Premium Pass (30-Tage-Abo) ─────────────────────────────────────────────────
export const PREMIUM_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

/** Premium gilt als aktiv, solange `premiumUntil` in der Zukunft liegt. */
export function isPremiumActive(s: Pick<SaveData, "premiumUntil">): boolean {
  return (s.premiumUntil ?? 0) > Date.now();
}

/** Verbleibende Premium-Tage (aufgerundet, min. 0). */
export function premiumDaysLeft(s: Pick<SaveData, "premiumUntil">): number {
  return Math.max(0, Math.ceil(((s.premiumUntil ?? 0) - Date.now()) / (24 * 60 * 60 * 1000)));
}
