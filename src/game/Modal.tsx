import { useEffect, useState } from "react";
import { SKINS, RARITY_COLOR } from "./data";
import type { SaveData } from "./types";
import { DAILY_QUESTS, PREMIUM_DURATION_MS, isPremiumActive, premiumDaysLeft } from "./types";
import { ACHIEVEMENTS } from "./achievements";
import { sfx, haptic, audioState } from "./audio";
import { LuckyWheel } from "./LuckyWheel";
import { CaseOpening } from "./CaseOpening";
import { RewardBurst } from "./RewardBurst";
import { GEM_PACKAGES, totalGems, formatPrice, bonusValuePct, purchaseGems, type GemPackage,
         GOLD_PACKAGES, totalGold, purchaseGold, type GoldPackage, isPlayBillingAvailable } from "./billing";
import { META_UPGRADES, metaCost, metaName, metaDesc } from "./metaUpgrades";
import { BOOSTERS, boosterName, boosterDesc, type Booster } from "./boosters";
import { CRATES, itemDef, itemUpgradeCost, itemUpgradeGemCost, upgradeIsGem, itemSellValue, rollItem, makeItem, MAX_ITEM_LEVEL,
         type OwnedItem, type CrateDef } from "./items";
import { t, setLang, getLang, type Lang } from "./i18n";
import { fetchLeaderboard, type LeaderboardRow } from "@/integrations/supabase/cloudSave";
import { listItem, fetchMarket, fetchMyListings, buyItem, cancelListing, claimPayouts, type MarketListing } from "@/integrations/supabase/market";

interface Props {
  save: SaveData;
  onChange: (s: SaveData) => void;
  onClose: () => void;
  tab: "shop" | "gold" | "powerups" | "settings" | "character" | "market" | "skins" | "lootbox" | "wheel" | "battlepass" | "daily" | "leaderboard" | "achievements";
  isLoggedIn?: boolean;
  userId?: string | null;
  onLoginRequest?: () => void;
  onSwitchTab?: (tab: Props["tab"]) => void;
}

const MEDALS = ["🥇", "🥈", "🥉"];

// Diamanten → Gold (Gem-Sink). Bessere Rate bei größeren Paketen.
const GEM_TO_GOLD = [
  { id: "pocket", name: "Pocket Change", desc: "250 Gold — schnelle Auffüllung",  cost: 10, reward: 250,  emoji: "🪙", badge: "QUICK" },
  { id: "stack",  name: "Sigma Stack",   desc: "900 Gold für deinen nächsten Skin", cost: 30, reward: 900,  emoji: "💰", badge: "BELIEBT" },
  { id: "vault",  name: "Ohio Vault",    desc: "2.500 Gold — bester Wert",        cost: 60, reward: 2500, emoji: "🏦", badge: "BESTER WERT" },
] as const;

// Gold → Diamanten (teurer Sink — Gold ist farmbar, deshalb schlechte Rate).
const GOLD_TO_GEM = [
  { id: "t1", name: "Kleiner Tausch", desc: "10 Diamanten aus Gold",  cost: 2500, reward: 10, emoji: "💎", badge: "GRIND" },
  { id: "t2", name: "Großer Tausch",  desc: "25 Diamanten aus Gold",  cost: 6000, reward: 25, emoji: "💠", badge: "GRIND" },
] as const;

// 30-tier battle pass: free track + premium track with escalating rewards
const PASS_TIERS = Array.from({ length: 30 }, (_, i) => {
  const tier = i + 1;
  // XP gates: tiers 1-10 = 100xp, 11-20 = 150xp, 21-30 = 200xp
  const xpNeeded = tier <= 10 ? tier * 100 : tier <= 20 ? 1000 + (tier - 10) * 150 : 2500 + (tier - 20) * 200;
  // Free track rewards
  let reward: { type: string; amount?: number; emoji: string; id?: string };
  if      (tier === 10) reward = { type: "skin",  id: "skibidi",    emoji: "🚽" };
  else if (tier === 20) reward = { type: "skin",  id: "fire",       emoji: "🔥" };
  else if (tier === 30) reward = { type: "skin",  id: "crown",      emoji: "👑" };
  else if (tier % 5 === 0) reward = { type: "gems",  amount: 40,   emoji: "💎" };
  else if (tier % 3 === 0) reward = { type: "gems",  amount: 20,   emoji: "💎" };
  else                  reward = { type: "coins", amount: 100 + tier * 15, emoji: "🪙" };

  // Premium bonus (every tier gets extra if premium)
  const premiumBonus: { type: string; amount?: number; emoji: string } =
    tier % 10 === 0 ? { type: "gems",  amount: 50,            emoji: "💎" } :
    tier % 5  === 0 ? { type: "gems",  amount: 25,            emoji: "💎" } :
                      { type: "coins", amount: 150 + tier * 20, emoji: "🪙" };

  return { level: tier, xpNeeded, reward, premiumBonus };
});

