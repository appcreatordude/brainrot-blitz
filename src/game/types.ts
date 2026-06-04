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
}

export interface LeaderboardEntry {
  name: string;
  score: number;
  time: number;
  kills: number;
  date: number;
  skin: string;
}

export interface SaveData {
  highScore: number;
  totalRuns: number;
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
});

export const defaultSave = (): SaveData => ({
  highScore: 0,
  totalRuns: 0,
  coins: 0,
  gems: 50,
  battlePassXp: 0,
  ownedSkins: ["default"],
  equippedSkin: "default",
  lastDailyClaim: 0,
  dailyStreak: 0,
  unlockedItems: [],
  leaderboard: [],
  playerName: "",
});
