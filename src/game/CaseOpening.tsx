import { useEffect, useRef, useState } from "react";
import { RARITY_COLOR } from "./data";
import type { SaveData, Rarity } from "./types";
import { isPremiumActive } from "./types";
import { sfx, haptic, spinTicks } from "./audio";
import { RewardBurst } from "./RewardBurst";

interface Props {
  save: SaveData;
  onChange: (s: SaveData) => void;
}

interface Pull { id: number; emoji: string; name: string; rarity: Rarity; coins: number; }

const PULLS: Pull[] = [
  { id: 0, emoji: "🪙", name: "Coin Pile", rarity: "common", coins: 50 },
  { id: 1, emoji: "💰", name: "Bag of Cope", rarity: "rare", coins: 200 },
  { id: 2, emoji: "💎", name: "Sigma Gem", rarity: "epic", coins: 500 },
  { id: 3, emoji: "👑", name: "OHIO CROWN", rarity: "legendary", coins: 2000 },
  { id: 4, emoji: "🌠", name: "GLITCH RELIC", rarity: "legendary", coins: 3000 },
];

const COST = 20;
const ITEM_W = 88; // w-20 (80) + mx-1 (8)
const REEL_LEN = 52;
const WINNER_IDX = 47;
const SPIN_MS = 4200;
// reel filler distribution — mostly commons so a rare/legendary landing feels earned
const DISPLAY_WEIGHTS = [50, 28, 13, 5, 4];

const pick = (weights: number[]) => {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return i; }
  return 0;
};

export function CaseOpening({ save, onChange }: Props) {
  const [reel, setReel] = useState<Pull[]>([]);
  const [offset, setOffset] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [phase, setPhase] = useState<"idle" | "spinning" | "done">("idle");
  const [won, setWon] = useState<Pull | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const tickCancel = useRef<(() => void) | null>(null);

  useEffect(() => () => tickCancel.current?.(), []);

  const open = () => {
    if (phase === "spinning" || save.gems < COST) return;

    // Real odds (premium adds the 5% Glitch Relic + Ohio Crown skin chance).
    const odds = isPremiumActive(save) ? [53, 27, 12, 3, 5] : [60, 25, 12, 3, 0];
    const winIdx = pick(odds);
    const winner = PULLS[winIdx];

    // Build the reel with the winner fixed at WINNER_IDX, rest weighted fillers.
    const items: Pull[] = Array.from({ length: REEL_LEN }, (_, i) => {
      if (i === WINNER_IDX) return { ...winner, id: i };
      return { ...PULLS[pick(DISPLAY_WEIGHTS)], id: i };
    });

    setReel(items);
    setWon(null);
    setAnimate(false); // reset position instantly (no slide-back on OPEN AGAIN)
    setOffset(0);
    setPhase("spinning");
    sfx.chaos();
    haptic(15);
    tickCancel.current?.();
    tickCancel.current = spinTicks(SPIN_MS);

    // Next frames: enable the transition, then set the target offset so it animates.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const vw = viewportRef.current?.clientWidth ?? 320;
        const jitter = (Math.random() - 0.5) * (ITEM_W * 0.5); // land slightly off-center for realism
        const target = WINNER_IDX * ITEM_W + ITEM_W / 2 - vw / 2 + jitter;
        setAnimate(true);
        setOffset(-target);
      });
    });

    window.setTimeout(() => {
      const next: SaveData = { ...save, gems: Math.max(0, save.gems - COST), coins: save.coins + winner.coins };
      if (winIdx === 4 && !next.ownedSkins.includes("crown")) next.ownedSkins = [...next.ownedSkins, "crown"];
      onChange(next);
      setWon(winner);
      setPhase("done");
      sfx.levelUp();
      haptic(winner.rarity === "legendary" ? [0, 60, 40, 80] : winner.rarity === "epic" ? [0, 40, 30, 50] : [0, 25, 20, 30]);
    }, SPIN_MS);
  };

  const rare = won && (won.rarity === "epic" || won.rarity === "legendary");

  return (
    <div className="flex flex-col items-center text-center">
      {/* reel viewport */}
      <div ref={viewportRef} className="relative my-3 w-full overflow-hidden rounded-xl border-2 border-[var(--neon-purple)] bg-black/60" style={{ height: 104 }}>
        {/* center marker */}
        <div className="pointer-events-none absolute left-1/2 top-0 bottom-0 z-20 w-0.5 -translate-x-1/2 bg-[var(--neon-pink)] shadow-[0_0_10px_var(--neon-pink)]" />
        <div className="pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 text-[var(--neon-pink)]">▼</div>
        {/* edge fades */}
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-black/80 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-black/80 to-transparent" />

        {reel.length === 0 ? (
          <div className="flex h-full items-center justify-center text-6xl animate-wiggle">📦</div>
        ) : (
          <div className="flex h-full items-center"
            style={{
              transform: `translateX(${offset}px)`,
              transition: animate ? `transform ${SPIN_MS}ms cubic-bezier(0.1,0.66,0.1,1)` : "none",
            }}>
            {reel.map((it) => (
              <div key={it.id} className="mx-1 flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-lg border-2"
                style={{ borderColor: RARITY_COLOR[it.rarity], boxShadow: `inset 0 0 14px -4px ${RARITY_COLOR[it.rarity]}` }}>
                <span className="text-3xl">{it.emoji}</span>
                <span className="text-[8px] font-black uppercase" style={{ color: RARITY_COLOR[it.rarity] }}>{it.rarity}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* result */}
      <div className="relative h-20 w-full flex items-center justify-center">
        {phase === "done" && won ? (
          <div className="animate-pop">
            <div className="text-5xl" style={{ filter: `drop-shadow(0 0 14px ${RARITY_COLOR[won.rarity]})` }}>{won.emoji}</div>
            <div className="text-lg font-black" style={{ color: RARITY_COLOR[won.rarity] }}>{won.name}</div>
            <div className="text-sm neon-text-yellow">+🪙 {won.coins}{won.id === 4 ? " · 👑 SKIN!" : ""}</div>
            {rare && <RewardBurst emojis={["💎", "👑", "✨", "🌠"]} count={36} />}
          </div>
        ) : phase === "spinning" ? (
          <div className="text-sm font-black animate-rainbow-text">opening…</div>
        ) : (
          <div className="text-xs text-white/40">20 gems · what's inside? 👀</div>
        )}
      </div>

      <button onClick={open} disabled={phase === "spinning" || save.gems < COST}
        className="chaos-btn w-full py-4 text-lg active:[&]:chaos-btn-active disabled:opacity-50">
        {phase === "done" ? "OPEN AGAIN" : "OPEN CASE"} · 💎 {COST}
      </button>
      <div className="mt-2 text-[10px] text-white/50">
        odds: {isPremiumActive(save) ? "common 53 · rare 27 · epic 12 · legendary 3 · 👑relic 5" : "common 60 · rare 25 · epic 12 · legendary 3"}
      </div>
      {!isPremiumActive(save) && <div className="mt-1 text-[11px] font-black neon-text-yellow">👑 Premium unlocks the 5% GLITCH RELIC + Ohio Crown skin</div>}
    </div>
  );
}
