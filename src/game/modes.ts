// Game modes — different rulesets layered on the same core survivor loop.
export interface GameMode {
  id: string;
  name: string;
  emoji: string;
  desc: string;
  firstBoss: number; // seconds until the first boss
  bossEvery: number; // seconds between bosses
  spawnMul: number;  // multiplier on spawn interval (lower = more enemies)
  timeLimit: number; // run length in seconds (0 = endless)
  scoreMul: number;  // score multiplier (compensates shorter modes)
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
    firstBoss: 45, bossEvery: 45, spawnMul: 0.82, timeLimit: 120, scoreMul: 1.5,
  },
  {
    id: "bossrush",
    name: "Boss Rush",
    emoji: "👑",
    desc: "A boss every 25s. Less trash, all pressure.",
    firstBoss: 12, bossEvery: 25, spawnMul: 1.6, timeLimit: 0, scoreMul: 1.25,
  },
];

export const getMode = (id: string): GameMode => MODES.find(m => m.id === id) ?? MODES[0];
