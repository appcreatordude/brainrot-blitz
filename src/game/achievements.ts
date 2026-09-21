import type { SaveData } from "./types";

export interface RunStats {
  score: number;
  kills: number;
  time: number;
  bossesKilled: number;
}

export interface Achievement {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  gems?: number;
  coins?: number;
  check: (save: SaveData, run: RunStats) => boolean;
}

// Ordered easy → hard. Each tier gives clear targets (retention),
// gem/coin rewards (F2P income), and brag milestones (virality).
export const ACHIEVEMENTS: Achievement[] = [
  // ── FIRST STEPS ─────────────────────────────────────────────────────────────
  { id: "first_blood",   name: "First Cook",         emoji: "🔪", desc: "Finish your first run",                      gems: 10,  check: (s)    => s.totalRuns >= 1 },
  { id: "survive_30",    name: "30 Seconds of Ohio",  emoji: "⏳", desc: "Survive 30 seconds in one run",              gems: 5,   check: (_,r)  => r.time >= 30 },
  { id: "kills_10",      name: "Getting Cooked",      emoji: "🍳", desc: "Get 10 kills in one run",                    coins: 50, check: (_,r)  => r.kills >= 10 },
  // ── EARLY GAME ───────────────────────────────────────────────────────────────
  { id: "survive_60",    name: "Minute Maid",         emoji: "⏱️", desc: "Survive 60 seconds in one run",              gems: 15,  check: (_,r)  => r.time >= 60 },
  { id: "kills_100",     name: "Centurion",           emoji: "💯", desc: "Get 100 kills in one run",                   gems: 15,  check: (_,r)  => r.kills >= 100 },
  { id: "score_1k",      name: "Rizz Rookie",         emoji: "✨", desc: "Score 1,000 in one run",                     gems: 20,  check: (_,r)  => r.score >= 1000 },
  { id: "first_boss",    name: "Boss Slayer",         emoji: "👑", desc: "Defeat your first boss",                     gems: 25,  check: (_,r)  => r.bossesKilled >= 1 },
  { id: "runs_10",       name: "Regular Goon",        emoji: "🔁", desc: "Play 10 runs",                               gems: 20,  check: (s)    => s.totalRuns >= 10 },
  // ── MID GAME ─────────────────────────────────────────────────────────────────
  { id: "survive_180",   name: "Sigma Stamina",       emoji: "🧘", desc: "Survive 3 minutes in one run",               gems: 30,  check: (_,r)  => r.time >= 180 },
  { id: "kills_300",     name: "Skibidi Slayer",      emoji: "⚔️", desc: "Get 300 kills in one run",                   gems: 30,  check: (_,r)  => r.kills >= 300 },
  { id: "score_5k",      name: "Ohio Overlord",       emoji: "🔥", desc: "Score 5,000 in one run",                     gems: 40,  check: (_,r)  => r.score >= 5000 },
  { id: "bosses_3",      name: "Boss Rush Mode",      emoji: "🗿", desc: "Defeat 3 bosses in one run",                 gems: 40,  check: (_,r)  => r.bossesKilled >= 3 },
  { id: "rich_5k",       name: "Bag Secured",         emoji: "🤑", desc: "Hold 5,000 coins at once",                   gems: 25,  check: (s)    => s.coins >= 5000 },
  { id: "runs_25",       name: "Grinding Goon",       emoji: "⚙️", desc: "Play 25 runs",                               gems: 35,  coins: 500, check: (s) => s.totalRuns >= 25 },
  { id: "totalkills_1k", name: "Kill Streak",         emoji: "🔥", desc: "1,000 total kills across all runs",          gems: 25,  check: (s)    => s.totalKills >= 1000 },
  // ── LATE GAME ────────────────────────────────────────────────────────────────
  { id: "survive_300",   name: "COOKED FOR 5 MINS",  emoji: "🕐", desc: "Survive 5 minutes in one run",               gems: 50,  check: (_,r)  => r.time >= 300 },
  { id: "kills_500",     name: "NPC Genocide",        emoji: "💀", desc: "500 kills in one run",                       gems: 50,  check: (_,r)  => r.kills >= 500 },
  { id: "score_10k",     name: "GOAT OF OHIO",        emoji: "🐐", desc: "Score 10,000 in one run",                    gems: 75,  check: (_,r)  => r.score >= 10000 },
  { id: "totalkills_5k", name: "Mass Extinction",     emoji: "☠️", desc: "5,000 total kills (all runs)",               gems: 60,  coins: 500, check: (s) => s.totalKills >= 5000 },
  { id: "runs_50",       name: "Certified Addict",    emoji: "🧠", desc: "Play 50 runs",                               gems: 60,  coins: 1000, check: (s) => s.totalRuns >= 50 },
  { id: "bosses_10",     name: "Boss Collector",      emoji: "🏆", desc: "Defeat 10 bosses total (all runs)",          gems: 50,  check: (s)    => s.totalBossesKilled >= 10 },
  // ── ELITE ────────────────────────────────────────────────────────────────────
  { id: "score_25k",     name: "Brainrot Legend",     emoji: "🦅", desc: "Score 25,000 in one run",                    gems: 100, coins: 500, check: (_,r) => r.score >= 25000 },
  { id: "bosses_5run",   name: "Omega Run",           emoji: "🌌", desc: "Defeat 5 bosses in a single run",            gems: 75,  check: (_,r)  => r.bossesKilled >= 5 },
  { id: "runs_100",      name: "No Life Sigma",       emoji: "💎", desc: "Play 100 runs",                              gems: 100, coins: 2000, check: (s) => s.totalRuns >= 100 },
  { id: "score_50k",     name: "ULTIMATE GOON",       emoji: "🧬", desc: "Score 50,000 in one run — truly cooked",     gems: 150, coins: 1000, check: (_,r) => r.score >= 50000 },
  { id: "bosses_total25",name: "The Executioner",     emoji: "🌑", desc: "Defeat 25 bosses total",                     gems: 80,  coins: 1500, check: (s) => s.totalBossesKilled >= 25 },
];

export function newlyUnlocked(save: SaveData, run: RunStats): Achievement[] {
  const have = new Set(save.unlockedAchievements ?? []);
  return ACHIEVEMENTS.filter((a) => !have.has(a.id) && a.check(save, run));
}
