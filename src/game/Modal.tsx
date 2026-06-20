import { useEffect, useState } from "react";
import { SKINS, RARITY_COLOR } from "./data";
import type { SaveData } from "./types";
import { ACHIEVEMENTS } from "./achievements";
import { sfx, haptic } from "./audio";
import { LuckyWheel } from "./LuckyWheel";
import { CaseOpening } from "./CaseOpening";
import { RewardBurst } from "./RewardBurst";
import { fetchLeaderboard, type LeaderboardRow } from "@/integrations/supabase/cloudSave";

interface Props {
  save: SaveData;
  onChange: (s: SaveData) => void;
  onClose: () => void;
  tab: "shop" | "skins" | "lootbox" | "wheel" | "battlepass" | "daily" | "leaderboard" | "achievements";
  isLoggedIn?: boolean;
  onLoginRequest?: () => void;
}

const MEDALS = ["🥇", "🥈", "🥉"];

const SHOP_OFFERS = [
  { id: "pocket", name: "Pocket Change", desc: "A quick 250 coin refill", cost: 15, reward: 250, emoji: "🪙", badge: "QUICK" },
  { id: "stack", name: "Sigma Stack", desc: "900 coins for your next skin", cost: 45, reward: 900, emoji: "💰", badge: "POPULAR" },
  { id: "vault", name: "Ohio Vault", desc: "2,250 coins — best gem value", cost: 90, reward: 2250, emoji: "🏦", badge: "BEST VALUE" },
  { id: "grind", name: "Grind Refill", desc: "Trade coins for 25 gems", coinCost: 500, gems: 25, emoji: "💎", badge: "EARNABLE" },
] as const;

const PASS_TIERS = Array.from({ length: 10 }, (_, i) => ({
  level: i + 1,
  xpNeeded: (i + 1) * 100,
  reward: i === 9 ? { type: "skin", id: "skibidi", emoji: "🚽" } : i % 3 === 2 ? { type: "gems", amount: 25, emoji: "💎" } : { type: "coins", amount: 100, emoji: "🪙" },
}));

