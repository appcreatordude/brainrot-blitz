import { useMemo, type CSSProperties } from "react";

interface Props {
  /** Emojis to shower (e.g. coins/gems). */
  emojis?: string[];
  /** Number of particles. */
  count?: number;
  /** Tailwind/extra class for sizing wrapper (defaults to fill parent). */
  className?: string;
}

const COLORS = ["#ff2ad4", "#5feaff", "#39ff14", "#fff200", "#c97aff", "#ff6b81"];

/**
 * Pure-CSS celebratory burst — confetti shards + emoji shower flying outward.
 * Render it conditionally on a win; it auto-plays its one-shot animation.
 * No timers, no canvas — cheap and disposable.
 */
export function RewardBurst({ emojis = ["🪙", "💎", "✨"], count = 28, className = "" }: Props) {
  const bits = useMemo(() => {
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 90 + Math.random() * 180;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 40; // bias upward
      const isEmoji = i % 3 === 0;
      return {
        id: i,
        dx,
        dy,
        rot: (Math.random() - 0.5) * 720,
        delay: Math.random() * 0.12,
        dur: 0.9 + Math.random() * 0.7,
        emoji: isEmoji ? emojis[i % emojis.length] : null,
        color: COLORS[i % COLORS.length],
        size: isEmoji ? 18 + Math.random() * 16 : 6 + Math.random() * 8,
      };
    });
  }, [count, emojis]);

  return (
    <div className={`pointer-events-none absolute inset-0 z-50 flex items-center justify-center overflow-hidden ${className}`}>
      {bits.map((b) => (
        <span
          key={b.id}
          className="absolute"
          style={{
            "--dx": `${b.dx}px`,
            "--dy": `${b.dy}px`,
            "--rot": `${b.rot}deg`,
            fontSize: b.emoji ? `${b.size}px` : undefined,
            width: b.emoji ? undefined : `${b.size}px`,
            height: b.emoji ? undefined : `${b.size}px`,
            background: b.emoji ? undefined : b.color,
            borderRadius: b.emoji ? undefined : "2px",
            animation: `burstFly ${b.dur}s cubic-bezier(0.18,0.7,0.3,1) ${b.delay}s forwards`,
          } as CSSProperties}
        >
          {b.emoji}
        </span>
      ))}
    </div>
  );
}