export function Modal({ save, onChange, onClose, tab, isLoggedIn, userId, onLoginRequest, onSwitchTab }: Props) {
  const [lbView, setLbView] = useState<"online" | "local">("online");
  const [online, setOnline] = useState<LeaderboardRow[] | null>(null);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [dailyClaimed, setDailyClaimed] = useState<{ coins: number; gems: number } | null>(null);
  const [buyingPkg, setBuyingPkg] = useState<string | null>(null);
  const [purchaseMsg, setPurchaseMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [celebration, setCelebration] = useState<{ gems: number } | null>(null);
  const [crateResult, setCrateResult] = useState<OwnedItem | null>(null);
  const [muted, setMuted] = useState(audioState.muted);
  const [market, setMarket] = useState<MarketListing[] | null>(null);
  const [myListings, setMyListings] = useState<MarketListing[]>([]);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketMsg, setMarketMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const premium = isPremiumActive(save);
  // Echtgeld-Käufe sind nur mit echtem Play-Billing (TWA) erlaubt. Im DEV-Build
  // simulieren wir zum Testen; im Web-PROD-Build NICHT (sonst Gratis-Gems = unwahr).
  const purchasesLive = import.meta.env.DEV || isPlayBillingAvailable();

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

  const buySkin = (s: typeof SKINS[number]) => {
    if (save.ownedSkins.includes(s.id)) {
      onChange({ ...save, equippedSkin: s.id });
      sfx.reward();
      return;
    }
    if (s.gemPrice != null) {
      // Diamant-exklusiver Flex-Skin
      if (save.gems < s.gemPrice) return;
      sfx.levelUp();
      haptic([0, 30, 20, 40]);
      onChange({ ...save, gems: save.gems - s.gemPrice, ownedSkins: [...save.ownedSkins, s.id], equippedSkin: s.id });
      return;
    }
    if (s.price < 0 || save.coins < s.price) return;
    sfx.reward();
    onChange({ ...save, coins: save.coins - s.price, ownedSkins: [...save.ownedSkins, s.id], equippedSkin: s.id });
  };

  // Diamanten → Gold
  const buyGemToGold = (offer: typeof GEM_TO_GOLD[number]) => {
    if (save.gems < offer.cost) return;
    onChange({ ...save, gems: save.gems - offer.cost, coins: save.coins + offer.reward });
    sfx.reward();
  };

  // Gold → Diamanten
  const buyGoldToGem = (offer: typeof GOLD_TO_GEM[number]) => {
    if (save.coins < offer.cost) return;
    onChange({ ...save, coins: save.coins - offer.cost, gems: save.gems + offer.reward });
    sfx.reward();
  };

  // Permanentes Meta-Upgrade kaufen (Gem-Sink mit echtem Nutzen).
  const buyMeta = (id: string, owned: number, cost: number, maxLevel: number) => {
    if (owned >= maxLevel || save.gems < cost) return;
    sfx.levelUp();
    haptic([0, 30, 20, 40]);
    onChange({ ...save, gems: save.gems - cost, metaUpgrades: { ...save.metaUpgrades, [id]: owned + 1 } });
  };

  const changeLanguage = (lang: Lang) => {
    setLang(lang);
    onChange({ ...save, language: lang });
  };

  // Booster für die nächste Runde scharf stellen (Diamanten-Verbrauch).
  const armBooster = (b: Booster) => {
    const armed = save.armedBoosts ?? [];
    if (armed.includes(b.id) || save.gems < b.gemCost) return;
    sfx.levelUp();
    haptic([0, 30, 20, 40]);
    onChange({ ...save, gems: save.gems - b.gemCost, armedBoosts: [...armed, b.id] });
  };

  // ── Items / Charakter ─────────────────────────────────────────────────────────
  const equipItem = (it: OwnedItem) => {
    const def = itemDef(it.defId);
    if (!def) return;
    sfx.reward();
    onChange({ ...save, equipped: { ...save.equipped, [def.slot]: it.uid } });
  };

  const unequipSlot = (slot: string) => {
    const next = { ...save.equipped };
    delete next[slot];
    sfx.reward();
    onChange({ ...save, equipped: next });
  };

  const upgradeItem = (it: OwnedItem) => {
    const def = itemDef(it.defId);
    if (!def || it.level >= MAX_ITEM_LEVEL) return;
    const next = { ...save, inventory: save.inventory.map(i => i.uid === it.uid ? { ...i, level: i.level + 1 } : i) };
    if (upgradeIsGem(it.level)) {
      const cost = itemUpgradeGemCost(def, it.level);
      if (save.gems < cost) return;
      next.gems = save.gems - cost;
    } else {
      const cost = itemUpgradeCost(def, it.level);
      if (save.coins < cost) return;
      next.coins = save.coins - cost;
    }
    sfx.levelUp();
    haptic([0, 25, 15, 35]);
    onChange(next);
  };

  const sellItem = (it: OwnedItem) => {
    const def = itemDef(it.defId);
    if (!def) return;
    const value = itemSellValue(def, it.level);
    const nextEquipped = { ...save.equipped };
    for (const slot of Object.keys(nextEquipped)) if (nextEquipped[slot] === it.uid) delete nextEquipped[slot];
    sfx.reward();
    onChange({
      ...save,
      coins: save.coins + value,
      inventory: save.inventory.filter(i => i.uid !== it.uid),
      equipped: nextEquipped,
    });
  };

  const openCrate = (crate: CrateDef) => {
    if (crate.coinCost != null && save.coins < crate.coinCost) return;
    if (crate.gemCost != null && save.gems < crate.gemCost) return;
    const item = rollItem(crate);
    sfx.levelUp();
    haptic([0, 40, 30, 60]);
    setCrateResult(item);
    onChange({
      ...save,
      coins: crate.coinCost != null ? save.coins - crate.coinCost : save.coins,
      gems: crate.gemCost != null ? save.gems - crate.gemCost : save.gems,
      inventory: [...save.inventory, item],
    });
  };

  // ── Marktplatz (echtes Trading) ─────────────────────────────────────────────
  const marketSuggestedPrice = (it: OwnedItem): number => {
    const def = itemDef(it.defId);
    return def ? itemSellValue(def, it.level) * 5 : 1000;
  };

  const loadMarket = async () => {
    if (!isLoggedIn || !userId) return;
    setMarketLoading(true);
    try {
      // Erlöse abholen
      const earned = await claimPayouts();
      if (earned > 0) {
        onChange({ ...save, coins: save.coins + earned });
        setMarketMsg({ ok: true, text: t("market.earned", { n: earned.toLocaleString() }) });
      }
      const [listings, mine] = await Promise.all([fetchMarket(), fetchMyListings(userId)]);
      setMarket(listings);
      setMyListings(mine);
    } finally {
      setMarketLoading(false);
    }
  };

  useEffect(() => {
    if (tab !== "market" || !isLoggedIn || market !== null) return;
    void loadMarket();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, isLoggedIn]);

  const doListItem = async (it: OwnedItem) => {
    const def = itemDef(it.defId);
    if (!def || !userId) return;
    const price = marketSuggestedPrice(it);
    const ok = await listItem(it.defId, it.level, price, save.playerName || "goon");
    if (!ok) { setMarketMsg({ ok: false, text: t("market.failed") }); return; }
    sfx.reward();
    // Item lokal entfernen (lebt jetzt als Listing) + ggf. ausrüsten lösen.
    const nextEquipped = { ...save.equipped };
    for (const slot of Object.keys(nextEquipped)) if (nextEquipped[slot] === it.uid) delete nextEquipped[slot];
    onChange({ ...save, inventory: save.inventory.filter(i => i.uid !== it.uid), equipped: nextEquipped });
    setMarketMsg({ ok: true, text: t("market.listed", { n: price.toLocaleString() }) });
    void loadMarket();
  };

  const doBuy = async (l: MarketListing) => {
    if (save.coins < l.price) { setMarketMsg({ ok: false, text: t("market.noCoins") }); return; }
    const res = await buyItem(l.id);
    if (!res.ok) {
      setMarketMsg({ ok: false, text: res.reason.includes("unavailable") ? t("market.sold") : t("market.failed") });
      void loadMarket();
      return;
    }
    sfx.levelUp();
    haptic([0, 40, 30, 60]);
    onChange({ ...save, coins: save.coins - res.price, inventory: [...save.inventory, makeItem(res.defId, res.level)] });
    setMarketMsg({ ok: true, text: t("market.bought") });
    setMarket(m => (m ? m.filter(x => x.id !== l.id) : m));
  };

  const doCancel = async (l: MarketListing) => {
    const res = await cancelListing(l.id);
    if (!res.ok || !res.defId) { setMarketMsg({ ok: false, text: t("market.failed") }); return; }
    sfx.reward();
    onChange({ ...save, inventory: [...save.inventory, makeItem(res.defId, res.level ?? l.level)] });
    setMyListings(m => m.filter(x => x.id !== l.id));
  };

  const buyGemPackage = async (pkg: GemPackage) => {
    if (buyingPkg) return;
    if (!purchasesLive) { setPurchaseMsg({ ok: false, text: t("buy.unavailable") }); return; }
    setBuyingPkg(pkg.id);
    setPurchaseMsg(null);
    try {
      const res = await purchaseGems(pkg);
      if (res.ok) {
        const gained = totalGems(pkg);
        sfx.levelUp();
        haptic([0, 60, 30, 80, 30, 120]);
        onChange({ ...save, gems: save.gems + gained });
        setCelebration({ gems: gained });
      } else if (res.reason !== "cancelled") {
        setPurchaseMsg({ ok: false, text: t("buy.failed") });
      }
    } finally {
      setBuyingPkg(null);
    }
  };

  const buyGoldPackage = async (pkg: GoldPackage) => {
    if (buyingPkg) return;
    if (!purchasesLive) { setPurchaseMsg({ ok: false, text: t("buy.unavailable") }); return; }
    setBuyingPkg(pkg.id);
    setPurchaseMsg(null);
    try {
      const res = await purchaseGold(pkg);
      if (res.ok) {
        const gained = totalGold(pkg);
        sfx.levelUp();
        haptic([0, 60, 30, 80, 30, 120]);
        onChange({ ...save, coins: save.coins + gained });
        setPurchaseMsg({ ok: true, text: t("buy.creditedGold", { n: gained.toLocaleString(), t: res.simulated ? t("buy.test") : "" }) });
      } else if (res.reason !== "cancelled") {
        setPurchaseMsg({ ok: false, text: t("buy.failed") });
      }
    } finally {
      setBuyingPkg(null);
    }
  };

  const unlockPremium = () => {
    if (save.gems < 120) return;
    sfx.levelUp();
    haptic([0, 40, 30, 60]);
    // 30-Tage-Pass: verlängert ab dem späteren Zeitpunkt (jetzt oder laufendes Abo).
    const base = Math.max(Date.now(), save.premiumUntil ?? 0);
    onChange({ ...save, premiumUntil: base + PREMIUM_DURATION_MS, gems: save.gems - 120 });
  };

  const claimDaily = () => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    if (now - save.lastDailyClaim < day) return;
    const streak = (now - save.lastDailyClaim < day * 2) ? save.dailyStreak + 1 : 1;
    const reward = 100 + streak * 25;
    const gems = (streak % 7 === 0 ? 50 : 5) * (premium ? 2 : 1);
    sfx.reward();
    haptic([0, 30, 20, 40]);
    setDailyClaimed({ coins: reward, gems });
    onChange({ ...save, lastDailyClaim: now, dailyStreak: streak, coins: save.coins + reward, gems: save.gems + gems });
  };

  const claimPassTier = (tier: number, xpNeeded: number) => {
    if (save.battlePassXp < xpNeeded) return;
    if (save.claimedPassTiers?.includes(tier)) return;
    const { reward, premiumBonus } = PASS_TIERS[tier];
    sfx.reward();
    const next = { ...save, claimedPassTiers: [...(save.claimedPassTiers ?? []), tier] };
    if (reward.type === "coins" && reward.amount) next.coins += reward.amount;
    if (reward.type === "gems"  && reward.amount) next.gems  += reward.amount;
    if (reward.type === "skin"  && reward.id && !next.ownedSkins.includes(reward.id)) next.ownedSkins.push(reward.id);
    if (premium) {
      if (premiumBonus.type === "coins" && premiumBonus.amount) next.coins += premiumBonus.amount;
      if (premiumBonus.type === "gems"  && premiumBonus.amount) next.gems  += premiumBonus.amount;
    }
    onChange(next);
  };

  const DAY_MS = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const questsExpired = now - (save.questsLastReset ?? 0) >= DAY_MS;

  const claimQuest = (questId: string) => {
    const quest = DAILY_QUESTS.find(q => q.id === questId);
    if (!quest) return;
    const claimed = questsExpired ? [] : (save.dailyQuestsClaimed ?? []);
    const progress = questsExpired ? {} : (save.dailyQuestProgress ?? {});
    if (claimed.includes(questId)) return;
    const stat = progress[questId] ?? 0;
    if (stat < quest.goal) return;
    sfx.reward();
    haptic([0, 30, 20, 40]);
    onChange({
      ...save,
      coins: save.coins + quest.rewardCoins,
      gems: save.gems + quest.rewardGems,
      dailyQuestsClaimed: [...claimed, questId],
      dailyQuestProgress: progress,
      questsLastReset: questsExpired ? now : save.questsLastReset,
    });
  };

  const canDaily = now - save.lastDailyClaim >= DAY_MS;

  return (
    <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-pop">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-card rounded-2xl border-4 border-[var(--neon-pink)] shadow-[0_0_60px_var(--neon-pink)] p-4">
        <div className="flex justify-between items-center mb-4">
          <div>
            <div className="text-[10px] font-black tracking-[0.3em] text-muted-foreground">{t("modal.hub")}</div>
            <h2 className="text-2xl font-black neon-text-pink uppercase">{t("tab." + tab)}</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-black border border-[var(--neon-cyan)] text-white">✕</button>
        </div>
        <div className="flex gap-2 mb-4 text-sm font-black">
          <div className="px-3 py-1 rounded-full bg-black/60 border border-[var(--neon-yellow)] neon-text-yellow">🪙 {save.coins}</div>
          <div className="px-3 py-1 rounded-full bg-black/60 border border-[var(--neon-cyan)] neon-text-cyan">💎 {save.gems}</div>
        </div>

        {tab === "character" && (() => {
          const lang = getLang();
          const lookEmoji = SKINS.find(sk => sk.id === save.equippedSkin)?.emoji ?? "🤡";
          const rank: Record<string, number> = { common: 1, rare: 2, epic: 3, legendary: 4 };
          const gearPower = Object.values(save.equipped).reduce((p, uid) => {
            const it = save.inventory.find(i => i.uid === uid); const d = it && itemDef(it.defId);
            return p + (d ? it!.level * rank[d.rarity] : 0);
          }, 0);
          const gearEmoji = (slot: string): string | null => {
            const uid = save.equipped[slot];
            const it = uid ? save.inventory.find(i => i.uid === uid) : undefined;
            return (it && itemDef(it.defId)?.emoji) || null;
          };
          return (
            <div className="flex flex-col gap-3">
              {/* Charakter-Vorschau: Look + ausgerüstete Items drumherum */}
              <div className="flex items-center gap-3 rounded-2xl border-2 border-[var(--neon-purple)] bg-gradient-to-br from-[var(--neon-purple)]/15 to-black/50 p-3">
                <div className="relative h-24 w-24 shrink-0">
                  {/* leichter Boden-Glow */}
                  <div className="absolute left-1/2 bottom-1 h-4 w-16 -translate-x-1/2 rounded-full bg-[var(--neon-cyan)]/25 blur-md" />
                  {/* Charakter */}
                  <div className="absolute inset-0 flex items-center justify-center text-6xl animate-bounce-hard drop-shadow-[0_0_10px_var(--neon-cyan)]">{lookEmoji}</div>
                  {/* Waffe in der Hand (unten rechts, angewinkelt) */}
                  {gearEmoji("weapon") && <span className="absolute bottom-3 right-0 text-3xl drop-shadow-[0_1px_2px_#000]" style={{ transform: "rotate(-35deg)" }}>{gearEmoji("weapon")}</span>}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-black neon-text-cyan truncate">{save.playerName}</div>
                  <div className="text-[10px] text-white/55">{t("char.gearPower")}: <span className="neon-text-lime font-black">{gearPower}</span></div>
                  <button onClick={() => onSwitchTab?.("skins")} className="mt-1 text-[10px] font-black neon-text-pink underline">{t("char.changeLook")}</button>
                </div>
              </div>

              {/* Ausgerüstete Waffe */}
              <div className="text-xs font-black tracking-widest text-white/70">{t("char.slots")}</div>
              {(() => {
                const uid = save.equipped.weapon;
                const it = uid ? save.inventory.find(i => i.uid === uid) : null;
                const def = it ? itemDef(it.defId) : undefined;
                return (
                  <button onClick={() => it && unequipSlot("weapon")}
                    className="flex items-center gap-3 rounded-xl border-2 p-3 active:scale-95 transition-transform"
                    style={{ borderColor: def ? RARITY_COLOR[def.rarity] : "rgba(255,255,255,0.12)", background: def ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.3)" }}>
                    <div className="text-3xl">{def ? def.emoji : <span className="opacity-30">⚔️</span>}</div>
                    <div className="flex-1 text-left min-w-0">
                      {def ? <>
                        <div className="text-sm font-black text-white truncate">{def.name} <span style={{ color: RARITY_COLOR[def.rarity] }}>Lv{it!.level}</span></div>
                        <div className="text-[9px] text-white/55 truncate">{def.blurb[lang]}</div>
                      </> : <div className="text-xs font-black text-white/45">{t("char.empty")}</div>}
                    </div>
                  </button>
                );
              })()}

              {/* Item-Kisten */}
              <div className="text-xs font-black tracking-widest text-white/70">{t("char.crates")}</div>
              {crateResult && (() => {
                const d = itemDef(crateResult.defId);
                return d ? (
                  <div className="rounded-xl border-2 border-[var(--neon-lime)] bg-[var(--neon-lime)]/10 px-3 py-2 text-center text-xs font-black neon-text-lime animate-pop">
                    {t("char.got", { name: `${d.emoji} ${d.name}` })}
                  </div>
                ) : null;
              })()}
              <div className="grid grid-cols-3 gap-2">
                {CRATES.map(c => {
                  const afford = c.coinCost != null ? save.coins >= c.coinCost : save.gems >= (c.gemCost ?? 0);
                  return (
                    <button key={c.id} onClick={() => openCrate(c)} disabled={!afford}
                      className="flex flex-col items-center rounded-2xl border-2 border-[var(--neon-purple)] bg-black/40 p-3 active:scale-95 transition-transform disabled:opacity-35">
                      <div className="text-3xl">{c.emoji}</div>
                      <div className="text-[9px] font-black text-white truncate w-full text-center">{c.name[lang]}</div>
                      <div className="mt-1 rounded bg-[var(--neon-yellow)] text-black px-2 py-0.5 text-[10px] font-black">
                        {c.coinCost != null ? `🪙 ${c.coinCost.toLocaleString()}` : `💎 ${c.gemCost}`}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Inventar */}
              <div className="text-xs font-black tracking-widest text-white/70">{t("char.inventory")} ({save.inventory.length})</div>
              {save.inventory.length === 0 && <div className="text-center text-white/45 py-4 text-xs">{t("char.emptyInv")}</div>}
              {[...save.inventory].reverse().map(it => {
                const def = itemDef(it.defId);
                if (!def) return null;
                const equipped = save.equipped[def.slot] === it.uid;
                const maxed = it.level >= MAX_ITEM_LEVEL;
                const gemUp = upgradeIsGem(it.level);
                const upCost = gemUp ? itemUpgradeGemCost(def, it.level) : itemUpgradeCost(def, it.level);
                const canUp = !maxed && (gemUp ? save.gems >= upCost : save.coins >= upCost);
                return (
                  <div key={it.uid} className="flex items-center gap-2 p-2 rounded-xl border-2 bg-black/40" style={{ borderColor: RARITY_COLOR[def.rarity] }}>
                    <div className="text-2xl shrink-0">{def.emoji}</div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-black text-white truncate">{def.name} <span style={{ color: RARITY_COLOR[def.rarity] }}>Lv{it.level}</span></div>
                      <div className="text-[9px] text-white/55 truncate">{def.blurb[lang]}</div>
                    </div>
                    <button onClick={() => equipItem(it)} disabled={equipped}
                      className="shrink-0 px-2 py-1.5 rounded text-[10px] font-black bg-[var(--neon-cyan)] text-black disabled:opacity-40">
                      {equipped ? t("char.equipped") : t("char.equip")}
                    </button>
                    <button onClick={() => upgradeItem(it)} disabled={!canUp}
                      className="shrink-0 px-2 py-1.5 rounded text-[10px] font-black text-black disabled:opacity-40"
                      style={{ background: gemUp ? "var(--neon-cyan)" : "var(--neon-lime)" }}>
                      {maxed ? t("char.maxLevel") : `⬆️ ${gemUp ? "💎" : "🪙"} ${upCost.toLocaleString()}`}
                    </button>
                    <button onClick={() => sellItem(it)}
                      className="shrink-0 px-2 py-1.5 rounded text-[10px] font-black bg-black border border-[var(--neon-pink)] neon-text-pink">
                      {t("char.sell", { n: itemSellValue(def, it.level).toLocaleString() })}
                    </button>
                  </div>
                );
              })}
              <div className="text-center text-[9px] text-white/35 pt-1">{t("char.market")}</div>
            </div>
          );
        })()}

        {tab === "market" && (
          <div className="flex flex-col gap-3">
            {!isLoggedIn ? (
              <button onClick={onLoginRequest}
                className="flex items-center gap-2.5 rounded-xl border-2 border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 p-3 text-left active:scale-95 transition-transform">
                <span className="text-xl">🔓</span>
                <span className="text-xs font-black neon-text-cyan">{t("market.loginReq")}</span>
              </button>
            ) : (() => {
              const lang = getLang();
              return (
                <>
                  {marketMsg && (
                    <div className={`rounded-xl border-2 px-3 py-2 text-center text-xs font-black animate-pop ${marketMsg.ok ? "border-[var(--neon-lime)] neon-text-lime bg-[var(--neon-lime)]/10" : "border-[var(--neon-pink)] neon-text-pink bg-[var(--neon-pink)]/10"}`}>
                      {marketMsg.text}
                    </div>
                  )}

                  {/* Browse */}
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-black tracking-widest text-white/70">{t("market.browse")}</div>
                    <button onClick={loadMarket} disabled={marketLoading}
                      className="px-2.5 py-1 rounded-full border border-[var(--neon-cyan)]/40 text-[10px] font-black neon-text-cyan disabled:opacity-40 active:scale-95 transition-transform">
                      {marketLoading ? "…" : t("market.refresh")}
                    </button>
                  </div>
                  {marketLoading && <div className="text-center text-white/50 py-6 animate-pulse">…</div>}
                  {!marketLoading && market && market.length === 0 && (
                    <div className="text-center text-white/45 py-4 text-xs">{t("market.empty")}</div>
                  )}
                  {!marketLoading && market && market.map((l) => {
                    const d = itemDef(l.def_id); if (!d) return null;
                    const afford = save.coins >= l.price;
                    return (
                      <div key={l.id} className="flex items-center gap-2 p-2 rounded-xl border-2 bg-black/40" style={{ borderColor: RARITY_COLOR[d.rarity] }}>
                        <div className="text-2xl shrink-0">{d.emoji}</div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-black text-white truncate">{d.name} <span style={{ color: RARITY_COLOR[d.rarity] }}>Lv{l.level}</span></div>
                          <div className="text-[9px] text-white/45 truncate">{t("market.by", { name: l.seller_name })}</div>
                        </div>
                        <button onClick={() => doBuy(l)} disabled={!afford}
                          className="shrink-0 px-3 py-2 rounded-lg text-[10px] font-black bg-[var(--neon-lime)] text-black disabled:opacity-35">
                          {t("market.buy")} 🪙{l.price.toLocaleString()}
                        </button>
                      </div>
                    );
                  })}

                  {/* My listings */}
                  {myListings.length > 0 && (
                    <>
                      <div className="text-xs font-black tracking-widest text-white/70 pt-1">{t("market.mine")}</div>
                      {myListings.map((l) => {
                        const d = itemDef(l.def_id); if (!d) return null;
                        return (
                          <div key={l.id} className="flex items-center gap-2 p-2 rounded-xl border-2 border-white/15 bg-black/40">
                            <div className="text-2xl shrink-0">{d.emoji}</div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-black text-white truncate">{d.name} Lv{l.level}</div>
                              <div className="text-[9px] text-white/45">🪙 {l.price.toLocaleString()}</div>
                            </div>
                            <button onClick={() => doCancel(l)}
                              className="shrink-0 px-3 py-2 rounded-lg text-[10px] font-black bg-black border border-[var(--neon-pink)] neon-text-pink">
                              {t("market.cancel")}
                            </button>
                          </div>
                        );
                      })}
                    </>
                  )}

                  {/* Sell from inventory */}
                  <div className="text-xs font-black tracking-widest text-white/70 pt-1">{t("market.sellInv")}</div>
                  {save.inventory.length === 0 && <div className="text-center text-white/45 py-3 text-xs">{t("market.noInv")}</div>}
                  {save.inventory.map((it) => {
                    const d = itemDef(it.defId); if (!d) return null;
                    return (
                      <div key={it.uid} className="flex items-center gap-2 p-2 rounded-xl border-2 bg-black/40" style={{ borderColor: RARITY_COLOR[d.rarity] }}>
                        <div className="text-2xl shrink-0">{d.emoji}</div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-black text-white truncate">{d.name} <span style={{ color: RARITY_COLOR[d.rarity] }}>Lv{it.level}</span></div>
                          <div className="text-[9px] text-white/45 truncate">{d.blurb[lang]}</div>
                        </div>
                        <button onClick={() => doListItem(it)}
                          className="shrink-0 px-3 py-2 rounded-lg text-[10px] font-black bg-[var(--neon-cyan)] text-black">
                          {t("market.list", { n: marketSuggestedPrice(it).toLocaleString() })}
                        </button>
                      </div>
                    );
                  })}

                  <div className="text-center text-[9px] text-white/35 pt-1">{t("market.hint")}</div>
                </>
              );
            })()}
          </div>
        )}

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
                const isGem = s.gemPrice != null;
                const accent = isGem ? "var(--neon-cyan)" : RARITY_COLOR[s.rarity];
                const affordable = owned || (isGem ? save.gems >= (s.gemPrice ?? 0) : save.coins >= s.price);
                return (
                  <button key={s.id} onClick={() => buySkin(s)}
                    className={`relative rounded-xl border-2 p-2 transition-transform active:scale-95 ${affordable ? "hover:scale-105" : ""} ${isGem && !owned ? "animate-pulse-glow" : ""}`}
                    style={{
                      borderColor: accent,
                      background: equipped ? "rgba(255,255,255,0.07)" : isGem ? "color-mix(in srgb, var(--neon-cyan) 10%, black)" : "rgba(0,0,0,0.35)",
                      boxShadow: equipped
                        ? `0 0 18px -2px ${accent}`
                        : owned ? `0 0 9px -4px ${accent}` : isGem ? `0 0 14px -4px var(--neon-cyan)` : "none",
                    }}>
                    {isGem && !owned && (
                      <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black border border-[var(--neon-cyan)] px-1.5 text-[7px] font-black neon-text-cyan">MYTHIC</span>
                    )}
                    <div className={`text-4xl ${owned ? "" : "opacity-70 grayscale-[0.5]"}`}>{s.emoji}</div>
                    <div className="truncate text-[9px] font-black text-white">{s.name}</div>
                    <div className="text-[8px] font-black uppercase" style={{ color: accent }}>{isGem ? "mythic" : s.rarity}</div>
                    <div className="mt-0.5 text-[10px] font-black">
                      {equipped ? <span className="neon-text-lime">✓ ON</span>
                        : owned ? <span className="neon-text-cyan">EQUIP</span>
                        : isGem ? <span className={affordable ? "neon-text-cyan" : "text-white/45"}>💎 {s.gemPrice}</span>
                        : <span className={affordable ? "neon-text-lime" : "text-white/45"}>🪙 {s.price.toLocaleString()}</span>}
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
            {/* ── DIAMANTEN AUFLADEN (Echtgeld) ── */}
            <div className="relative overflow-hidden rounded-xl border border-[var(--neon-cyan)]/30 bg-gradient-to-r from-[var(--neon-cyan)]/10 to-[var(--neon-purple)]/10 px-3 py-2">
              <span className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-white/20 blur-md animate-sheen" />
              <div className="flex items-center justify-between">
                <div className="text-sm font-black tracking-wide neon-text-cyan">{t("shop.topup")}</div>
                <div className="text-[9px] font-black neon-text-lime">{t("common.secure")}</div>
              </div>
            </div>
            {!purchasesLive && (
              <div className="rounded-xl border border-[var(--neon-yellow)]/30 bg-[var(--neon-yellow)]/5 px-3 py-2 text-center text-[10px] font-black text-white/70">
                {t("buy.appOnly")}
              </div>
            )}

            {purchaseMsg && (
              <div className={`rounded-xl border-2 px-3 py-2 text-center text-xs font-black animate-pop ${purchaseMsg.ok ? "border-[var(--neon-lime)] neon-text-lime bg-[var(--neon-lime)]/10" : "border-[var(--neon-pink)] neon-text-pink bg-[var(--neon-pink)]/10"}`}>
                {purchaseMsg.ok ? "✅ " : "⚠️ "}{purchaseMsg.text}
              </div>
            )}

            {/* HERO: bestes Wert-Paket — groß & auffällig */}
            {(() => {
              const hero = GEM_PACKAGES.find((p) => p.popular) ?? GEM_PACKAGES[2];
              const busy = buyingPkg === hero.id;
              const val = bonusValuePct(hero);
              return (
                <button onClick={() => buyGemPackage(hero)} disabled={!!buyingPkg}
                  className="relative overflow-hidden rounded-2xl border-2 border-[var(--neon-pink)] bg-gradient-to-br from-[var(--neon-pink)]/20 via-card to-[var(--neon-purple)]/20 p-4 text-left shadow-[0_0_30px_-4px_var(--neon-pink)] active:scale-[0.98] transition-transform disabled:opacity-60">
                  <span className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-white/25 blur-md animate-sheen" />
                  <div className="absolute -right-10 top-3 rotate-45 bg-[var(--neon-pink)] px-12 py-0.5 text-[9px] font-black text-white shadow-[0_0_10px_var(--neon-pink)]">{t("shop.popular")}</div>
                  <div className="flex items-center gap-3">
                    <div className="text-6xl leading-none animate-bounce-hard drop-shadow-[0_0_12px_var(--neon-cyan)]">{hero.emoji}</div>
                    <div className="min-w-0 flex-1">
                      <div className="text-3xl font-black neon-text-cyan tabular-nums leading-none">{totalGems(hero).toLocaleString()} 💎</div>
                      <div className="mt-0.5 text-xs font-black neon-text-lime">{t("shop.freeBonus", { n: hero.bonusGems })} {val > 0 && `· ${t("shop.value", { n: val })}`}</div>
                    </div>
                  </div>
                  <div className="mt-3 w-full rounded-xl bg-[var(--neon-yellow)] py-2.5 text-center text-base font-black text-black shadow-[0_0_18px_-4px_var(--neon-yellow)]">
                    {busy ? "…" : t("shop.grabNow", { price: formatPrice(hero.priceEur) })}
                  </div>
                </button>
              );
            })()}

            {/* Restliche Pakete im Grid */}
            <div className="grid grid-cols-2 gap-2">
              {GEM_PACKAGES.filter((p) => !p.popular).map((pkg) => {
                const busy = buyingPkg === pkg.id;
                const val = bonusValuePct(pkg);
                const accent = pkg.best ? "var(--legendary)" : "var(--neon-purple)";
                return (
                  <button key={pkg.id} onClick={() => buyGemPackage(pkg)} disabled={!!buyingPkg}
                    className={`relative flex flex-col items-center rounded-2xl border-2 p-3 transition-transform active:scale-95 disabled:opacity-60 ${pkg.best ? "animate-pulse-glow" : ""}`}
                    style={{
                      borderColor: accent,
                      background: pkg.best ? "color-mix(in srgb, var(--legendary) 14%, black)" : "rgba(0,0,0,0.4)",
                      boxShadow: pkg.best ? "0 0 22px -6px var(--legendary)" : "none",
                    }}>
                    {pkg.badge && (
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[8px] font-black border"
                        style={{ background: "black", color: pkg.best ? "var(--legendary)" : "var(--neon-cyan)", borderColor: pkg.best ? "var(--legendary)" : "var(--neon-cyan)" }}>
                        {pkg.badge}
                      </span>
                    )}
                    <div className="mt-1 text-4xl leading-none">{pkg.emoji}</div>
                    <div className="mt-1 text-lg font-black neon-text-cyan tabular-nums leading-none">{totalGems(pkg).toLocaleString()}</div>
                    {pkg.bonusGems > 0
                      ? <div className="text-[9px] font-black neon-text-lime">{t("shop.freeBonus", { n: pkg.bonusGems })}{val > 0 ? ` · +${val}%` : ""}</div>
                      : <div className="text-[9px] font-black text-white/35">{t("shop.basePack")}</div>}
                    <div className="mt-1.5 w-full rounded-lg bg-[var(--neon-yellow)] py-1 text-center text-xs font-black text-black">
                      {busy ? "…" : formatPrice(pkg.priceEur)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* ── PREMIUM (30-Tage-Pass via Gems) ── */}
            <div className="relative mt-1 overflow-hidden rounded-2xl border-2 border-[var(--neon-yellow)] bg-gradient-to-br from-[var(--legendary)]/25 to-card p-4 shadow-[0_0_30px_-2px_var(--legendary)]">
              <div className="flex items-center gap-3">
                <div className="text-5xl animate-bounce-hard">👑</div>
                <div>
                  <div className="text-[10px] font-black tracking-widest neon-text-yellow">{t("shop.premiumTitle")}</div>
                  <div className="text-xl font-black">{premium ? t("shop.premiumActive", { n: premiumDaysLeft(save) }) : t("shop.goPremium")}</div>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-1.5 text-xs">
                {[
                  ["🎡", t("shop.perk1")],
                  ["🏅", t("shop.perk2")],
                  ["🎁", t("shop.perk3")],
                  ["🌠", t("shop.perk4")],
                ].map(([e, label]) => (
                  <div key={label} className="flex items-center gap-2 rounded-lg bg-black/40 px-2 py-1.5">
                    <span className="text-base">{e}</span>
                    <span className="font-black text-white/90">{label}</span>
                  </div>
                ))}
              </div>
              <button onClick={unlockPremium} disabled={save.gems < 120}
                className="chaos-btn mt-3 w-full py-3 text-sm active:[&]:chaos-btn-active disabled:opacity-50">
                {premium ? t("shop.premiumExtend") : t("shop.premiumUnlock")}
              </button>
            </div>

            <div className="rounded-xl border border-[var(--neon-yellow)]/30 bg-[var(--neon-yellow)]/5 px-3 py-2 text-center text-[10px] font-black text-white/60">
              {t("shop.needGold")}
            </div>
          </div>
        )}

        {tab === "gold" && (
          <div className="flex flex-col gap-3">
            {/* ── GOLD AUFLADEN (Echtgeld) ── */}
            <div className="relative overflow-hidden rounded-xl border border-[var(--neon-yellow)]/40 bg-gradient-to-r from-[var(--neon-yellow)]/12 to-[var(--legendary)]/12 px-3 py-2">
              <span className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-white/20 blur-md animate-sheen" />
              <div className="flex items-center justify-between">
                <div className="text-sm font-black tracking-wide neon-text-yellow">{t("gold.topup")}</div>
                <div className="text-[9px] font-black neon-text-lime">{t("common.secure")}</div>
              </div>
            </div>
            {!purchasesLive && (
              <div className="rounded-xl border border-[var(--neon-yellow)]/30 bg-[var(--neon-yellow)]/5 px-3 py-2 text-center text-[10px] font-black text-white/70">
                {t("buy.appOnly")}
              </div>
            )}

            {purchaseMsg && (
              <div className={`rounded-xl border-2 px-3 py-2 text-center text-xs font-black animate-pop ${purchaseMsg.ok ? "border-[var(--neon-lime)] neon-text-lime bg-[var(--neon-lime)]/10" : "border-[var(--neon-pink)] neon-text-pink bg-[var(--neon-pink)]/10"}`}>
                {purchaseMsg.ok ? "✅ " : "⚠️ "}{purchaseMsg.text}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {GOLD_PACKAGES.map((pkg) => {
                const busy = buyingPkg === pkg.id;
                const featured = pkg.popular || pkg.best;
                const accent = pkg.best ? "var(--legendary)" : pkg.popular ? "var(--neon-pink)" : "var(--neon-yellow)";
                return (
                  <button key={pkg.id} onClick={() => buyGoldPackage(pkg)} disabled={!!buyingPkg}
                    className={`relative flex flex-col items-center rounded-2xl border-2 p-3 transition-transform active:scale-95 disabled:opacity-60 ${pkg.best ? "animate-pulse-glow" : ""}`}
                    style={{
                      borderColor: accent,
                      background: featured ? "color-mix(in srgb, var(--neon-yellow) 12%, black)" : "rgba(0,0,0,0.4)",
                      boxShadow: featured ? `0 0 20px -6px ${accent}` : "none",
                    }}>
                    {pkg.badge && (
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-0.5 text-[8px] font-black border"
                        style={{ background: "black", color: accent, borderColor: accent }}>
                        {pkg.badge}
                      </span>
                    )}
                    <div className="mt-1 text-4xl leading-none">{pkg.emoji}</div>
                    <div className="mt-1 text-lg font-black neon-text-yellow tabular-nums leading-none">{totalGold(pkg).toLocaleString()}</div>
                    {pkg.bonusCoins > 0
                      ? <div className="text-[9px] font-black neon-text-lime">{t("shop.freeBonus", { n: pkg.bonusCoins.toLocaleString() })}</div>
                      : <div className="text-[9px] font-black text-white/35">{t("shop.basePack")}</div>}
                    <div className="mt-1.5 w-full rounded-lg bg-[var(--neon-yellow)] py-1 text-center text-xs font-black text-black">
                      {busy ? "…" : formatPrice(pkg.priceEur)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* ── Diamanten → Gold ── */}
            <div className="flex items-center justify-between pt-1">
              <div className="text-xs font-black tracking-widest text-muted-foreground">{t("gold.gemToGold")}</div>
            </div>
            {GEM_TO_GOLD.map((p) => (
              <div key={p.id} className="p-3 rounded-xl border-2 border-[var(--neon-purple)] bg-background/60 flex items-center gap-3">
                <div className="text-4xl">{p.emoji}</div>
                <div className="flex-1 min-w-0">
                  <div className="mb-0.5 text-[9px] font-black neon-text-cyan">{p.badge}</div>
                  <div className="font-black text-foreground">{p.name}</div>
                  <div className="text-xs text-muted-foreground">{p.desc}</div>
                </div>
                <button onClick={() => buyGemToGold(p)} disabled={save.gems < p.cost}
                  className="chaos-btn min-w-20 px-3 py-2 text-xs active:[&]:chaos-btn-active disabled:opacity-35">
                  💎 {p.cost}
                </button>
              </div>
            ))}

            {/* ── Gold → Diamanten ── */}
            <div className="flex items-center justify-between pt-1">
              <div className="text-xs font-black tracking-widest text-muted-foreground">{t("gold.goldToGem")}</div>
            </div>
            {GOLD_TO_GEM.map((p) => (
              <div key={p.id} className="p-3 rounded-xl border-2 border-[var(--neon-cyan)]/50 bg-background/60 flex items-center gap-3">
                <div className="text-4xl">{p.emoji}</div>
                <div className="flex-1 min-w-0">
                  <div className="mb-0.5 text-[9px] font-black neon-text-cyan">{p.badge}</div>
                  <div className="font-black text-foreground">{p.name}</div>
                  <div className="text-xs text-muted-foreground">{p.desc}</div>
                </div>
                <button onClick={() => buyGoldToGem(p)} disabled={save.coins < p.cost}
                  className="min-w-20 px-3 py-2 text-xs rounded-lg font-black bg-[var(--neon-cyan)] text-black active:scale-95 transition-transform disabled:opacity-35">
                  🪙 {p.cost.toLocaleString()}
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === "powerups" && (
          <div className="flex flex-col gap-2">
            <div className="rounded-xl border border-[var(--neon-purple)]/40 bg-[var(--neon-purple)]/10 px-3 py-2 text-center text-[11px] font-black text-white/75">
              ⚡ {t("lab.intro")}
            </div>
            {(() => {
              const owned = META_UPGRADES.filter((u) => (save.metaUpgrades?.[u.id] ?? 0) > 0);
              if (owned.length === 0) return null;
              return (
                <div className="rounded-xl border border-[var(--neon-lime)]/30 bg-black/40 px-2.5 py-2">
                  <div className="text-[9px] font-black tracking-widest text-white/50 mb-1">{t("game.build")}</div>
                  <div className="flex flex-wrap gap-1">
                    {owned.map((u) => (
                      <span key={u.id} className="inline-flex items-center gap-1 rounded-full bg-[var(--neon-lime)]/10 border border-[var(--neon-lime)]/40 px-2 py-0.5 text-[10px] font-black neon-text-lime">
                        {u.emoji} {save.metaUpgrades[u.id]}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}
            {META_UPGRADES.map((u) => {
              const owned = save.metaUpgrades?.[u.id] ?? 0;
              const maxed = owned >= u.maxLevel;
              const cost = metaCost(u, owned);
              const affordable = !maxed && save.gems >= cost;
              return (
                <div key={u.id} className="flex items-center gap-3 p-2.5 rounded-xl border-2 border-[var(--neon-purple)]/50 bg-black/40">
                  <div className="text-3xl shrink-0">{u.emoji}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-black text-white truncate">{metaName(u)}</span>
                      <span className="text-[9px] font-black neon-text-cyan shrink-0">LV {owned}/{u.maxLevel}</span>
                    </div>
                    <div className="text-[10px] text-white/55">{metaDesc(u)}</div>
                    <div className="mt-1 flex gap-0.5">
                      {Array.from({ length: u.maxLevel }).map((_, i) => (
                        <span key={i} className="h-1 flex-1 rounded-full" style={{ background: i < owned ? "var(--neon-lime)" : "rgba(255,255,255,0.12)" }} />
                      ))}
                    </div>
                  </div>
                  <button onClick={() => buyMeta(u.id, owned, cost, u.maxLevel)} disabled={!affordable}
                    className="shrink-0 min-w-16 px-3 py-2 rounded-lg text-xs font-black bg-[var(--neon-lime)] text-black active:scale-95 transition-transform disabled:opacity-35">
                    {maxed ? t("lab.maxed") : `💎 ${cost}`}
                  </button>
                </div>
              );
            })}

            {/* ── Pre-Run-Booster (Verbrauchsgegenstände) ── */}
            <div className="mt-2 flex items-center justify-between">
              <div className="text-xs font-black tracking-widest neon-text-yellow">{t("lab.boosters")}</div>
            </div>
            <div className="text-[9px] text-white/40 -mt-1 mb-0.5">{t("lab.boostersHint")}</div>
            {BOOSTERS.map((b) => {
              const armed = (save.armedBoosts ?? []).includes(b.id);
              const affordable = armed || save.gems >= b.gemCost;
              return (
                <div key={b.id} className={`flex items-center gap-3 p-2.5 rounded-xl border-2 ${armed ? "border-[var(--neon-lime)] bg-[var(--neon-lime)]/10" : "border-[var(--neon-yellow)]/40 bg-black/40"}`}>
                  <div className="text-3xl shrink-0">{b.emoji}</div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-black text-white truncate">{boosterName(b)}</div>
                    <div className="text-[10px] text-white/55">{boosterDesc(b)}</div>
                  </div>
                  <button onClick={() => armBooster(b)} disabled={!affordable || armed}
                    className="shrink-0 min-w-16 px-3 py-2 rounded-lg text-xs font-black bg-[var(--neon-yellow)] text-black active:scale-95 transition-transform disabled:opacity-35">
                    {armed ? t("lab.armed") : `💎 ${b.gemCost}`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === "settings" && (
          <div className="flex flex-col gap-5">
            <div>
              <div className="text-xs font-black tracking-widest text-white/70 mb-2">🌐 {t("set.language")}</div>
              <div className="flex gap-2">
                {(["en", "de"] as Lang[]).map((code) => (
                  <button key={code} onClick={() => changeLanguage(code)}
                    className={`flex-1 rounded-xl border-2 py-3 text-sm font-black transition-transform active:scale-95 ${save.language === code ? "border-[var(--neon-cyan)] neon-text-cyan bg-[var(--neon-cyan)]/10" : "border-white/10 text-white/55"}`}>
                    {code === "en" ? "🇬🇧 English" : "🇩🇪 Deutsch"}
                  </button>
                ))}
              </div>
              <div className="mt-1.5 text-[10px] text-white/40">{t("set.langAuto")}</div>
            </div>
            <div>
              <div className="text-xs font-black tracking-widest text-white/70 mb-2">🔊 {t("set.sound")}</div>
              <button onClick={() => setMuted(audioState.toggle())}
                className="w-full rounded-xl border-2 border-[var(--neon-purple)] py-3 text-sm font-black text-white active:scale-95 transition-transform">
                {muted ? t("set.soundOff") : t("set.soundOn")}
              </button>
            </div>
            <div>
              <div className="text-xs font-black tracking-widest text-white/70 mb-2">🎮 {t("set.graphics")}</div>
              <button onClick={() => onChange({ ...save, perfMode: !save.perfMode })}
                className={`w-full rounded-xl border-2 py-3 text-sm font-black active:scale-95 transition-transform ${save.perfMode ? "border-[var(--neon-lime)] neon-text-lime bg-[var(--neon-lime)]/10" : "border-[var(--neon-purple)] text-white"}`}>
                {save.perfMode ? t("set.perfOn") : t("set.perfOff")}
              </button>
            </div>
            <div>
              <div className="text-xs font-black tracking-widest text-white/70 mb-2">👤 {t("set.account")}</div>
              {isLoggedIn ? (
                <div className="rounded-xl border-2 border-[var(--neon-lime)]/40 bg-[var(--neon-lime)]/5 py-3 text-center text-sm font-black neon-text-lime">☁️ {t("menu.cloudActive")}</div>
              ) : (
                <button onClick={onLoginRequest}
                  className="w-full rounded-xl border-2 border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 py-3 text-sm font-black neon-text-cyan active:scale-95 transition-transform">
                  🔓 {t("menu.loginTitle")}
                </button>
              )}
            </div>
            <div className="text-center text-[10px] text-white/30">Brainrot Bossfight · v1.5</div>
          </div>
        )}

        {tab === "lootbox" && <CaseOpening save={save} onChange={onChange} />}

        {tab === "wheel" && <LuckyWheel save={save} onChange={onChange} />}

        {tab === "battlepass" && (
          <div className="flex flex-col gap-2">
            <div className={`mb-2 rounded-xl border-2 p-3 ${premium ? "border-[var(--neon-yellow)] bg-[var(--legendary)]/15" : "border-border bg-background/50"}`}>
              <div className="flex items-center justify-between">
                <div><div className="text-xs font-black neon-text-yellow">{t("bp.premiumTrack")}</div><div className="text-[10px] text-muted-foreground">{premium ? t("bp.premiumLeft", { n: premiumDaysLeft(save) }) : t("bp.premiumDesc")}</div></div>
                <button onClick={unlockPremium} disabled={save.gems < 120} className="chaos-btn px-3 py-2 text-[10px] disabled:opacity-50">
                  {premium ? "+30 TAGE" : "💎 120"}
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
                    <span className="neon-text-lime tabular-nums">{t("bp.passXp", { n: save.battlePassXp })}</span>
                    <span className="text-white/60">{next ? t("bp.next", { lvl: next.level, xp: next.xpNeeded }) : t("bp.maxTier")}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full border border-white/10 bg-black/60">
                    <div className="h-full rounded-full bg-gradient-to-r from-[var(--neon-lime)] to-[var(--neon-cyan)] transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })()}
            {PASS_TIERS.map((t, i) => {
              const unlocked = save.battlePassXp >= t.xpNeeded;
              const claimed  = save.claimedPassTiers?.includes(i);
              return (
                <div key={i} className="rounded-xl border-2 overflow-hidden"
                  style={{ borderColor: claimed ? "rgba(95,234,255,0.35)" : unlocked ? "var(--neon-lime)" : "rgba(255,255,255,0.08)" }}>
                  <div className="flex items-center">
                    {/* Tier label */}
                    <div className="w-10 shrink-0 flex flex-col items-center justify-center py-2 border-r border-white/10 text-[9px] font-black text-white/50">
                      T{t.level}
                    </div>
                    {/* Free track */}
                    <div className="flex-1 flex items-center gap-2 px-2 py-2">
                      <span className="text-2xl">{t.reward.emoji}</span>
                      <div className="text-[10px] font-black text-white/80">
                        {t.reward.type === "skin" ? "SKIN" : `${t.reward.amount} ${t.reward.type.toUpperCase()}`}
                      </div>
                    </div>
                    {/* Premium track */}
                    <div className={`flex items-center gap-2 px-2 py-2 border-l border-white/10 ${premium ? "opacity-100" : "opacity-35"}`}>
                      <span className="text-[10px] neon-text-yellow">👑</span>
                      <span className="text-xl">{t.premiumBonus.emoji}</span>
                      <div className="text-[10px] font-black text-white/70 w-16">
                        +{t.premiumBonus.amount} {t.premiumBonus.type.toUpperCase()}
                      </div>
                    </div>
                    {/* Claim button */}
                    <button disabled={!unlocked || claimed} onClick={() => claimPassTier(i, t.xpNeeded)}
                      className="shrink-0 mr-2 px-2.5 py-1 rounded text-[10px] font-black disabled:opacity-25"
                      style={{ background: claimed ? "rgba(95,234,255,0.2)" : unlocked ? "var(--neon-lime)" : "rgba(255,255,255,0.1)", color: (claimed || !unlocked) ? "white" : "black" }}>
                      {claimed ? "✓" : "CLAIM"}
                    </button>
                  </div>
                  <div className="h-0.5 bg-black/60 mx-2">
                    <div className="h-full bg-[var(--neon-lime)]/40 transition-all" style={{ width: unlocked ? "100%" : `${Math.min(100, (save.battlePassXp / t.xpNeeded) * 100)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === "daily" && (() => {
          const effectiveProgress = questsExpired ? {} : (save.dailyQuestProgress ?? {});
          const effectiveClaimed  = questsExpired ? [] : (save.dailyQuestsClaimed ?? []);
          return (
            <div className="flex flex-col gap-4">
              {/* ── Daily login reward ── */}
              <div className="relative text-center">
                <div className="relative inline-block">
                  <div className="text-7xl my-2 animate-bounce-hard">🎁</div>
                  {dailyClaimed && <RewardBurst emojis={["🪙", "💎", "✨", "🎉"]} count={32} />}
                </div>
                <div className="text-xl font-black neon-text-cyan">{t("daily.title")}</div>
                <div className="text-sm text-white/70 mb-3">{t("daily.streak", { n: save.dailyStreak })}{premium && <span className="ml-1 neon-text-yellow">{t("daily.2xgems")}</span>}</div>
                <div className="grid grid-cols-7 gap-1 mb-3">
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
                    {canDaily ? t("daily.claim") : t("daily.comeBack")}
                  </button>
                )}
              </div>

              {/* ── Daily Quests ── */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-black tracking-widest text-white/70">{t("quests.title")}</div>
                  <div className="text-[10px] neon-text-lime">{t("quests.done", { n: effectiveClaimed.length, m: DAILY_QUESTS.length })}</div>
                </div>
                <div className="flex flex-col gap-2">
                  {DAILY_QUESTS.map((q) => {
                    const prog    = effectiveProgress[q.id] ?? 0;
                    const claimed = effectiveClaimed.includes(q.id);
                    const done    = prog >= q.goal;
                    const pct     = Math.min(100, (prog / q.goal) * 100);
                    return (
                      <div key={q.id}
                        className={`p-3 rounded-xl border-2 ${claimed ? "border-[var(--neon-lime)]/50 bg-[var(--neon-lime)]/8" : done ? "border-[var(--neon-yellow)] bg-[var(--neon-yellow)]/8" : "border-white/10 bg-black/40"}`}>
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-2xl">{q.emoji}</span>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-black text-white">{q.desc}</div>
                            <div className="text-[10px] text-white/50">
                              {q.rewardCoins > 0 && <span className="neon-text-yellow">🪙 +{q.rewardCoins}</span>}
                              {q.rewardGems  > 0 && <span className="ml-1.5 neon-text-cyan">💎 +{q.rewardGems}</span>}
                            </div>
                          </div>
                          <button onClick={() => claimQuest(q.id)} disabled={!done || claimed}
                            className={`px-3 py-1 rounded text-[10px] font-black transition-opacity ${claimed ? "bg-[var(--neon-lime)]/30 text-white/60" : done ? "bg-[var(--neon-yellow)] text-black" : "bg-white/10 text-white/30"} disabled:cursor-default`}>
                            {claimed ? t("quests.claimed") : done ? t("quests.claim") : `${prog}/${q.goal}`}
                          </button>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-black/60 border border-white/10">
                          <div className="h-full rounded-full bg-gradient-to-r from-[var(--neon-yellow)] to-[var(--neon-lime)] transition-all"
                            style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

        {tab === "leaderboard" && (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2 mb-1">
              <button onClick={() => setLbView("online")}
                className={`flex-1 py-1.5 rounded-full text-xs font-black border-2 transition-colors ${lbView === "online" ? "border-[var(--neon-cyan)] neon-text-cyan bg-[var(--neon-cyan)]/10" : "border-white/10 text-white/50"}`}>
                {t("lb.online")}
              </button>
              <button onClick={() => setLbView("local")}
                className={`flex-1 py-1.5 rounded-full text-xs font-black border-2 transition-colors ${lbView === "local" ? "border-[var(--neon-lime)] neon-text-lime bg-[var(--neon-lime)]/10" : "border-white/10 text-white/50"}`}>
                {t("lb.local")}
              </button>
            </div>

            {lbView === "online" && (
              <>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-white/60">{t("lb.globalGoons")}</span>
                  <button onClick={loadOnlineLeaderboard} disabled={onlineLoading}
                    className="px-2.5 py-1 rounded-full border border-[var(--neon-cyan)]/40 text-[10px] font-black neon-text-cyan disabled:opacity-40 active:scale-95 transition-transform">
                    {onlineLoading ? "…" : t("lb.refresh")}
                  </button>
                </div>

                {!isLoggedIn && onLoginRequest && (
                  <button onClick={onLoginRequest}
                    className="flex items-center gap-2 p-2.5 rounded-xl border-2 border-[var(--neon-cyan)]/40 bg-[var(--neon-cyan)]/5 mb-1 active:scale-95 transition-transform w-full text-left">
                    <span className="text-base">🔓</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-black neon-text-cyan">{t("lb.loginToAppear")}</div>
                      <div className="text-[9px] text-white/45">{t("lb.loginSub")}</div>
                    </div>
                    <span className="text-[10px] font-black neon-text-cyan shrink-0">→</span>
                  </button>
                )}

                {onlineLoading && <div className="text-center text-white/50 py-8 animate-pulse">{t("lb.loading")}</div>}
                {!onlineLoading && online && online.length === 0 && (
                  <div className="text-center text-white/50 py-8">{t("lb.empty")}</div>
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
                          {e.username} {isYou && <span className="text-[10px] neon-text-cyan">{t("lb.you")}</span>}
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
                <div className="text-center text-xs text-white/60 mb-1">{t("lb.localGoons")}</div>
                {save.leaderboard.length === 0 && (
                  <div className="text-center text-white/50 py-8">{t("lb.noRuns")}</div>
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
                          {e.name} {isYou && <span className="text-[10px] neon-text-lime">{t("lb.you")}</span>}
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
              {t("ach.progress", { n: save.unlockedAchievements?.length ?? 0, m: ACHIEVEMENTS.length })}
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

      {/* ── Kauf-Belohnungs-Feier (Echtgeld-Diamanten) ── */}
      {celebration && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-sm animate-pop overflow-hidden"
          onClick={() => setCelebration(null)}>
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
            style={{ background: "var(--neon-cyan)", opacity: 0.22 }} />
          <RewardBurst emojis={["💎", "✨", "🎉", "💠", "⭐", "🪙"]} count={52} />
          <div className="relative text-center px-6">
            <div className="text-8xl animate-bounce-hard drop-shadow-[0_0_28px_var(--neon-cyan)]">💎</div>
            <div className="mt-2 text-3xl font-black animate-rainbow-text animate-title-glow">{t("cel.title")}</div>
            <div className="mt-1 text-5xl font-black neon-text-cyan tabular-nums animate-pop">+{celebration.gems.toLocaleString()}</div>
            <div className="mt-1 text-sm font-black text-white/80">{t("cel.credited")}</div>
            <div className="mt-1 text-[11px] text-white/55">{t("cel.thanks")}</div>
            <button onClick={() => setCelebration(null)}
              className="chaos-btn mt-5 px-12 py-3.5 text-lg active:[&]:chaos-btn-active">{t("cel.cta")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
