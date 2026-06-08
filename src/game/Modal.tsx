import { useEffect, useState } from "react";
import { SKINS, RARITY_COLOR } from "./data";
import type { SaveData, Rarity } from "./types";
import { sfx } from "./audio";

interface Props {
  save: SaveData;
  onChange: (s: SaveData) => void;
  onClose: () => void;
  tab: "shop" | "skins" | "lootbox" | "battlepass" | "daily" | "leaderboard";
}

const MEDALS = ["🥇", "🥈", "🥉"];

const LOOTBOX_PULLS: { emoji: string; name: string; rarity: Rarity; coins: number }[] = [
  { emoji: "🪙", name: "Coin Pile", rarity: "common", coins: 50 },
  { emoji: "💰", name: "Bag of Cope", rarity: "rare", coins: 200 },
  { emoji: "💎", name: "Sigma Gem", rarity: "epic", coins: 500 },
  { emoji: "👑", name: "OHIO CROWN", rarity: "legendary", coins: 2000 },
];

const PASS_TIERS = Array.from({ length: 10 }, (_, i) => ({
  level: i + 1,
  xpNeeded: (i + 1) * 100,
  reward: i === 9 ? { type: "skin", id: "skibidi", emoji: "🚽" } : i % 3 === 2 ? { type: "gems", amount: 25, emoji: "💎" } : { type: "coins", amount: 100, emoji: "🪙" },
}));

