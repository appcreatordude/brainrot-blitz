import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Game } from "@/game/Game";
import { Modal } from "@/game/Modal";
import { AuthModal } from "@/game/AuthModal";
import { SKINS, RARITY_COLOR } from "@/game/data";
import { defaultSave, isPremiumActive, premiumDaysLeft, type SaveData, type LeaderboardEntry } from "@/game/types";
import { loadSave, saveGame } from "@/game/storage";
import { sfx, audioState } from "@/game/audio";
import { music } from "@/game/music";
import { adsEnabled, showRewarded, showInterstitial } from "@/game/ads";
import { t, setLang, detectLang } from "@/game/i18n";
import { BOOSTERS, boosterName } from "@/game/boosters";
import { itemDef, type OwnedItem } from "@/game/items";
import { newlyUnlocked, ACHIEVEMENTS, type Achievement } from "@/game/achievements";
import { RewardBurst } from "@/game/RewardBurst";
import { MAPS, getMap } from "@/game/maps";
import { MODES, getMode } from "@/game/modes";
import { useAuth } from "@/integrations/supabase/useAuth";
import { loadCloudSave, pushCloudSave } from "@/integrations/supabase/cloudSave";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Brainrot Bossfight 💀 Skibidi Survivor" },
      { name: "description", content: "Survive endless waves of cursed meme enemies. Sigma Refrigerators, Ohio Beasts, and Skibidi Microwaves. Cooked." },
    ],
  }),
});

type Screen = "menu" | "playing" | "gameover";
type ModalTab = "shop" | "gold" | "powerups" | "settings" | "character" | "market" | "skins" | "lootbox" | "wheel" | "battlepass" | "daily" | "leaderboard" | "achievements" | null;

const RANDOM_NAMES = ["skibidi", "ohio", "rizzler", "sigma", "gyatt", "fanum", "mewing", "based", "npc", "goon", "chad", "alpha"];
const randomName = () => RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)] + Math.floor(Math.random() * 9999);


