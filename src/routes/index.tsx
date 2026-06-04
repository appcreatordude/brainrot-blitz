import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Game } from "@/game/Game";
import { Modal } from "@/game/Modal";
import { SKINS } from "@/game/data";
import { defaultSave, type SaveData, type LeaderboardEntry } from "@/game/types";
import { loadSave, saveGame } from "@/game/storage";
import { sfx } from "@/game/audio";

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
type ModalTab = "shop" | "skins" | "lootbox" | "battlepass" | "daily" | "leaderboard" | null;

const RANDOM_NAMES = ["skibidi", "ohio", "rizzler", "sigma", "gyatt", "fanum", "mewing", "based", "npc", "goon", "chad", "alpha"];
const randomName = () => RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)] + Math.floor(Math.random() * 9999);


function Index() {
  const [save, setSave] = useState<SaveData>(defaultSave());
  const [screen, setScreen] = useState<Screen>("menu");
  const [modal, setModal] = useState<ModalTab>(null);
  const [lastScore, setLastScore] = useState(0);
  const [lastRunCoins, setLastRunCoins] = useState(0);
  const [lastRank, setLastRank] = useState<number | null>(null);
  const [clipFrames, setClipFrames] = useState<string[]>([]);
  const [showClip, setShowClip] = useState(false);
  const [clipFrame, setClipFrame] = useState(0);

  useEffect(() => {
    const loaded = loadSave();
    if (!loaded.playerName) loaded.playerName = randomName();
    setSave(loaded);
  }, []);
  useEffect(() => { saveGame(save); }, [save]);

  // clip playback
  useEffect(() => {
    if (!showClip || !clipFrames.length) return;
    const i = setInterval(() => setClipFrame(f => (f + 1) % clipFrames.length), 100);
    return () => clearInterval(i);
  }, [showClip, clipFrames]);

  const startGame = () => {
    sfx.chaos();
    setScreen("playing");
  };

  const onGameEnd = (score: number, coins: number, time: number, kills: number) => {
    setLastScore(score);
    setLastRunCoins(coins);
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
      return {
        ...s,
        highScore: Math.max(s.highScore, score),
        totalRuns: s.totalRuns + 1,
        coins: s.coins + coins,
        battlePassXp: s.battlePassXp + Math.floor(score / 10),
        leaderboard,
      };
    });
    setScreen("gameover");
  };


  const equippedSkin = SKINS.find(s => s.id === save.equippedSkin)?.emoji ?? "🤡";

  if (screen === "playing") {
    return (
      <div className="fixed inset-0 bg-black">
        <Game save={save} onEnd={onGameEnd} onClip={setClipFrames} skin={equippedSkin} />
      </div>
    );
  }

  if (screen === "gameover") {
    return (
      <div className="fixed inset-0 flex items-center justify-center p-4 bg-gradient-to-b from-[oklch(0.2_0.15_320)] to-black">
        <div className="w-full max-w-md text-center animate-pop">
          <div className="text-7xl mb-3 animate-wiggle">💀</div>
          <h1 className="text-4xl font-black animate-rainbow-text mb-2">YOU GOT COOKED</h1>
          <div className="text-sm text-white/70 mb-6">L + ratio + skibidi + you fell off</div>

          <div className="bg-card border-4 border-[var(--neon-pink)] rounded-2xl p-5 mb-4 shadow-[0_0_40px_var(--neon-pink)]">
            <div className="grid grid-cols-2 gap-3">
              <div><div className="text-xs text-white/60">SCORE</div><div className="text-3xl font-black neon-text-yellow">{lastScore}</div></div>
              <div><div className="text-xs text-white/60">HIGH</div><div className="text-3xl font-black neon-text-pink">{save.highScore}</div></div>
              <div><div className="text-xs text-white/60">🪙 EARNED</div><div className="text-2xl font-black neon-text-yellow">+{lastRunCoins}</div></div>
              <div><div className="text-xs text-white/60">PASS XP</div><div className="text-2xl font-black neon-text-lime">+{Math.floor(lastScore / 10)}</div></div>
            </div>
          </div>

          {lastRank !== null && (
            <div className="mb-3 px-4 py-2 rounded-xl bg-[var(--neon-lime)]/15 border-2 border-[var(--neon-lime)] animate-pop">
              <div className="text-xs text-white/70">LEADERBOARD</div>
              <div className="text-xl font-black neon-text-lime">
                {lastRank === 1 ? "🥇 #1 GOAT OF OHIO" : `#${lastRank} on the board 🔥`}
              </div>
            </div>
          )}

          <div className="flex gap-2 mb-3">
            <button onClick={startGame} className="chaos-btn flex-1 py-4 active:[&]:chaos-btn-active">REMATCH 🔥</button>
            <button onClick={() => setShowClip(true)} disabled={!clipFrames.length}
              className="px-4 py-4 rounded-full bg-black border-2 border-[var(--neon-cyan)] neon-text-cyan font-black text-xs disabled:opacity-50">
              📹 CLIP
            </button>
          </div>
          <div className="flex gap-2 justify-center text-xs">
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
    <div className="min-h-screen flex flex-col items-center justify-between p-4 py-6 overflow-hidden relative">
      {/* floating brainrot emojis bg */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {["🚽", "💀", "🗿", "👹", "🥐", "📺", "👽", "🧠"].map((e, i) => (
          <div key={i} className="absolute text-4xl opacity-20 animate-bounce-hard"
            style={{ left: `${(i * 13) % 100}%`, top: `${(i * 23) % 100}%`, animationDelay: `${i * 0.2}s` }}>{e}</div>
        ))}
      </div>

      <div className="relative z-10 text-center mt-4">
        <div className="text-xs text-white/60 mb-1">welcome back, gooner</div>
        <h1 className="text-5xl md:text-6xl font-black leading-none animate-rainbow-text">BRAINROT</h1>
        <h1 className="text-5xl md:text-6xl font-black leading-none neon-text-cyan -mt-1">BOSSFIGHT</h1>
        <div className="text-sm neon-text-pink mt-2 animate-wiggle inline-block">💀 survive the skibidi 💀</div>
      </div>

      <div className="relative z-10 text-7xl md:text-9xl animate-bounce-hard">{equippedSkin}</div>

      <div className="relative z-10 w-full max-w-sm flex flex-col gap-3">
        <div className="flex justify-center gap-2 text-xs font-black">
          <div className="px-3 py-1.5 rounded-full bg-black/60 border border-[var(--neon-yellow)] neon-text-yellow">🪙 {save.coins}</div>
          <div className="px-3 py-1.5 rounded-full bg-black/60 border border-[var(--neon-cyan)] neon-text-cyan">💎 {save.gems}</div>
          <div className="px-3 py-1.5 rounded-full bg-black/60 border border-[var(--neon-pink)] neon-text-pink">🏆 {save.highScore}</div>
        </div>

        <button onClick={startGame} className="chaos-btn py-5 text-2xl animate-pulse-glow active:[&]:chaos-btn-active">
          PLAY NOW 🔥
        </button>

        <div className="grid grid-cols-3 gap-2">
          {[
            { tab: "daily" as const, label: "Daily", emoji: "🎁" },
            { tab: "lootbox" as const, label: "Loot Box", emoji: "📦" },
            { tab: "battlepass" as const, label: "Pass", emoji: "🏅" },
            { tab: "skins" as const, label: "Skins", emoji: "🎭" },
            { tab: "shop" as const, label: "Shop", emoji: "💰" },
            { tab: "leaderboard" as const, label: "Leaders", emoji: "🏆" },
          ].map((b, i) => (
            <button key={i} onClick={() => b.tab && setModal(b.tab)}
              className="p-2 rounded-xl bg-card border-2 border-[var(--neon-purple)] hover:scale-105 active:scale-95 transition-transform">
              <div className="text-2xl">{b.emoji}</div>
              <div className="text-[10px] font-black uppercase">{b.label}</div>
            </button>
          ))}
        </div>

        <div className="text-center text-[10px] text-white/40">runs: {save.totalRuns} · WASD or joystick · auto-attacks · good luck 💀</div>
      </div>

      {modal && <Modal save={save} onChange={setSave} onClose={() => setModal(null)} tab={modal} />}
    </div>
  );
}
