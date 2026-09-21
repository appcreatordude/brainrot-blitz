export interface GameMode {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  firstBoss: number; // seconds until the first boss
  bossEvery: number; // seconds between subsequent bosses
  spawnMul: number;  // multiplier on spawn interval (lower = more enemies)
  timeLimit: number; // run length in seconds (0 = endless)
  scoreMul: number;  // score multiplier (compensates for shorter/harder modes)
}

export const MODES: GameMode[] = [
  {
    id: "endless",
    name: "Endless",
    emoji: "♾️",
    desc: "Survive as long as you can. Boss every 90s.",
    firstBoss: 90, bossEvery: 90, spawnMul: 1, timeLimit: 0, scoreMul: 1,
  },
  {
    id: "timeattack",
    name: "Time Attack",
    emoji: "⏱️",
    desc: "Rack up max score in 2 minutes. 1.5× points.",
    firstBoss: 50, bossEvery: 50, spawnMul: 0.82, timeLimit: 120, scoreMul: 1.5,
  },
  {
    id: "bossrush",
    name: "Boss Rush",
    emoji: "👑",
    desc: "A boss every 30s. Less trash, all pressure. 1.25× pts.",
    // firstBoss raised 12→20s so new players aren't instantly destroyed
    firstBoss: 20, bossEvery: 30, spawnMul: 1.5, timeLimit: 0, scoreMul: 1.25,
  },
  {
    id: "survival",
    name: "Survival",
    emoji: "🛡️",
    desc: "Tanky enemies, rare bosses. How long can you hold? 0.9× pts.",
    firstBoss: 120, bossEvery: 120, spawnMul: 0.7, timeLimit: 0, scoreMul: 0.9,
  },
];

export const getMode = (id: string): GameMode => MODES.find(m => m.id === id) ?? MODES[0];