function Index() {
  const [save, setSave] = useState<SaveData>(defaultSave());
  const [screen, setScreen] = useState<Screen>("menu");
  const [modal, setModal] = useState<ModalTab>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [lastScore, setLastScore] = useState(0);
  const [lastRunCoins, setLastRunCoins] = useState(0);
  const [lastRunGems, setLastRunGems] = useState(0);
  const [lastRank, setLastRank] = useState<number | null>(null);
  const [clipFrames, setClipFrames] = useState<string[]>([]);
  const [showClip, setShowClip] = useState(false);
  const [clipFrame, setClipFrame] = useState(0);
  const [muted, setMuted] = useState(false);
  const [doubledRun, setDoubledRun] = useState(false);
  const [shared, setShared] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);
  const [newHigh, setNewHigh] = useState(false);
  const [runAchievements, setRunAchievements] = useState<Achievement[]>([]);
  const [runBoosts, setRunBoosts] = useState<string[]>([]);
  const [lastDrops, setLastDrops] = useState<OwnedItem[]>([]);

  const auth = useAuth();
  const [syncedUserId, setSyncedUserId] = useState<string | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    const loaded = loadSave();
    if (!loaded.playerName) loaded.playerName = randomName();
    setSave(loaded);
    setMuted(audioState.muted);
    try { if (!localStorage.getItem("brainrot-seen-howto")) setShowHowTo(true); } catch {}
  }, []);
  useEffect(() => { saveGame(save); }, [save]);

  // Background music plays only during an active run (stops on menu/gameover).
  useEffect(() => {
    if (screen === "playing") music.start();
    else music.stop();
    return () => music.stop();
  }, [screen]);

  // App-Lifecycle: Beim Wechsel in den Hintergrund (Home-Button, App-Switch, Tab-Wechsel)
  // Musik stoppen — sonst dudelt sie im Hintergrund weiter (Play-Store-Ablehnungsgrund).
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVis = () => {
      if (document.hidden) music.stop();
      else if (screen === "playing") music.start();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [screen]);

  // Android/TWA Back-Handling: Die Back-Taste schließt Overlays/Screens der Reihe nach,
  // statt sofort die App zu beenden. Erst im leeren Hauptmenü verlässt Back die App.
  // Sentinel-History-Eintrag nur EINMAL beim Start (sonst stapeln sich Einträge).
  useEffect(() => {
    if (typeof window !== "undefined") window.history.pushState({ brb: 1 }, "");
  }, []);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPop = () => {
      let handled = true;
      if (showClip) setShowClip(false);
      else if (showHowTo) { setShowHowTo(false); try { localStorage.setItem("brainrot-seen-howto", "1"); } catch { /* noop */ } }
      else if (showAuth) setShowAuth(false);
      else if (modal) setModal(null);
      else if (screen === "gameover") setScreen("menu");
      else if (screen === "playing") { /* Lauf nicht durch versehentliches Back beenden — Pause-Button nutzen */ }
      else handled = false;
      if (handled) window.history.pushState({ brb: 1 }, "");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal, showAuth, showClip, showHowTo, screen]);

  // Beim Login: Cloud-Spielstand laden (überschreibt lokal) oder — bei frischem
  // Account — den lokalen Gast-Spielstand hochladen (Migration). Läuft 1× pro User.
  useEffect(() => {
    const uid = auth.userId;
    if (!uid) { setSyncedUserId(null); return; }
    if (uid === syncedUserId) return;
    let cancelled = false;
    (async () => {
      const username = (auth.user?.user_metadata as { username?: string } | undefined)?.username;
      const cloud = await loadCloudSave(uid);
      if (cancelled) return;
      if (cloud) {
        setSave(username ? { ...cloud, playerName: username } : cloud);
      } else {
        const migrated = { ...saveRef.current, ...(username ? { playerName: username } : {}) };
        setSave(migrated);
        await pushCloudSave(uid, migrated);
      }
      if (!cancelled) setSyncedUserId(uid);
    })();
    return () => { cancelled = true; };
  }, [auth.userId, auth.user, syncedUserId]);

  // Debounced Cloud-Sync bei jeder Spielstand-Änderung (nur eingeloggt & nach Initial-Sync).
  useEffect(() => {
    const uid = auth.userId;
    if (!uid || uid !== syncedUserId) return;
    const t = setTimeout(() => { void pushCloudSave(uid, save); }, 1500);
    return () => clearTimeout(t);
  }, [save, auth.userId, syncedUserId]);

  // clip playback
  useEffect(() => {
    if (!showClip || !clipFrames.length) return;
    const i = setInterval(() => setClipFrame(f => (f + 1) % clipFrames.length), 100);
    return () => clearInterval(i);
  }, [showClip, clipFrames]);

  const startGame = () => {
    sfx.chaos();
    setDoubledRun(false);
    setShared(false);
    setRunAchievements([]);
    // Scharf gestellte Booster für diese Runde übernehmen und verbrauchen.
    setRunBoosts(save.armedBoosts ?? []);
    if ((save.armedBoosts ?? []).length) setSave(s => ({ ...s, armedBoosts: [] }));
    setScreen("playing");
  };

  // Gem sink #1: revive mid-run. Returns true if the player could afford it.
  const spendGems = (n: number): boolean => {
    if (save.gems < n) return false;
    setSave(s => ({ ...s, gems: Math.max(0, s.gems - n) }));
    return true;
  };

  // Gem sink #2: double the coins earned this run (once per game-over).
  const doubleCoins = () => {
    if (doubledRun || lastRunCoins <= 0 || save.gems < 10) return;
    sfx.reward();
    setSave(s => ({ ...s, gems: s.gems - 10, coins: s.coins + lastRunCoins }));
    setDoubledRun(true);
  };

  // Free alternative: watch a rewarded ad to double coins (only when an ad SDK is live).
  const doubleCoinsViaAd = async () => {
    if (doubledRun || lastRunCoins <= 0) return;
    const earned = await showRewarded();
    if (!earned) return;
    sfx.reward();
    setSave(s => ({ ...s, coins: s.coins + lastRunCoins }));
    setDoubledRun(true);
  };

  // Virality: share the score (+ replay frame as image when supported) to drive installs.
  const shareScore = async () => {
    const text = newHigh
      ? `Neuer Highscore: ${lastScore} in Brainrot Bossfight 💀🏆 — schaffst du mehr? 🔥`
      : `Ich hab ${lastScore} Punkte in Brainrot Bossfight 💀 — schaffst du mehr? 🔥`;
    const url = typeof window !== "undefined" ? window.location.origin : "";
    try {
      const frame = clipFrames[clipFrames.length - 1];
      const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
      if (frame && nav.canShare) {
        const blob = await (await fetch(frame)).blob();
        const file = new File([blob], "brainrot-score.jpg", { type: blob.type || "image/jpeg" });
        if (nav.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: "Brainrot Bossfight", text, url });
          setShared(true);
          return;
        }
      }
      if (navigator.share) {
        await navigator.share({ title: "Brainrot Bossfight", text, url });
        setShared(true);
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setShared(true);
    } catch { /* user cancelled the share sheet */ }
  };

  // Virality: vom Menü aus den eigenen Highscore + Link teilen (Freunde herausfordern).
  const shareGame = async () => {
    const url = typeof window !== "undefined" ? window.location.origin : "";
    const text = save.highScore > 0
      ? `Ich hab ${save.highScore.toLocaleString()} Punkte in Brainrot Bossfight 💀🔥 — schaffst du mehr?`
      : `Zock Brainrot Bossfight 💀🔥 — wie weit kommst du?`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) await navigator.share({ title: "Brainrot Bossfight", text, url });
      else if (typeof navigator !== "undefined") { await navigator.clipboard.writeText(`${text} ${url}`); setShared(true); }
    } catch { /* user cancelled */ }
  };

  const dismissHowTo = () => {
    setShowHowTo(false);
    try { localStorage.setItem("brainrot-seen-howto", "1"); } catch {}
  };

  const onGameEnd = (score: number, coins: number, time: number, kills: number, gemsEarned: number, bossesKilled: number, drops: OwnedItem[] = []) => {
    setLastScore(score);
    setLastRunCoins(coins);
    setLastRunGems(gemsEarned);
    setLastDrops(drops);
    setSave(s => {
      const entry: LeaderboardEntry = {
        name: s.playerName || randomName(),
        score, time, kills,
        date: Date.now(),
        skin: equippedSkin,
      };
      const leaderboard = [...s.leaderboard, entry]
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
      const rank = leaderboard.indexOf(entry);
      setLastRank(rank >= 0 ? rank + 1 : null);
      setNewHigh(score > s.highScore && score > 0);

      // Daily quest progress: reset if expired, then take max per stat
      const DAY_MS = 24 * 60 * 60 * 1000;
      const now = Date.now();
      const questsExpired = now - (s.questsLastReset ?? 0) >= DAY_MS;
      const prevProgress = questsExpired ? {} : (s.dailyQuestProgress ?? {});
      const newProgress: Record<string, number> = {
        ...prevProgress,
        q_kills:  Math.max(prevProgress.q_kills  ?? 0, kills),
        q_time:   Math.max(prevProgress.q_time   ?? 0, time),
        q_score:  Math.max(prevProgress.q_score  ?? 0, score),
        q_bosses: Math.max(prevProgress.q_bosses ?? 0, bossesKilled),
      };

      const next: SaveData = {
        ...s,
        highScore: Math.max(s.highScore, score),
        totalRuns: s.totalRuns + 1,
        totalKills: s.totalKills + kills,
        totalBossesKilled: s.totalBossesKilled + bossesKilled,
        coins: s.coins + coins,
        gems: s.gems + gemsEarned,
        battlePassXp: s.battlePassXp + Math.floor(score / 10),
        leaderboard,
        dailyQuestProgress: newProgress,
        dailyQuestsClaimed: questsExpired ? [] : s.dailyQuestsClaimed,
        questsLastReset: questsExpired ? now : s.questsLastReset,
        inventory: drops.length ? [...s.inventory, ...drops] : s.inventory,
      };
      // Achievements: check against the post-run save + this run's stats, grant rewards.
      const unlocked = newlyUnlocked(next, { score, kills, time, bossesKilled });
      if (unlocked.length) {
        next.unlockedAchievements = [...next.unlockedAchievements, ...unlocked.map(a => a.id)];
        for (const a of unlocked) { next.coins += a.coins ?? 0; next.gems += a.gems ?? 0; }
        setRunAchievements(unlocked);
      } else {
        setRunAchievements([]);
      }
      return next;
    });
    setScreen("gameover");
    // Interstitial (frequency-capped; No-Op bis Ad-SDK eingehängt ist).
    void showInterstitial();
  };


  // Aktive Sprache aus dem Spielstand (oder Geräte-Erkennung) — vor jedem Render
  // gesetzt, damit t() in diesem Baum (Menü, Modal, Game) die richtige Sprache nutzt.
  setLang(save.language || detectLang());

  const equippedSkin = SKINS.find(s => s.id === save.equippedSkin)?.emoji ?? "🤡";
  const equippedWeaponEmoji = (() => {
    const uid = save.equipped?.weapon;
    const it = uid ? save.inventory?.find(i => i.uid === uid) : undefined;
    return it ? itemDef(it.defId)?.emoji : undefined;
  })();
  const canDaily = Date.now() - save.lastDailyClaim >= 24 * 60 * 60 * 1000;
  const canWheel = Date.now() - (save.lastWheelSpin || 0) >= 6 * 60 * 60 * 1000;

  if (screen === "playing") {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center">
        <div className="relative h-full w-full" style={{ maxWidth: "calc(100vh * 2 / 3)" }}>
          <Game save={save} onEnd={onGameEnd} onClip={setClipFrames} skin={equippedSkin}
            gems={save.gems} onSpendGems={spendGems} boosts={runBoosts}
            map={getMap(save.selectedMap)} mode={getMode(save.selectedMode)} />
        </div>
      </div>
    );
  }

  if (screen === "gameover") {
    return (
      <div className="fixed inset-0 flex items-center justify-center p-3 bg-gradient-to-b from-[oklch(0.2_0.15_320)] to-black overflow-hidden">
        <div className="pointer-events-none absolute left-1/2 top-1/3 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
          style={{ background: newHigh ? "var(--legendary)" : "var(--neon-pink)", opacity: 0.18 }} />
        {newHigh && <RewardBurst emojis={["🏆", "🪙", "✨", "🔥", "👑"]} count={40} />}

        <div className="relative z-10 w-full max-w-md max-h-[95vh] overflow-y-auto text-center animate-pop px-1">
          <div className={`text-7xl mb-2 ${newHigh ? "animate-bounce-hard" : "animate-wiggle"}`}>{newHigh ? "🏆" : "💀"}</div>
          <h1 className={`text-4xl font-black mb-1 ${newHigh ? "animate-rainbow-text animate-title-glow" : "animate-rainbow-text"}`}>{newHigh ? t("go.newBest") : t("go.cooked")}</h1>
          <div className="text-sm text-white/70 mb-4">{newHigh ? t("go.newBestSub") : t("go.cookedSub")}</div>

          <div className="bg-card border-4 border-[var(--neon-pink)] rounded-2xl p-4 mb-3 shadow-[0_0_40px_-4px_var(--neon-pink)]">
            <div className="grid grid-cols-2 gap-3">
              <div><div className="text-xs text-white/60">{t("go.score")}</div><div className="text-3xl font-black neon-text-yellow tabular-nums">{lastScore.toLocaleString()}</div></div>
              <div><div className="text-xs text-white/60">{t("go.high")}</div><div className="text-3xl font-black neon-text-pink tabular-nums">{save.highScore.toLocaleString()}</div></div>
              <div><div className="text-xs text-white/60">{t("go.earned")}</div><div className="text-2xl font-black neon-text-yellow tabular-nums">+{lastRunCoins.toLocaleString()}</div></div>
              <div><div className="text-xs text-white/60">{t("go.passXp")}</div><div className="text-2xl font-black neon-text-lime tabular-nums">+{Math.floor(lastScore / 10)}</div></div>
            </div>
            {lastRunGems > 0 && (
              <div className="mt-3 pt-3 border-t border-white/10 text-sm font-black neon-text-cyan">{t("go.gemsBosses", { n: lastRunGems })}</div>
            )}
          </div>

          {runAchievements.length > 0 && (
            <div className="mb-3 rounded-xl bg-[var(--neon-cyan)]/10 border-2 border-[var(--neon-cyan)] p-3 animate-pop">
              <div className="text-xs font-black neon-text-cyan mb-2">{t("go.achUnlocked", { s: runAchievements.length > 1 ? "S" : "" })}</div>
              <div className="flex flex-col gap-1.5">
                {runAchievements.map(a => (
                  <div key={a.id} className="flex items-center gap-2 text-left">
                    <span className="text-2xl">{a.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-black text-white truncate">{a.name}</div>
                      <div className="text-[10px] text-white/60 truncate">{a.desc}</div>
                    </div>
                    <div className="text-xs font-black neon-text-yellow whitespace-nowrap">
                      {a.gems ? `💎 ${a.gems}` : ""}{a.gems && a.coins ? " · " : ""}{a.coins ? `🪙 ${a.coins}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {lastDrops.length > 0 && (
            <div className="mb-3 rounded-xl bg-[var(--neon-purple)]/10 border-2 border-[var(--neon-purple)] p-3 animate-pop">
              <div className="text-xs font-black mb-2" style={{ color: "var(--neon-purple)" }}>{t("go.drops")}</div>
              <div className="flex flex-wrap justify-center gap-2">
                {lastDrops.map((it) => {
                  const d = itemDef(it.defId);
                  return d ? (
                    <span key={it.uid} className="inline-flex items-center gap-1 rounded-lg border-2 px-2 py-1 text-sm font-black bg-black/40"
                      style={{ borderColor: RARITY_COLOR[d.rarity], color: RARITY_COLOR[d.rarity] }}>
                      <span className="text-lg">{d.emoji}</span>{d.name}
                    </span>
                  ) : null;
                })}
              </div>
            </div>
          )}

          {lastRank !== null && (
            <div className="mb-3 px-4 py-2 rounded-xl bg-[var(--neon-lime)]/15 border-2 border-[var(--neon-lime)] animate-pop">
              <div className="text-xs text-white/70">{t("go.leaderboard")}</div>
              <div className="text-xl font-black neon-text-lime">
                {lastRank === 1 ? t("go.rank1") : t("go.rankN", { n: lastRank })}
              </div>
            </div>
          )}

          {/* Double-coins offer — free via rewarded ad (when SDK live) or via gems */}
          {lastRunCoins > 0 && adsEnabled() && !doubledRun && (
            <button onClick={doubleCoinsViaAd}
              className="w-full mb-2 py-3 rounded-2xl bg-gradient-to-r from-[var(--neon-lime)]/25 to-[var(--neon-cyan)]/25 border-2 border-[var(--neon-lime)] font-black neon-text-lime shadow-[0_0_20px_-4px_var(--neon-lime)] active:scale-95 transition-transform">
              {t("go.doubleAd", { n: lastRunCoins })}
            </button>
          )}
          {lastRunCoins > 0 && (
            <button onClick={doubleCoins} disabled={doubledRun || save.gems < 10}
              className="w-full mb-3 py-3 rounded-2xl bg-gradient-to-r from-[var(--neon-yellow)]/25 to-[var(--legendary)]/25 border-2 border-[var(--neon-yellow)] font-black neon-text-yellow shadow-[0_0_20px_-4px_var(--legendary)] active:scale-95 transition-transform disabled:opacity-40">
              {doubledRun ? t("go.doubled") : t("go.double", { n: lastRunCoins })}
            </button>
          )}

          {/* REMATCH hero — the "one more run" hook */}
          <button onClick={startGame} className="chaos-btn relative overflow-hidden w-full py-5 text-2xl mb-2 animate-pulse-glow active:[&]:chaos-btn-active">
            <span className="relative z-10">{t("go.rematch")}</span>
            <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/40 blur-md animate-sheen" />
          </button>
          <div className="flex gap-2 mb-3">
            <button onClick={shareScore}
              className="flex-1 py-3 rounded-full bg-black border-2 border-[var(--neon-lime)] neon-text-lime font-black text-sm active:scale-95 transition-transform">
              {shared ? t("go.shared") : t("go.share")}
            </button>
            <button onClick={() => setShowClip(true)} disabled={!clipFrames.length}
              className="flex-1 py-3 rounded-full bg-black border-2 border-[var(--neon-cyan)] neon-text-cyan font-black text-sm disabled:opacity-50 active:scale-95 transition-transform">
              {t("go.clip")}
            </button>
          </div>
          <div className="flex gap-2 justify-center text-xs pb-1">
            <button onClick={() => setModal("leaderboard")} className="text-[var(--neon-lime)] underline">{t("go.toLeaderboard")}</button>
            <span className="text-white/30">·</span>
            <button onClick={() => setScreen("menu")} className="text-white/60 underline">{t("go.backMenu")}</button>
          </div>

        </div>

        {showClip && (
          <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setShowClip(false)}>
            <div className="w-full max-w-sm">
              <div className="text-center mb-2 text-2xl font-black animate-rainbow-text">{t("go.replay")}</div>
              {clipFrames[clipFrame] && <img src={clipFrames[clipFrame]} className="w-full rounded-xl border-4 border-[var(--neon-pink)]" alt="clip" />}
              <div className="text-center mt-3 text-xs text-white/60">{t("go.replayHint")}</div>
            </div>
          </div>
        )}

        {modal && <Modal save={save} onChange={setSave} onClose={() => setModal(null)} tab={modal} isLoggedIn={auth.isLoggedIn} />}
      </div>
    );
  }

  return (
    <div className="h-[100dvh] flex flex-col items-center gap-1.5 px-3 pt-1.5 pb-2 overflow-hidden relative">
      {/* corner controls */}
      <button onClick={() => setMuted(audioState.toggle())}
        aria-label={muted ? "Unmute" : "Mute"}
        className="absolute top-3 left-3 z-20 w-9 h-9 rounded-full bg-black/60 border border-[var(--neon-purple)] text-base active:scale-95 transition-transform">
        {muted ? "🔇" : "🔊"}
      </button>
      <div className="absolute top-3 right-3 z-20 flex gap-2">
        <button onClick={shareGame} aria-label="Share"
          className="w-9 h-9 rounded-full bg-black/60 border border-[var(--neon-lime)] text-base active:scale-95 transition-transform">📲</button>
        <button onClick={() => setModal("settings")} aria-label="Settings"
          className="w-9 h-9 rounded-full bg-black/60 border border-[var(--neon-cyan)] text-base active:scale-95 transition-transform">⚙️</button>
      </div>


      {/* animated background: pulsing glow + drifting brainrot emojis */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute left-1/2 top-[38%] h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--neon-purple)]/20 blur-3xl animate-pulse-glow" />
        {["🚽", "💀", "🗿", "👹", "🥐", "📺", "👽", "🧠", "😈", "🤡", "👾", "🦷"].map((e, i) => (
          <div key={i} className="absolute select-none will-change-transform"
            style={{
              left: `${(i * 17 + 5) % 95}%`,
              top: `${(i * 29 + 4) % 90}%`,
              fontSize: `${1.5 + (i % 4) * 0.9}rem`,
              opacity: 0.1 + (i % 3) * 0.045,
              animation: `drift ${5 + (i % 5)}s ease-in-out infinite`,
              animationDelay: `${i * 0.35}s`,
            }}>{e}</div>
        ))}
      </div>

      {/* title */}
      <div className="relative z-10 w-full max-w-sm text-center pt-0.5 animate-rise">
        <h1 className="text-3xl md:text-5xl font-black leading-[0.85] animate-rainbow-text animate-title-glow">BRAINROT BOSSFIGHT</h1>
      </div>

      {/* login — slim bar */}
      {auth.ready && !auth.isLoggedIn && (
        <button onClick={() => setShowAuth(true)}
          className="relative z-10 w-full max-w-sm flex items-center gap-2 rounded-full border border-[var(--neon-cyan)]/40 bg-[var(--neon-cyan)]/5 px-3 py-1.5 text-left active:scale-[0.98] transition-transform animate-rise" style={{ animationDelay: "60ms" }}>
          <span className="text-base">🔓</span>
          <span className="flex-1 truncate text-[10px] font-black neon-text-cyan">{t("menu.loginTitle")}</span>
          <span className="text-[10px] font-black neon-text-cyan">→</span>
        </button>
      )}
      {auth.ready && auth.isLoggedIn && (
        <div className="relative z-10 w-full max-w-sm flex items-center gap-2 px-1 animate-rise" style={{ animationDelay: "60ms" }}>
          <span className="flex-1 text-[10px] font-black neon-text-lime">{t("menu.cloudActive")}</span>
          <button onClick={() => auth.signOut()}
            className="px-2.5 py-1 rounded-full bg-black/60 border border-[var(--neon-pink)] text-[10px] font-black neon-text-pink active:scale-95 transition-transform">
            {t("menu.logout")}
          </button>
        </div>
      )}

      {/* ── CHARACTER STAGE — centerpiece (flexible Mitte: absorbiert Platz, klippt nie die Nav) ── */}
      <div className="relative z-10 flex-1 min-h-0 w-full max-w-sm flex items-center justify-center overflow-hidden">
      <div className="w-full overflow-hidden rounded-3xl border-2 border-[var(--neon-purple)]/70 bg-gradient-to-b from-[var(--neon-purple)]/15 via-card/80 to-black/70 px-4 pt-2.5 pb-2.5 shadow-[0_0_36px_-8px_var(--neon-purple)] animate-rise" style={{ animationDelay: "120ms" }}>
        <div className="pointer-events-none absolute left-1/2 top-[38%] -z-0 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-30 blur-md animate-ring-spin"
          style={{ background: "conic-gradient(from 0deg, var(--neon-pink), var(--neon-cyan), var(--neon-lime), var(--neon-purple), var(--neon-pink))" }} />

        <button onClick={() => setModal("character")} className="relative mx-auto flex flex-col items-center active:scale-95 transition-transform">
          <div className="relative animate-float-y">
            <div className="absolute inset-0 rounded-full bg-[var(--neon-cyan)]/25 blur-2xl" />
            <div className="relative text-6xl">{equippedSkin}</div>
            {equippedWeaponEmoji && <span className="absolute bottom-0 -right-2 text-2xl drop-shadow-[0_1px_2px_#000]" style={{ transform: "rotate(-30deg)" }}>{equippedWeaponEmoji}</span>}
          </div>
        </button>

        <div className="relative mt-1 flex items-center justify-center gap-2">
          <span className="text-sm font-black neon-text-cyan truncate max-w-[40%]">{save.playerName}</span>
          {save.dailyStreak > 0 && <span className="text-[9px] font-black neon-text-yellow">{t("menu.streak", { n: save.dailyStreak })}</span>}
          {isPremiumActive(save) && <span className="text-[9px] font-black neon-text-yellow">👑 {premiumDaysLeft(save)}d</span>}
        </div>

        <button onClick={() => setModal("leaderboard")}
          className="relative mt-1.5 mx-auto flex items-center justify-center gap-2 rounded-full bg-black/50 border border-[var(--neon-yellow)]/40 px-4 py-1 active:scale-95 transition-transform">
          <span className="text-[9px] font-black tracking-widest text-white/50">{t("menu.bestRun")}</span>
          <span className="text-lg font-black neon-text-yellow tabular-nums leading-none">{save.highScore.toLocaleString()}</span>
          <span className="text-sm">🏆</span>
        </button>
      </div>
      </div>

      {/* controls */}
      <div className="relative z-10 w-full max-w-sm flex flex-col gap-2 animate-rise" style={{ animationDelay: "180ms" }}>
        {/* wallet — große, tappbare Chips mit ＋ (öffnen den Shop) */}
        <div className="flex gap-2">
          <button onClick={() => setModal("gold")}
            className="flex-1 flex items-center justify-between gap-1 rounded-2xl bg-black/60 border-2 border-[var(--neon-yellow)]/60 px-3 py-2.5 active:scale-95 transition-transform shadow-[0_0_16px_-6px_var(--neon-yellow)]">
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="text-xl leading-none">🪙</span>
              <span className="text-lg font-black neon-text-yellow tabular-nums truncate">{save.coins.toLocaleString()}</span>
            </span>
            <span className="shrink-0 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--neon-yellow)] text-black text-base font-black leading-none animate-pulse">＋</span>
          </button>
          <button onClick={() => setModal("shop")}
            className="flex-1 flex items-center justify-between gap-1 rounded-2xl bg-black/60 border-2 border-[var(--neon-cyan)]/60 px-3 py-2.5 active:scale-95 transition-transform shadow-[0_0_16px_-6px_var(--neon-cyan)]">
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="text-xl leading-none">💎</span>
              <span className="text-lg font-black neon-text-cyan tabular-nums truncate">{save.gems.toLocaleString()}</span>
            </span>
            <span className="shrink-0 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--neon-cyan)] text-black text-base font-black leading-none animate-pulse">＋</span>
          </button>
        </div>

        {/* map + mode select */}
        <div className="flex flex-col gap-1.5">
          <div className="flex gap-1.5">
            {MAPS.map(m => (
              <button key={m.id} onClick={() => setSave(s => ({ ...s, selectedMap: m.id }))}
                className={`flex-1 rounded-lg border-2 px-1 py-1 transition-all ${save.selectedMap === m.id ? "border-[var(--neon-cyan)] bg-[var(--neon-cyan)]/10 scale-[1.03]" : "border-white/10 bg-black/40 opacity-70"}`}>
                <div className="text-lg leading-none">{m.emoji}</div>
                <div className="truncate text-[8px] font-black uppercase">{m.name}</div>
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            {MODES.map(m => (
              <button key={m.id} onClick={() => setSave(s => ({ ...s, selectedMode: m.id }))}
                className={`flex-1 rounded-lg border-2 px-1 py-1 transition-all ${save.selectedMode === m.id ? "border-[var(--neon-pink)] bg-[var(--neon-pink)]/10 scale-[1.03]" : "border-white/10 bg-black/40 opacity-70"}`}>
                <div className="text-lg leading-none">{m.emoji}</div>
                <div className="truncate text-[8px] font-black uppercase">{m.name}</div>
              </button>
            ))}
          </div>
          <div className="text-center text-[9px] font-black text-white/55">{getMap(save.selectedMap).desc} · {getMode(save.selectedMode).desc}</div>
        </div>

        {(save.armedBoosts?.length ?? 0) > 0 && (
          <div className="flex items-center justify-center gap-1.5 -mb-1 text-[10px] font-black neon-text-yellow">
            <span className="text-white/50">⏱️</span>
            {save.armedBoosts.map((id) => {
              const b = BOOSTERS.find((x) => x.id === id);
              return b ? <span key={id} className="rounded-full bg-[var(--neon-yellow)]/15 border border-[var(--neon-yellow)]/40 px-2 py-0.5">{b.emoji} {boosterName(b)}</span> : null;
            })}
          </div>
        )}
        <button onClick={startGame} className="chaos-btn relative overflow-hidden py-3.5 text-xl animate-pulse-glow active:[&]:chaos-btn-active">
          <span className="relative z-10">{t("menu.play")}</span>
          <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/40 blur-md animate-sheen" />
        </button>

        {/* Time-gated urgency duo */}
        <div className="flex gap-2">
          <button onClick={() => setModal("wheel")}
            className="relative flex-1 flex items-center gap-2.5 rounded-2xl border-2 px-3 py-3 transition-all active:scale-95"
            style={{
              borderColor: canWheel ? "var(--legendary)" : "rgba(255,255,255,0.12)",
              background: canWheel ? "color-mix(in srgb, #f5a623 10%, black)" : "rgba(0,0,0,0.4)",
              boxShadow: canWheel ? "0 0 20px -6px var(--legendary)" : "none",
            }}>
            <span className="text-2xl leading-none">🎡</span>
            <div className="text-left min-w-0 flex-1">
              <div className="text-[11px] font-black uppercase" style={{ color: canWheel ? "var(--legendary)" : "rgba(255,255,255,0.45)" }}>{t("menu.wheel")}</div>
              <div className="text-[9px] text-white/50">{canWheel ? t("menu.wheelReady") : t("menu.wheelCd")}</div>
            </div>
            {canWheel && <span className="shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--neon-pink)] text-[9px] font-black animate-pulse shadow-[0_0_8px_var(--neon-pink)]">!</span>}
          </button>
          <button onClick={() => setModal("daily")}
            className="relative flex-1 flex items-center gap-2.5 rounded-2xl border-2 px-3 py-3 transition-all active:scale-95"
            style={{
              borderColor: canDaily ? "var(--neon-lime)" : "rgba(255,255,255,0.12)",
              background: canDaily ? "color-mix(in srgb, #b8ff5f 8%, black)" : "rgba(0,0,0,0.4)",
              boxShadow: canDaily ? "0 0 20px -6px var(--neon-lime)" : "none",
            }}>
            <span className="text-2xl leading-none">🎁</span>
            <div className="text-left min-w-0 flex-1">
              <div className="text-[11px] font-black uppercase" style={{ color: canDaily ? "var(--neon-lime)" : "rgba(255,255,255,0.45)" }}>{t("menu.daily")}</div>
              <div className="text-[9px] text-white/50">{canDaily ? t("menu.dailyReady") : t("menu.dailyCd")}</div>
            </div>
            {canDaily && <span className="shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--neon-pink)] text-[9px] font-black animate-pulse shadow-[0_0_8px_var(--neon-pink)]">!</span>}
          </button>
        </div>

        {/* Bottom nav bar — eine Reihe, app-typisch (alles erreichbar, kein Scrollen) */}
        <div className="grid grid-cols-7 gap-0.5">
          {[
            { tab: "shop", emoji: "💎", label: t("nav.shop"), color: "var(--neon-pink)" },
            { tab: "character", emoji: "⚔️", label: t("nav.hero"), color: "var(--neon-purple)" },
            { tab: "lootbox", emoji: "📦", label: t("nav.case"), color: "var(--neon-cyan)" },
            { tab: "powerups", emoji: "⚡", label: t("nav.lab"), color: "var(--neon-cyan)" },
            { tab: "market", emoji: "📈", label: t("nav.market"), color: "var(--neon-lime)" },
            { tab: "battlepass", emoji: "🏅", label: t("nav.pass"), color: "var(--neon-yellow)" },
            { tab: "achievements", emoji: "🎯", label: t("nav.goals"), color: "var(--neon-pink)", badge: `${save.unlockedAchievements?.length ?? 0}/${ACHIEVEMENTS.length}` },
          ].map((b) => (
            <button key={b.tab} onClick={() => setModal(b.tab as ModalTab)}
              className="relative flex flex-col items-center gap-0.5 py-1.5 rounded-xl bg-card/90 border active:scale-95 transition-transform"
              style={{ borderColor: b.color, boxShadow: `0 0 10px -6px ${b.color}` }}>
              <div className="text-lg leading-none">{b.emoji}</div>
              <div className="text-[6px] font-black uppercase leading-none truncate w-full text-center" style={{ color: b.color }}>{b.label}</div>
              {"badge" in b && b.badge && (
                <span className="absolute -top-1 -right-1 flex h-[12px] min-w-[12px] items-center justify-center rounded-full px-0.5 text-[6px] font-black bg-black/85 text-white/80 border border-white/20">
                  {b.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-center gap-2 text-[8px] text-muted-foreground">
          <Link to="/impressum" className="underline hover:text-white/80">Impressum</Link>
          <Link to="/datenschutz" className="underline hover:text-white/80">Datenschutz</Link>
          <Link to="/privacy" className="underline hover:text-white/80">{t("menu.privacy")}</Link>
          <span>· v1.5</span>
        </div>
      </div>

      {modal && <Modal save={save} onChange={setSave} onClose={() => setModal(null)} tab={modal} isLoggedIn={auth.isLoggedIn} userId={auth.userId} onLoginRequest={() => { setModal(null); setShowAuth(true); }} onSwitchTab={(tb) => setModal(tb)} />}
      {showAuth && <AuthModal auth={auth} onClose={() => setShowAuth(false)} />}

      {/* First-run onboarding — quick, dismissible, shown once */}
      {showHowTo && (
        <div className="absolute inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-pop">
          <div className="w-full max-w-sm rounded-2xl border-4 border-[var(--neon-cyan)] bg-card p-5 text-center shadow-[0_0_50px_var(--neon-cyan)]">
            <div className="text-6xl mb-2 animate-bounce-hard">💀</div>
            <h2 className="text-2xl font-black animate-rainbow-text mb-1">{t("ht.title")}</h2>
            <div className="text-xs text-white/60 mb-4">{t("ht.sub")}</div>
            <div className="flex flex-col gap-2 text-left text-sm mb-5">
              <div className="flex items-center gap-3 rounded-xl bg-black/50 border border-white/10 p-2.5">
                <span className="text-2xl">🕹️</span><span className="font-black text-white">{t("ht.move")}</span>
                <span className="ml-auto text-white/60 text-xs">{t("ht.moveH")}</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-black/50 border border-white/10 p-2.5">
                <span className="text-2xl">🔫</span><span className="font-black text-white">{t("ht.fire")}</span>
                <span className="ml-auto text-white/60 text-xs">{t("ht.fireH")}</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-black/50 border border-white/10 p-2.5">
                <span className="text-2xl">🧠</span><span className="font-black text-white">{t("ht.xp")}</span>
                <span className="ml-auto text-white/60 text-xs">{t("ht.xpH")}</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-black/50 border border-white/10 p-2.5">
                <span className="text-2xl">👑</span><span className="font-black text-white">{t("ht.boss")}</span>
                <span className="ml-auto text-white/60 text-xs">{t("ht.bossH")}</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-black/50 border border-white/10 p-2.5">
                <span className="text-2xl">🧙</span><span className="font-black text-white">{t("ht.gear")}</span>
                <span className="ml-auto text-white/60 text-xs">{t("ht.gearH")}</span>
              </div>
            </div>
            <button onClick={dismissHowTo} className="chaos-btn w-full py-4 text-lg active:[&]:chaos-btn-active">
              {t("ht.cta")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
