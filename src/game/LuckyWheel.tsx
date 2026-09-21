import { useEffect, useRef, useState } from "react";
import type { SaveData } from "./types";
import { isPremiumActive } from "./types";
import { sfx, haptic, spinTicks } from "./audio";
import { RewardBurst } from "./RewardBurst";

interface Props {
  save: SaveData;
  onChange: (s: SaveData) => void;
}

interface Segment { kind: "coins" | "gems"; amount: number; emoji: string; color: string; }

// 8 segments. Small/common rewards weighted high, jackpots rare → the near-miss
// on the 👑 1000 / 💎50 slices is what keeps you spinning.
const SEGMENTS: Segment[] = [
  { kind: "coins", amount: 100, emoji: "🪙", color: "#3a2a5e" },
  { kind: "gems", amount: 5, emoji: "💎", color: "#1f5e63" },
  { kind: "coins", amount: 300, emoji: "🪙", color: "#5e2a4e" },
  { kind: "coins", amount: 50, emoji: "🪙", color: "#2a3a5e" },
  { kind: "gems", amount: 15, emoji: "💎", color: "#175e3a" },
  { kind: "coins", amount: 500, emoji: "🪙", color: "#5e4a1f" },
  { kind: "gems", amount: 50, emoji: "💎", color: "#5e1f1f" },
  { kind: "coins", amount: 1000, emoji: "👑", color: "#6e5012" },
];
const WEIGHTS = [26, 20, 14, 22, 9, 5, 2, 2];
const SEG = 360 / SEGMENTS.length;
const COOLDOWN = 6 * 60 * 60 * 1000; // free spin every 6h
const SPIN_COST = 20; // gems for an extra spin
const SPIN_MS = 4200;

const pickIndex = () => {
  const total = WEIGHTS.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < WEIGHTS.length; i++) { r -= WEIGHTS[i]; if (r <= 0) return i; }
  return 0;
};

const fmtCooldown = (ms: number) => {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

export function LuckyWheel({ save, onChange }: Props) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<Segment | null>(null);
  const [showBurst, setShowBurst] = useState(false);
  const rotationRef = useRef(0);
  const tickCancel = useRef<(() => void) | null>(null);

  useEffect(() => () => tickCancel.current?.(), []);

  const now = Date.now();
  const sinceFree = now - (save.lastWheelSpin || 0);
  const canFree = sinceFree >= COOLDOWN;
  const premiumCoins = isPremiumActive(save);

  const conic = SEGMENTS
    .map((s, i) => `${s.color} ${i * SEG}deg ${(i + 1) * SEG}deg`)
    .join(", ");

  const spin = (paid: boolean) => {
    if (spinning) return;
    if (!paid && !canFree) return;
    if (paid && save.gems < SPIN_COST) return;

    const idx = pickIndex();
    const center = idx * SEG + SEG / 2;
    const finalMod = (360 - center + 360) % 360;
    const spins = 5;
    const target = Math.ceil(rotationRef.current / 360) * 360 + spins * 360 + finalMod;
    rotationRef.current = target;

    setResult(null);
    setShowBurst(false);
    setSpinning(true);
    setRotation(target);
    sfx.chaos();
    haptic(20);
    tickCancel.current?.();
    tickCancel.current = spinTicks(SPIN_MS);

    window.setTimeout(() => {
      const seg = SEGMENTS[idx];
      const next: SaveData = { ...save };
      if (paid) next.gems = Math.max(0, next.gems - SPIN_COST);
      else next.lastWheelSpin = Date.now();
      if (seg.kind === "coins") next.coins += seg.amount * (premiumCoins ? 2 : 1);
      else next.gems += seg.amount;
      onChange(next);
      setResult(seg);
      setSpinning(false);
      setShowBurst(true);
      sfx.reward();
      haptic(seg.amount >= 500 || (seg.kind === "gems" && seg.amount >= 50) ? [0, 50, 30, 60] : [0, 25, 20, 35]);
    }, SPIN_MS);
  };

  return (
    <div className="flex flex-col items-center text-center">
      <div className="text-xs text-white/60 mb-3">spin the wheel of fortune 🎰 free every 6h</div>

      <div className="relative my-2" style={{ width: 256, height: 256 }}>
        {/* pointer */}
        <div className="absolute left-1/2 -top-1 z-20 -translate-x-1/2 text-2xl drop-shadow-[0_0_6px_#000]">🔻</div>
        {/* wheel */}
        <div
          className="absolute inset-0 rounded-full border-4 border-white/80"
          style={{
            background: `conic-gradient(${conic})`,
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? `transform ${SPIN_MS}ms cubic-bezier(0.12,0.7,0.18,1)` : "none",
            animation: spinning ? "none" : "wheelGlow 3s ease-in-out infinite",
          }}
        >
          {SEGMENTS.map((s, i) => {
            const center = i * SEG + SEG / 2;
            const rad = ((center - 90) * Math.PI) / 180; // 0deg = top
            const lx = 128 + Math.cos(rad) * 88;
            const ly = 128 + Math.sin(rad) * 88;
            return (
              <div key={i} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                style={{ left: lx, top: ly }}>
                <span className="text-2xl leading-none drop-shadow-[0_1px_2px_#000]">{s.emoji}</span>
                <span className="text-[10px] font-black text-white drop-shadow-[0_1px_2px_#000] tabular-nums">{s.amount}</span>
              </div>
            );
          })}
        </div>
        {/* hub */}
        <div className="absolute left-1/2 top-1/2 z-10 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black border-4 border-[var(--neon-pink)] shadow-[0_0_14px_var(--neon-pink)] flex items-center justify-center text-lg">🎯</div>
        {showBurst && <RewardBurst emojis={result?.kind === "gems" ? ["💎", "✨", "💠"] : ["🪙", "✨", "🤑"]} />}
      </div>

      {/* result */}
      <div className="h-12 flex items-center justify-center">
        {result && !spinning ? (
          <div className="animate-pop text-2xl font-black neon-text-yellow">
            +{result.kind === "coins" && premiumCoins ? result.amount * 2 : result.amount} {result.emoji}
            {result.kind === "coins" && premiumCoins && <span className="ml-1 text-xs neon-text-yellow">👑×2</span>}
          </div>
        ) : spinning ? (
          <div className="text-lg font-black animate-rainbow-text">SPINNING…</div>
        ) : (
          <div className="text-xs text-white/40">good luck, goon</div>
        )}
      </div>

      {/* actions */}
      {canFree ? (
        <button onClick={() => spin(false)} disabled={spinning}
          className="chaos-btn w-full py-4 text-lg active:[&]:chaos-btn-active disabled:opacity-50">
          🎁 FREE SPIN
        </button>
      ) : (
        <div className="w-full rounded-full border-2 border-white/15 bg-black/40 py-2.5 text-sm font-black text-white/60">
          next free spin in {fmtCooldown(COOLDOWN - sinceFree)}
        </div>
      )}
      <button onClick={() => spin(true)} disabled={spinning || save.gems < SPIN_COST}
        className="mt-2 w-full rounded-full border-2 border-[var(--neon-cyan)] bg-black/50 py-2.5 text-sm font-black neon-text-cyan active:scale-95 transition-transform disabled:opacity-40">
        EXTRA SPIN · 💎 {SPIN_COST}
      </button>

      {!premiumCoins && (
        <div className="mt-3 text-[11px] font-black neon-text-yellow">👑 Premium = DOUBLE coin wins on the wheel</div>
      )}
    </div>
  );
}
