import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Game } from "@/game/Game";
import { Modal } from "@/game/Modal";
import { AuthModal } from "@/game/AuthModal";
import { SKINS } from "@/game/data";
import { defaultSave, type SaveData, type LeaderboardEntry } from "@/game/types";
import { loadSave, saveGame } from "@/game/storage";
import { sfx, audioState } from "@/game/audio";
import { music } from "@/game/music";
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
type ModalTab = "shop" | "skins" | "lootbox" | "wheel" | "battlepass" | "daily" | "leaderboard" | "achievements" | null;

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

  const dismissHowTo = () => {
    setShowHowTo(false);
    try { localStorage.setItem("brainrot-seen-howto", "1"); } catch {}
  };

  const onGameEnd = (score: number, coins: number, time: number, kills: number, gemsEarned: number) => {
    setLastScore(score);
    setLastRunCoins(coins);
    setLastRunGems(gemsEarned);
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
      const next: SaveData = {
        ...s,
        highScore: Math.max(s.highScore, score),
        totalRuns: s.totalRuns + 1,
        totalKills: s.totalKills + kills,
        coins: s.coins + coins,
        gems: s.gems + gemsEarned,
        battlePassXp: s.battlePassXp + Math.floor(score / 10),
        leaderboard,
      };
      // Achievements: check against the post-run save + this run's stats, grant rewards.
      const unlocked = newlyUnlocked(next, { score, kills, time });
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
  };


  const equippedSkin = SKINS.find(s => s.id === save.equippedSkin)?.emoji ?? "🤡";
  const canDaily = Date.now() - save.lastDailyClaim >= 24 * 60 * 60 * 1000;
  const canWheel = Date.now() - (save.lastWheelSpin || 0) >= 6 * 60 * 60 * 1000;

  if (screen === "playing") {
    return (
      <div className="fixed inset-0 bg-black flex items-center justify-center">
        <div className="relative h-full w-full" style={{ maxWidth: "calc(100vh * 2 / 3)" }}>
          <Game save={save} onEnd={onGameEnd} onClip={setClipFrames} skin={equippedSkin}
            gems={save.gems} onSpendGems={spendGems}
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
          <h1 className={`text-4xl font-black mb-1 ${newHigh ? "animate-rainbow-text animate-title-glow" : "animate-rainbow-text"}`}>{newHigh ? "NEW BEST!" : "YOU GOT COOKED"}</h1>
          <div className="text-sm text-white/70 mb-4">{newHigh ? "you cooked everyone. flex it. 🔥" : "L + ratio + skibidi + you fell off"}</div>

          <div className="bg-card border-4 border-[var(--neon-pink)] rounded-2xl p-4 mb-3 shadow-[0_0_40px_-4px_var(--neon-pink)]">
            <div className="grid grid-cols-2 gap-3">
              <div><div className="text-xs text-white/60">SCORE</div><div className="text-3xl font-black neon-text-yellow tabular-nums">{lastScore}</div></div>
              <div><div className="text-xs text-white/60">HIGH</div><div className="text-3xl font-black neon-text-pink tabular-nums">{save.highScore}</div></div>
              <div><div className="text-xs text-white/60">🪙 EARNED</div><div className="text-2xl font-black neon-text-yellow tabular-nums">+{lastRunCoins}</div></div>
              <div><div className="text-xs text-white/60">PASS XP</div><div className="text-2xl font-black neon-text-lime tabular-nums">+{Math.floor(lastScore / 10)}</div></div>
            </div>
            {lastRunGems > 0 && (
              <div className="mt-3 pt-3 border-t border-white/10 text-sm font-black neon-text-cyan">💎 +{lastRunGems} gems from bosses</div>
            )}
          </div>

          {runAchievements.length > 0 && (
            <div className="mb-3 rounded-xl bg-[var(--neon-cyan)]/10 border-2 border-[var(--neon-cyan)] p-3 animate-pop">
              <div className="text-xs font-black neon-text-cyan mb-2">🏅 ACHIEVEMENT{runAchievements.length > 1 ? "S" : ""} UNLOCKED</div>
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

          {lastRank !== null && (
            <div className="mb-3 px-4 py-2 rounded-xl bg-[var(--neon-lime)]/15 border-2 border-[var(--neon-lime)] animate-pop">
              <div className="text-xs text-white/70">LEADERBOARD</div>
              <div className="text-xl font-black neon-text-lime">
                {lastRank === 1 ? "🥇 #1 GOAT OF OHIO" : `#${lastRank} on the board 🔥`}
              </div>
            </div>
          )}

          {/* Double-coins offer (gem sink) — only when there's something to double */}
          {lastRunCoins > 0 && (
            <button onClick={doubleCoins} disabled={doubledRun || save.gems < 10}
              className="w-full mb-3 py-3 rounded-2xl bg-gradient-to-r from-[var(--neon-yellow)]/25 to-[var(--legendary)]/25 border-2 border-[var(--neon-yellow)] font-black neon-text-yellow shadow-[0_0_20px_-4px_var(--legendary)] active:scale-95 transition-transform disabled:opacity-40">
              {doubledRun ? "✓ COINS DOUBLED" : `💎 DOUBLE COINS (+${lastRunCoins}) · 10`}
            </button>
          )}

          {/* REMATCH hero — the "one more run" hook */}
          <button onClick={startGame} className="chaos-btn relative overflow-hidden w-full py-5 text-2xl mb-2 animate-pulse-glow active:[&]:chaos-btn-active">
            <span className="relative z-10">REMATCH 🔥</span>
            <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-white/40 blur-md animate-sheen" />
          </button>
          <div className="flex gap-2 mb-3">
            <button onClick={shareScore}
              className="flex-1 py-3 rounded-full bg-black border-2 border-[var(--neon-lime)] neon-text-lime font-black text-sm active:scale-95 transition-transform">
              {shared ? "✓ SHARED" : "📲 SHARE"}
            </button>
            <button onClick={() => setShowClip(true)} disabled={!clipFrames.length}
              className="flex-1 py-3 rounded-full bg-black border-2 border-[var(--neon-cyan)] neon-text-cyan font-black text-sm disabled:opacity-50 active:scale-95 transition-transform">
              📹 CLIP
            </button>
          </div>
          <div className="flex gap-2 justify-center text-xs pb-1">
            <button onClick={() => setModal("leaderboard")} className="text-[var(--neon-lime)] underline">🏆 leaderboard</button>
            <span className="text-white/30">·</span>
            <button onClick={() => setScreen("menu")} className="text-white/60 underline">back to menu</button>
          </div>

        </div>

        {showClip && (
          <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setShowClip(false)}>
            <div className="w-full max-w-sm">
              <div className="text-center mb-2 text-2xl font-black animate-rainbow-text">📹 INSTANT REPLAY</div>
              {clipFrames[clipFrame] && <img src={clipFrames[clipFrame]} className="w-full rounded-xl border-4 border-[var(--neon-pink)]" alt="clip" />}
              <div className="text-center mt-3 text-xs text-white/60">tap to close · post this to tiktok 💀</div>
            </div>
          </div>
        )}

        {modal && <Modal save={save} onChange={setSave} onClose={() => setModal(null)} tab={modal} />}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-between p-4 py-4 overflow-hidden relative">
      {/* mute toggle (persisted) */}
      <button onClick={() => setMuted(audioState.toggle())}
        aria-label={muted ? "Unmute" : "Mute"}
        className="absolute top-3 left-3 z-20 px-2 py-1 rounded-full bg-black/60 border border-[var(--neon-purple)] text-sm active:scale-95 transition-transform">
        {muted ? "🔇" : "🔊"}
      </button>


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
      <div className="relative z-10 w-full max-w-sm text-center pt-2">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3 py-1 text-[9px] font-black tracking-[0.3em] text-white/70">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--neon-lime)] animate-pulse" />
          SKIBIDI SURVIVOR
        </div>
        <h1 className="text-5xl md:text-7xl font-black leading-[0.82] animate-rainbow-text animate-title-glow">BRAINROT</h1>
        <div className="text-5xl md:text-7xl font-black leading-[0.85] neon-text-cyan animate-title-glow">BOSSFIGHT</div>
        <div className="mt-2 text-[11px] font-black uppercase tracking-[0.2em] text-white/45">endless chaos · get cooked</div>
      </div>

      {/* login nudge — only when not logged in */}
      {auth.ready && !auth.isLoggedIn && (
        <button onClick={() => setShowAuth(true)}
          className="relative z-10 w-full max-w-sm flex items-center gap-2.5 rounded-xl border border-[var(--neon-cyan)]/40 bg-[var(--neon-cyan)]/5 px-3 py-2 text-left active:scale-[0.98] transition-transform">
          <span className="text-lg">🔓</span>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-black neon-text-cyan">LOGIN &amp; SAVE YOUR PROGRESS</div>
            <div className="text-[9px] text-white/45">appear on the global leaderboard · sync across devices</div>
          </div>
          <span className="shrink-0 text-[10px] font-black neon-text-cyan">→</span>
        </button>
      )}
      {auth.ready && auth.isLoggedIn && (
        <div className="relative z-10 w-full max-w-sm flex items-center gap-2 px-1">
          <span className="text-[10px] font-black neon-text-lime flex-1">☁️ Cloud Sync aktiv</span>
          <button onClick={() => auth.signOut()}
            className="px-2.5 py-1 rounded-full bg-black/60 border border-[var(--neon-pink)] text-[10px] font-black neon-text-pink active:scale-95 transition-transform">
            LOGOUT
          </button>
        </div>
      )}

      {/* profile card — tap to change skin */}
      <button onClick={() => setModal("skins")}
        className="group relative z-10 flex w-full max-w-sm items-center justify-between gap-3 overflow-hidden rounded-2xl border-2 border-[var(--neon-purple)] bg-gradient-to-br from-card/90 to-black/70 px-4 py-3 shadow-[0_0_30px_-4px_var(--neon-purple)] active:scale-[0.98] transition-transform">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/5" />
        <div className="min-w-0 text-left">
          <div className="text-[9px] font-black tracking-widest text-white/50">CURRENT GOON</div>
          <div className="max-w-28 truncate text-sm font-black neon-text-cyan">{save.playerName}</div>
          {save.dailyStreak > 0 && <div className="mt-0.5 text-[9px] font-black neon-text-yellow">🔥 {save.dailyStreak}d streak</div>}
          {save.premiumPass && <div className="mt-0.5 text-[9px] font-black neon-text-yellow">👑 PREMIUM</div>}
        </div>
        <div className="relative shrink-0">
          <div className="absolute inset-0 rounded-full bg-[var(--neon-cyan)]/20 blur-xl" />
          <div className="relative text-6xl md:text-7xl animate-bounce-hard">{equippedSkin}</div>
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-black/70 px-1.5 py-0.5 text-[8px] font-black text-white/70 opacity-0 transition-opacity group-hover:opacity-100">TAP = SKIN</div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-[9px] font-black tracking-widest text-white/50">BEST RUN</div>
          <div className="text-2xl font-black neon-text-yellow tabular-nums">{save.highScore}</div>
        </div>
      </button>

      {/* controls */}
      <div className="relative z-10 w-full max-w-sm flex flex-col gap-3">
        <div className="flex justify-center gap-2 text-xs font-black">
          <div className="px-3 py-1.5 rounded-full bg-black/60 border border-[var(--neon-yellow)]/70 neon-text-yellow tabular-nums shadow-[0_0_12px_-4px_var(--neon-yellow)]">🪙 {save.coins}</div>
          <div className="px-3 py-1.5 rounded-full bg-black/60 border border-[var(--neon-cyan)]/70 neon-text-cyan tabular-nums shadow-[0_0_12px_-4px_var(--neon-cyan)]">💎 {save.gems}</div>
          <button onClick={() => setModal("shop")} className="px-3 py-1.5 rounded-full bg-[var(--neon-lime)] text-black border border-[var(--neon-lime)] font-black active:scale-95 transition-transform shadow-[0_0_14px_-2px_var(--neon-lime)]">＋ SHOP</button>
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

        <button onClick={startGame} className="chaos-btn relative overflow-hidden py-5 text-2xl animate-pulse-glow active:[&]:chaos-btn-active">
          <span className="relative z-10">PLAY NOW 🔥</span>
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
              <div className="text-[11px] font-black uppercase" style={{ color: canWheel ? "var(--legendary)" : "rgba(255,255,255,0.45)" }}>Lucky Wheel</div>
              <div className="text-[9px] text-white/50">{canWheel ? "Free spin ready! 🔥" : "on cooldown…"}</div>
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
              <div className="text-[11px] font-black uppercase" style={{ color: canDaily ? "var(--neon-lime)" : "rgba(255,255,255,0.45)" }}>Daily</div>
              <div className="text-[9px] text-white/50">{canDaily ? "Claim now! 💰" : "tomorrow…"}</div>
            </div>
            {canDaily && <span className="shrink-0 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--neon-pink)] text-[9px] font-black animate-pulse shadow-[0_0_8px_var(--neon-pink)]">!</span>}
          </button>
        </div>

        {/* Compact 5-icon secondary row */}
        <div className="grid grid-cols-5 gap-1.5">
          {[
            { tab: "lootbox", emoji: "📦", label: "Case", color: "var(--neon-cyan)" },
            { tab: "battlepass", emoji: "🏅", label: "Pass", color: "var(--neon-yellow)" },
            { tab: "skins", emoji: "🎭", label: "Skins", color: "var(--neon-pink)" },
            { tab: "leaderboard", emoji: "🏆", label: "Board", color: "var(--neon-lime)" },
            { tab: "achievements", emoji: "🎯", label: "Goals", color: "var(--neon-purple)", badge: `${save.unlockedAchievements?.length ?? 0}/${ACHIEVEMENTS.length}` },
          ].map((b) => (
            <button key={b.tab} onClick={() => setModal(b.tab as ModalTab)}
              className="relative flex flex-col items-center gap-0.5 py-2.5 px-1 rounded-xl bg-card/90 border active:scale-95 transition-transform"
              style={{ borderColor: b.color, boxShadow: `0 0 12px -6px ${b.color}` }}>
              <div className="text-xl leading-none">{b.emoji}</div>
              <div className="text-[8px] font-black uppercase mt-0.5" style={{ color: b.color }}>{b.label}</div>
              {"badge" in b && b.badge && (
                <span className="absolute -top-1 -right-1 flex h-[14px] min-w-[14px] items-center justify-center rounded-full px-0.5 text-[7px] font-black bg-black/85 text-white/80 border border-white/20">
                  {b.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-[9px] text-muted-foreground">
          <span>RUNS {save.totalRuns}</span>
          <Link to="/privacy" className="underline hover:text-white/80">Privacy</Link>
          <span>v1.0</span>
        </div>
      </div>

      {modal && <Modal save={save} onChange={setSave} onClose={() => setModal(null)} tab={modal} isLoggedIn={auth.isLoggedIn} onLoginRequest={() => { setModal(null); setShowAuth(true); }} />}
      {showAuth && <AuthModal auth={auth} onClose={() => setShowAuth(false)} />}

      {/* First-run onboarding — quick, dismissible, shown once */}
      {showHowTo && (
        <div className="absolute inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-pop">
          <div className="w-full max-w-sm rounded-2xl border-4 border-[var(--neon-cyan)] bg-card p-5 text-center shadow-[0_0_50px_var(--neon-cyan)]">
            <div className="text-6xl mb-2 animate-bounce-hard">💀</div>
            <h2 className="text-2xl font-black animate-rainbow-text mb-1">HOW TO COOK</h2>
            <div className="text-xs text-white/60 mb-4">survive the brainrot. it gets worse.</div>
            <div className="flex flex-col gap-2 text-left text-sm mb-5">
              <div className="flex items-center gap-3 rounded-xl bg-black/50 border border-white/10 p-2.5">
                <span className="text-2xl">🕹️</span><span className="font-black text-white">MOVE</span>
                <span className="ml-auto text-white/60 text-xs">joystick / WASD</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-black/50 border border-white/10 p-2.5">
                <span className="text-2xl">🔫</span><span className="font-black text-white">AUTO-FIRE</span>
                <span className="ml-auto text-white/60 text-xs">aims for you</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-black/50 border border-white/10 p-2.5">
                <span className="text-2xl">🧠</span><span className="font-black text-white">GRAB XP</span>
                <span className="ml-auto text-white/60 text-xs">level up · pick upgrades</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl bg-black/50 border border-white/10 p-2.5">
                <span className="text-2xl">👑</span><span className="font-black text-white">SURVIVE BOSSES</span>
                <span className="ml-auto text-white/60 text-xs">every 90s</span>
              </div>
            </div>
            <button onClick={dismissHowTo} className="chaos-btn w-full py-4 text-lg active:[&]:chaos-btn-active">
              LET'S COOK 🔥
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