export function Modal({ save, onChange, onClose, tab, isLoggedIn, onLoginRequest }: Props) {
  const [lbView, setLbView] = useState<"online" | "local">("online");
  const [online, setOnline] = useState<LeaderboardRow[] | null>(null);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [dailyClaimed, setDailyClaimed] = useState<{ coins: number; gems: number } | null>(null);

  const loadOnlineLeaderboard = () => {
    setOnlineLoading(true);
    setOnline(null);
    fetchLeaderboard()
      .then(setOnline)
      .finally(() => setOnlineLoading(false));
  };

  useEffect(() => {
    if (tab !== "leaderboard" || lbView !== "online" || online !== null) return;
    loadOnlineLeaderboard();
  }, [tab, lbView, online]);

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

  const buyShopOffer = (offer: typeof SHOP_OFFERS[number]) => {
    if ("cost" in offer) {
      if (save.gems < offer.cost) return;
      onChange({ ...save, gems: save.gems - offer.cost, coins: save.coins + offer.reward });
    } else {
      if (save.coins < offer.coinCost) return;
      onChange({ ...save, coins: save.coins - offer.coinCost, gems: save.gems + offer.gems });
    }
    sfx.reward();
  };

  const unlockPremium = () => {
    if (save.premiumPass || save.gems < 120) return;
    sfx.levelUp();
    onChange({ ...save, premiumPass: true, gems: save.gems - 120 });
  };

  const claimDaily = () => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    if (now - save.lastDailyClaim < day) return;
    const streak = (now - save.lastDailyClaim < day * 2) ? save.dailyStreak + 1 : 1;
    const reward = 100 + streak * 25;
    const gems = (streak % 7 === 0 ? 50 : 5) * (save.premiumPass ? 2 : 1);
    sfx.reward();
    haptic([0, 30, 20, 40]);
    setDailyClaimed({ coins: reward, gems });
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
          <div>
            <div className="text-[10px] font-black tracking-[0.3em] text-muted-foreground">BRAINROT HUB</div>
            <h2 className="text-2xl font-black neon-text-pink uppercase">{tab}</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-black border border-[var(--neon-cyan)] text-white">✕</button>
        </div>
        <div className="flex gap-2 mb-4 text-sm font-black">
          <div className="px-3 py-1 rounded-full bg-black/60 border border-[var(--neon-yellow)] neon-text-yellow">🪙 {save.coins}</div>
          <div className="px-3 py-1 rounded-full bg-black/60 border border-[var(--neon-cyan)] neon-text-cyan">💎 {save.gems}</div>
        </div>

        {tab === "skins" && (
          <>
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-black text-white/70">COLLECTION</span>
              <span className="font-black neon-text-lime tabular-nums">{save.ownedSkins.length}/{SKINS.length}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SKINS.map(s => {
                const owned = save.ownedSkins.includes(s.id);
                const equipped = save.equippedSkin === s.id;
                const affordable = owned || save.coins >= s.price;
                return (
                  <button key={s.id} onClick={() => buySkin(s.id, s.price)}
                    className={`relative rounded-xl border-2 p-2 transition-transform active:scale-95 ${affordable ? "hover:scale-105" : ""}`}
                    style={{
                      borderColor: RARITY_COLOR[s.rarity],
                      background: equipped ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.35)",
                      boxShadow: equipped
                        ? `0 0 18px -2px ${RARITY_COLOR[s.rarity]}`
                        : owned ? `0 0 9px -4px ${RARITY_COLOR[s.rarity]}` : "none",
                    }}>
                    <div className={`text-4xl ${owned ? "" : "opacity-70 grayscale-[0.5]"}`}>{s.emoji}</div>
                    <div className="truncate text-[9px] font-black text-white">{s.name}</div>
                    <div className="text-[8px] font-black uppercase" style={{ color: RARITY_COLOR[s.rarity] }}>{s.rarity}</div>
                    <div className="mt-0.5 text-[10px] font-black">
                      {equipped ? <span className="neon-text-lime">✓ ON</span>
                        : owned ? <span className="neon-text-cyan">EQUIP</span>
                        : <span className={affordable ? "neon-text-lime" : "text-white/45"}>🪙 {s.price}</span>}
                    </div>
                    {equipped && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--neon-lime)] text-[9px] font-black text-black border border-black">✓</span>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {tab === "shop" && (
          <div className="flex flex-col gap-3">
            <div className="relative overflow-hidden rounded-2xl border-2 border-[var(--neon-yellow)] bg-gradient-to-br from-[var(--legendary)]/25 to-card p-4 shadow-[0_0_30px_-2px_var(--legendary)]">
              {!save.premiumPass && (
                <div className="absolute -right-9 top-3 rotate-45 bg-[var(--neon-pink)] px-10 py-0.5 text-[9px] font-black text-white shadow-[0_0_10px_var(--neon-pink)]">POPULAR</div>
              )}
              <div className="flex items-center gap-3">
                <div className="text-5xl animate-bounce-hard">👑</div>
                <div>
                  <div className="text-[10px] font-black tracking-widest neon-text-yellow">PREMIUM · ONE-TIME UNLOCK</div>
                  <div className="text-xl font-black">{save.premiumPass ? "PREMIUM ACTIVE 🎉" : "GO PREMIUM"}</div>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-1.5 text-xs">
                {[
                  ["🎡", "DOUBLE coin wins on the Lucky Wheel"],
                  ["📦", "Unlock 5% GLITCH RELIC + Ohio Crown skin"],
                  ["🎁", "2× gems from every Daily reward"],
                  ["🌠", "Best drops in the game, forever"],
                ].map(([e, t]) => (
                  <div key={t} className="flex items-center gap-2 rounded-lg bg-black/40 px-2 py-1.5">
                    <span className="text-base">{e}</span>
                    <span className="font-black text-white/90">{t}</span>
                  </div>
                ))}
              </div>
              <button onClick={unlockPremium} disabled={save.premiumPass || save.gems < 120}
                className="chaos-btn mt-3 w-full py-3 text-sm active:[&]:chaos-btn-active disabled:opacity-50">
                {save.premiumPass ? "✓ PREMIUM ACTIVE" : "UNLOCK FOREVER · 💎 120"}
              </button>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="text-xs font-black tracking-widest text-muted-foreground">BOOST YOUR WALLET</div>
              <div className="text-[10px] neon-text-lime">NO FAKE OFFERS</div>
            </div>
            {SHOP_OFFERS.map((p) => {
              const affordable = "cost" in p ? save.gems >= p.cost : save.coins >= p.coinCost;
              return (
              <div key={p.id} className="p-3 rounded-xl border-2 border-[var(--neon-purple)] bg-background/60 flex items-center gap-3">
                <div className="text-4xl">{p.emoji}</div>
                <div className="flex-1">
                  <div className="mb-0.5 text-[9px] font-black neon-text-cyan">{p.badge}</div>
                  <div className="font-black text-foreground">{p.name}</div>
                  <div className="text-xs text-muted-foreground">{p.desc}</div>
                </div>
                <button onClick={() => buyShopOffer(p)} disabled={!affordable}
                  className="chaos-btn min-w-20 px-3 py-2 text-xs active:[&]:chaos-btn-active disabled:opacity-35">
                  {"cost" in p ? `💎 ${p.cost}` : `🪙 ${p.coinCost}`}
                </button>
              </div>
            );})}
          </div>
        )}

        {tab === "lootbox" && <CaseOpening save={save} onChange={onChange} />}

        {tab === "wheel" && <LuckyWheel save={save} onChange={onChange} />}

        {tab === "battlepass" && (
          <div className="flex flex-col gap-2">
            <div className={`mb-2 rounded-xl border-2 p-3 ${save.premiumPass ? "border-[var(--neon-yellow)] bg-[var(--legendary)]/15" : "border-border bg-background/50"}`}>
              <div className="flex items-center justify-between">
                <div><div className="text-xs font-black neon-text-yellow">👑 PREMIUM TRACK</div><div className="text-[10px] text-muted-foreground">Better loot + special drop chance</div></div>
                <button onClick={unlockPremium} disabled={save.premiumPass || save.gems < 120} className="chaos-btn px-3 py-2 text-[10px] disabled:opacity-50">
                  {save.premiumPass ? "ACTIVE" : "💎 120"}
                </button>
              </div>
            </div>
            {(() => {
              const next = PASS_TIERS.find(t => save.battlePassXp < t.xpNeeded);
              const prevNeeded = next ? (PASS_TIERS[next.level - 2]?.xpNeeded ?? 0) : PASS_TIERS[PASS_TIERS.length - 1].xpNeeded;
              const pct = next ? Math.min(100, ((save.battlePassXp - prevNeeded) / (next.xpNeeded - prevNeeded)) * 100) : 100;
              return (
                <div className="mb-2">
                  <div className="mb-1 flex justify-between text-[11px] font-black">
                    <span className="neon-text-lime tabular-nums">PASS XP {save.battlePassXp}</span>
                    <span className="text-white/60">{next ? `next: T${next.level} @ ${next.xpNeeded}` : "MAX TIER 🏆"}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full border border-white/10 bg-black/60">
                    <div className="h-full rounded-full bg-gradient-to-r from-[var(--neon-lime)] to-[var(--neon-cyan)] transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })()}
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
          <div className="relative text-center">
            <div className="relative inline-block">
              <div className="text-7xl my-4 animate-bounce-hard">🎁</div>
              {dailyClaimed && <RewardBurst emojis={["🪙", "💎", "✨", "🎉"]} count={32} />}
            </div>
            <div className="text-xl font-black neon-text-cyan">Daily Reward</div>
            <div className="text-sm text-white/70 mb-3">streak: {save.dailyStreak} days 🔥{save.premiumPass && <span className="ml-1 neon-text-yellow">👑 2× gems</span>}</div>
            <div className="grid grid-cols-7 gap-1 mb-4">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className={`p-2 rounded text-2xl ${i < save.dailyStreak % 7 ? "bg-[var(--neon-lime)]/20 border border-[var(--neon-lime)]" : "bg-black/40 border border-white/10"}`}>
                  {i === 6 ? "💎" : "🪙"}
                </div>
              ))}
            </div>
            {dailyClaimed ? (
              <div className="animate-pop text-2xl font-black neon-text-yellow">
                +{dailyClaimed.coins} 🪙 · +{dailyClaimed.gems} 💎
              </div>
            ) : (
              <button onClick={claimDaily} disabled={!canDaily}
                className="chaos-btn px-8 py-4 text-lg active:[&]:chaos-btn-active disabled:opacity-50">
                {canDaily ? "CLAIM REWARD 🎉" : "COME BACK TOMORROW"}
              </button>
            )}
          </div>
        )}

        {tab === "leaderboard" && (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2 mb-1">
              <button onClick={() => setLbView("online")}
                className={`flex-1 py-1.5 rounded-full text-xs font-black border-2 transition-colors ${lbView === "online" ? "border-[var(--neon-cyan)] neon-text-cyan bg-[var(--neon-cyan)]/10" : "border-white/10 text-white/50"}`}>
                🌍 ONLINE
              </button>
              <button onClick={() => setLbView("local")}
                className={`flex-1 py-1.5 rounded-full text-xs font-black border-2 transition-colors ${lbView === "local" ? "border-[var(--neon-lime)] neon-text-lime bg-[var(--neon-lime)]/10" : "border-white/10 text-white/50"}`}>
                📱 LOKAL
              </button>
            </div>

            {lbView === "online" && (
              <>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-white/60">global top goons 💀</span>
                  <button onClick={loadOnlineLeaderboard} disabled={onlineLoading}
                    className="px-2.5 py-1 rounded-full border border-[var(--neon-cyan)]/40 text-[10px] font-black neon-text-cyan disabled:opacity-40 active:scale-95 transition-transform">
                    {onlineLoading ? "…" : "↻ REFRESH"}
                  </button>
                </div>

                {!isLoggedIn && (
                  <button onClick={onLoginRequest}
                    className="flex items-center gap-2 p-2.5 rounded-xl border-2 border-[var(--neon-cyan)]/40 bg-[var(--neon-cyan)]/5 mb-1 active:scale-95 transition-transform w-full text-left">
                    <span className="text-base">🔓</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-black neon-text-cyan">LOGIN TO APPEAR HERE</div>
                      <div className="text-[9px] text-white/45">your highscore will be uploaded after login</div>
                    </div>
                    <span className="text-[10px] font-black neon-text-cyan shrink-0">→</span>
                  </button>
                )}

                {onlineLoading && <div className="text-center text-white/50 py-8 animate-pulse">lade bestenliste…</div>}
                {!onlineLoading && online && online.length === 0 && (
                  <div className="text-center text-white/50 py-8">noch keine online-scores — sei der/die erste 🔥</div>
                )}
                {!onlineLoading && online && online.map((e, i) => {
                  const isYou = e.username === save.playerName;
                  return (
                    <div key={i}
                      className={`flex items-center gap-3 p-2 rounded-lg border-2 ${isYou ? "border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10" : "border-white/10 bg-black/40"}`}>
                      <div className="text-xl w-8 text-center font-black">
                        {i < 3 ? MEDALS[i] : <span className="text-white/60 text-sm">#{i + 1}</span>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-black text-white truncate">
                          {e.username} {isYou && <span className="text-[10px] neon-text-cyan">(YOU)</span>}
                        </div>
                      </div>
                      <div className="text-lg font-black neon-text-yellow tabular-nums">{e.high_score.toLocaleString()}</div>
                    </div>
                  );
                })}
              </>
            )}

            {lbView === "local" && (
              <>
                <div className="text-center text-xs text-white/60 mb-1">top 10 cooked goons on this device 💀</div>
                {save.leaderboard.length === 0 && (
                  <div className="text-center text-white/50 py-8">no runs yet — go get cooked</div>
                )}
                {save.leaderboard.slice(0, 10).map((e, i) => {
                  const isYou = e.name === save.playerName;
                  return (
                    <div key={i}
                      className={`flex items-center gap-3 p-2 rounded-lg border-2 ${isYou ? "border-[var(--neon-lime)] bg-[var(--neon-lime)]/10" : "border-white/10 bg-black/40"}`}>
                      <div className="text-xl w-8 text-center font-black">
                        {i < 3 ? MEDALS[i] : <span className="text-white/60 text-sm">#{i + 1}</span>}
                      </div>
                      <div className="text-3xl">{e.skin}</div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-black text-white truncate">
                          {e.name} {isYou && <span className="text-[10px] neon-text-lime">(YOU)</span>}
                        </div>
                        <div className="text-[10px] text-white/60">💀 {e.kills} · ⏱ {e.time}s</div>
                      </div>
                      <div className="text-lg font-black neon-text-yellow tabular-nums">{e.score.toLocaleString()}</div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}

        {tab === "achievements" && (
          <div className="flex flex-col gap-2">
            <div className="text-center text-xs text-white/60 mb-1">
              {save.unlockedAchievements?.length ?? 0} / {ACHIEVEMENTS.length} unlocked · complete goals to earn 💎
            </div>
            {ACHIEVEMENTS.map((a) => {
              const done = save.unlockedAchievements?.includes(a.id);
              return (
                <div key={a.id}
                  className={`flex items-center gap-3 p-2.5 rounded-lg border-2 ${done ? "border-[var(--neon-lime)] bg-[var(--neon-lime)]/10" : "border-white/10 bg-black/40 opacity-75"}`}>
                  <span className="text-3xl">{done ? a.emoji : "🔒"}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-black text-white truncate">{a.name}</div>
                    <div className="text-[10px] text-white/60">{a.desc}</div>
                  </div>
                  <div className="text-[11px] font-black whitespace-nowrap" style={{ color: done ? "var(--neon-lime)" : "var(--neon-yellow)" }}>
                    {done ? "✓" : `${a.gems ? `💎${a.gems}` : ""}${a.coins ? ` 🪙${a.coins}` : ""}`}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
