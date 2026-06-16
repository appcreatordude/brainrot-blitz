import type { SaveData } from "./types";

// Stats from the run that just ended (checked together with the post-run save).
export interface RunStats {
  score: number;
  kills: number;
  time: number;
}

export interface Achievement {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  gems?: number;
  coins?: number;
  /** `save` is already updated with this run's totals (totalRuns, totalKills, coins…). */
  check: (save: SaveData, run: RunStats) => boolean;
}

// Goals that give clear targets (retention), reward gems/coins (F2P income),
// and brag-worthy milestones (virality). Ordered roughly easy → hard.
export const ACHIEVEMENTS: Achievement[] = [
  { id: "first_blood", name: "First Cook", emoji: "🔪", desc: "Finish your first run", gems: 10, check: (s) => s.totalRuns >= 1 },
  { id: "survive_60", name: "Minute Maid", emoji: "⏱️", desc: "Survive 60 seconds in one run", gems: 15, check: (_s, r) => r.time >= 60 },
  { id: "kills_100", name: "Centurion", emoji: "💯", desc: "Get 100 kills in one run", gems: 15, check: (_s, r) => r.kills >= 100 },
  { id: "score_1k", name: "Rizz Rookie", emoji: "✨", desc: "Score 1,000 in one run", gems: 20, check: (_s, r) => r.score >= 1000 },
  { id: "runs_10", name: "Regular Goon", emoji: "🔁", desc: "Play 10 runs", gems: 20, check: (s) => s.totalRuns >= 10 },
  { id: "survive_180", name: "Sigma Stamina", emoji: "🧘", desc: "Survive 3 minutes in one run", gems: 30, check: (_s, r) => r.time >= 180 },
  { id: "kills_300", name: "Skibidi Slayer", emoji: "⚔️", desc: "Get 300 kills in one run", gems: 30, check: (_s, r) => r.kills >= 300 },
  { id: "score_5k", name: "Ohio Overlord", emoji: "🔥", desc: "Score 5,000 in one run", gems: 40, check: (_s, r) => r.score >= 5000 },
  { id: "rich_5k", name: "Bag Secured", emoji: "🤑", desc: "Hold 5,000 coins at once", gems: 25, check: (s) => s.coins >= 5000 },
  { id: "totalkills_5k", name: "NPC Genocide", emoji: "💀", desc: "5,000 total kills (all runs)", gems: 40, check: (s) => s.totalKills >= 5000 },
  { id: "runs_50", name: "Certified Addict", emoji: "🧠", desc: "Play 50 runs", gems: 60, coins: 1000, check: (s) => s.totalRuns >= 50 },
  { id: "score_10k", name: "GOAT OF OHIO", emoji: "🐐", desc: "Score 10,000 in one run", gems: 75, check: (_s, r) => r.score >= 10000 },
];

/** Achievements newly satisfied by this run (not already in save.unlockedAchievements). */
export function newlyUnlocked(save: SaveData, run: RunStats): Achievement[] {
  const have = new Set(save.unlockedAchievements ?? []);
  return ACHIEVEMENTS.filter((a) => !have.has(a.id) && a.check(save, run));
}