export function Modal({ save, onChange, onClose, tab }: Props) {
  const [pulling, setPulling] = useState<typeof LOOTBOX_PULLS[number] | null>(null);
  const [pullAnim, setPullAnim] = useState(false);

  const buySkin = (id: string, price: number) => {
    if (save.ownedSkins.includes(id)) {
      onChange({ ...save, equippedSkin: id });
      sfx.reward();
      return;
    }
    if (save.coins < price) return;
    sfx.reward();
    onChange({ ...save, coins: save.coins - price, ownedSkins: [...save.ownedSkins, id], equippedSkin: id });
  };

  const openLootbox = () => {
    if (save.gems < 20) return;
    setPullAnim(true);
    sfx.chaos();
    const weights = [60, 25, 12, 3];
    const r = Math.random() * 100;
    let acc = 0; let idx = 0;
    for (let i = 0; i < weights.length; i++) { acc += weights[i]; if (r <= acc) { idx = i; break; } }
    const reward = LOOTBOX_PULLS[idx];
    setTimeout(() => {
      setPullAnim(false);
      setPulling(reward);
      sfx.levelUp();
      onChange({ ...save, gems: save.gems - 20, coins: save.coins + reward.coins });
    }, 1500);
  };

  const claimDaily = () => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    if (now - save.lastDailyClaim < day) return;
    const streak = (now - save.lastDailyClaim < day * 2) ? save.dailyStreak + 1 : 1;
    const reward = 100 + streak * 25;
    const gems = streak % 7 === 0 ? 50 : 5;
    sfx.reward();
    onChange({ ...save, lastDailyClaim: now, dailyStreak: streak, coins: save.coins + reward, gems: save.gems + gems });
  };

  const claimPassTier = (tier: number, xpNeeded: number) => {
    if (save.battlePassXp < xpNeeded) return;
    if (save.claimedPassTiers?.includes(tier)) return;
    const reward = PASS_TIERS[tier].reward;
    sfx.reward();
    const next = { ...save, claimedPassTiers: [...(save.claimedPassTiers ?? []), tier] };
    if (reward.type === "coins" && reward.amount) next.coins += reward.amount;
    if (reward.type === "gems" && reward.amount) next.gems += reward.amount;
    if (reward.type === "skin" && reward.id && !next.ownedSkins.includes(reward.id)) next.ownedSkins.push(reward.id);
    onChange(next);
  };

  const canDaily = Date.now() - save.lastDailyClaim >= 24 * 60 * 60 * 1000;

  return (
    <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-pop">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-card rounded-2xl border-4 border-[var(--neon-pink)] shadow-[0_0_60px_var(--neon-pink)] p-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-black neon-text-pink uppercase">{tab}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-black border border-[var(--neon-cyan)] text-white">✕</button>
        </div>
        <div className="flex gap-2 mb-4 text-sm font-black">
          <div className="px-3 py-1 rounded-full bg-black/60 border border-[var(--neon-yellow)] neon-text-yellow">🪙 {save.coins}</div>
          <div className="px-3 py-1 rounded-full bg-black/60 border border-[var(--neon-cyan)] neon-text-cyan">💎 {save.gems}</div>
        </div>

        {tab === "skins" && (
          <div className="grid grid-cols-2 gap-3">
            {SKINS.map(s => {
              const owned = save.ownedSkins.includes(s.id);
              const equipped = save.equippedSkin === s.id;
              return (
                <button key={s.id} onClick={() => buySkin(s.id, s.price)}
                  className="p-3 rounded-xl border-2 hover:scale-105 transition-transform active:scale-95"
                  style={{ borderColor: RARITY_COLOR[s.rarity], boxShadow: `0 0 20px ${RARITY_COLOR[s.rarity]}` }}>
                  <div className="text-5xl mb-1">{s.emoji}</div>
                  <div className="text-xs font-black text-white">{s.name}</div>
                  <div className="text-[10px] uppercase" style={{ color: RARITY_COLOR[s.rarity] }}>{s.rarity}</div>
                  <div className="text-xs mt-1 font-black">
                    {equipped ? <span className="neon-text-lime">EQUIPPED</span>
                      : owned ? <span className="neon-text-cyan">EQUIP</span>
                      : <span className="neon-text-yellow">🪙 {s.price}</span>}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === "shop" && (
          <div className="flex flex-col gap-3">
            {[
              { name: "Sigma Starter Pack", desc: "100 gems + Sigma skin", price: "$0.99", emoji: "🗿" },
              { name: "Ohio Mega Bundle", desc: "1000 gems + Ohio skin", price: "$4.99", emoji: "👹" },
              { name: "Limited: Skibidi Pass", desc: "Battle pass + 500 gems", price: "$9.99", emoji: "🚽" },
              { name: "WHALE BUCKET 9000", desc: "ALL THE THINGS", price: "$99.99", emoji: "🐋" },
              { name: "Fake P2W Boost", desc: "+1000% damage (lies)", price: "$2.99", emoji: "💪" },
            ].map((p, i) => (
              <div key={i} className="p-3 rounded-xl border-2 border-[var(--neon-purple)] bg-black/50 flex items-center gap-3">
                <div className="text-4xl">{p.emoji}</div>
                <div className="flex-1">
                  <div className="font-black text-white">{p.name}</div>
                  <div className="text-xs text-white/70">{p.desc}</div>
                </div>
                <button onClick={() => { sfx.reward(); alert("haha you really thought 💀"); }}
                  className="chaos-btn px-3 py-2 text-xs active:[&]:chaos-btn-active">{p.price}</button>
              </div>
            ))}
          </div>
        )}

        {tab === "lootbox" && (
          <div className="text-center">
            <div className={`text-8xl my-6 ${pullAnim ? "animate-spin-slow" : "animate-wiggle"}`}>📦</div>
            {pulling && !pullAnim && (
              <div className="my-4 animate-pop">
                <div className="text-6xl">{pulling.emoji}</div>
                <div className="text-xl font-black" style={{ color: RARITY_COLOR[pulling.rarity] }}>{pulling.name}</div>
                <div className="text-sm uppercase" style={{ color: RARITY_COLOR[pulling.rarity] }}>{pulling.rarity}</div>
                <div className="text-sm neon-text-yellow">+🪙 {pulling.coins}</div>
              </div>
            )}
            <button onClick={openLootbox} disabled={pullAnim || save.gems < 20}
              className="chaos-btn px-8 py-4 text-lg active:[&]:chaos-btn-active disabled:opacity-50">
              OPEN (💎 20)
            </button>
            <div className="text-xs text-white/60 mt-3">odds: 60% / 25% / 12% / 3% (totally legit)</div>
          </div>
        )}

        {tab === "battlepass" && (
          <div className="flex flex-col gap-2">
            <div className="text-center mb-2">
              <div className="text-sm text-white/70">Pass XP</div>
              <div className="text-2xl font-black neon-text-lime">{save.battlePassXp}</div>
            </div>
            {PASS_TIERS.map((t, i) => {
              const unlocked = save.battlePassXp >= t.xpNeeded;
              const claimed = save.claimedPassTiers?.includes(i);
              return (
                <div key={i} className="flex items-center gap-3 p-2 rounded-lg border-2"
                  style={{ borderColor: claimed ? "rgba(95,234,255,0.4)" : unlocked ? "var(--neon-lime)" : "rgba(255,255,255,0.1)" }}>
                  <div className="text-xs font-black w-8">T{t.level}</div>
                  <div className="text-3xl">{t.reward.emoji}</div>
                  <div className="flex-1 text-xs">
                    <div className="text-white font-black">
                      {t.reward.type === "skin" ? "LEGENDARY SKIN" : `${t.reward.amount} ${t.reward.type}`}
                    </div>
                    <div className="text-white/50">{t.xpNeeded} pass XP</div>
                  </div>
                  <button disabled={!unlocked || claimed} onClick={() => claimPassTier(i, t.xpNeeded)}
                    className="px-3 py-1 rounded text-xs font-black bg-[var(--neon-lime)] text-black disabled:opacity-30">
                    {claimed ? "✓" : "CLAIM"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === "daily" && (
          <div className="text-center">
            <div className="text-7xl my-4 animate-bounce-hard">🎁</div>
            <div className="text-xl font-black neon-text-cyan">Daily Reward</div>
            <div className="text-sm text-white/70 mb-3">streak: {save.dailyStreak} days 🔥</div>
            <div className="grid grid-cols-7 gap-1 mb-4">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className={`p-2 rounded text-2xl ${i < save.dailyStreak % 7 ? "bg-[var(--neon-lime)]/20 border border-[var(--neon-lime)]" : "bg-black/40 border border-white/10"}`}>
                  {i === 6 ? "💎" : "🪙"}
                </div>
              ))}
            </div>
            <button onClick={claimDaily} disabled={!canDaily}
              className="chaos-btn px-8 py-4 text-lg active:[&]:chaos-btn-active disabled:opacity-50">
              {canDaily ? "CLAIM (+coins)" : "COME BACK TOMORROW"}
            </button>
          </div>
        )}

        {tab === "leaderboard" && (
          <div className="flex flex-col gap-2">
            <div className="text-center text-xs text-white/60 mb-1">top 10 cooked goons of all time 💀</div>
            {save.leaderboard.length === 0 && (
              <div className="text-center text-white/50 py-8">no runs yet — go get cooked</div>
            )}
            {save.leaderboard.slice(0, 10).map((e, i) => {
              const isYou = e.name === save.playerName;
              return (
                <div key={i}
                  className={`flex items-center gap-3 p-2 rounded-lg border-2 ${isYou ? "border-[var(--neon-lime)] bg-[var(--neon-lime)]/10" : "border-white/10 bg-black/40"}`}>
                  <div className="text-xl w-8 text-center font-black">
                    {MEDALS[i] ?? <span className="text-white/60 text-sm">#{i + 1}</span>}
                  </div>
                  <div className="text-3xl">{e.skin}</div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-black text-white truncate">
                      {e.name} {isYou && <span className="text-[10px] neon-text-lime">(YOU)</span>}
                    </div>
                    <div className="text-[10px] text-white/60">💀 {e.kills} · ⏱ {e.time}s</div>
                  </div>
                  <div className="text-lg font-black neon-text-yellow">{e.score}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
