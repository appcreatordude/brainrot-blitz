import { defaultSave, type SaveData } from "./types";
import { itemDef } from "./items";

const KEY = "brainrot-bossfight-save-v1";

// Economy caps — high enough that legit players never hit them,
// low enough to catch localStorage manipulation attempts.
const MAX_COINS = 99_999_999;
// Gems sind per Echtgeld-IAP kaufbar → Cap hoch genug, dass auch Whales (mehrere
// Galaxy-Pakete) nie legitime Gems verlieren, aber localStorage-Manipulation auffällt.
const MAX_GEMS  = 9_999_999;
const MAX_SCORE = 99_999_999;

export function loadSave(): SaveData {
  if (typeof window === "undefined") return defaultSave();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const merged = { ...defaultSave(), ...JSON.parse(raw) } as SaveData;

    // ── Array field sanity ──────────────────────────────────────────────────
    if (!Array.isArray(merged.leaderboard))          merged.leaderboard = [];
    if (!Array.isArray(merged.ownedSkins) || merged.ownedSkins.length === 0) merged.ownedSkins = ["default"];
    if (!Array.isArray(merged.unlockedItems))        merged.unlockedItems = [];
    if (!Array.isArray(merged.claimedPassTiers))     merged.claimedPassTiers = [];
    if (!Array.isArray(merged.unlockedAchievements)) merged.unlockedAchievements = [];
    if (!Array.isArray(merged.dailyQuestsClaimed))   merged.dailyQuestsClaimed = [];
    if (!Array.isArray(merged.armedBoosts))          merged.armedBoosts = [];

    // ── Numeric field sanity ────────────────────────────────────────────────
    const clampNum = (v: unknown, min: number, max: number, fallback: number): number => {
      const n = Number(v);
      if (!Number.isFinite(n)) return fallback;
      return Math.max(min, Math.min(max, Math.floor(n)));
    };
    merged.coins             = clampNum(merged.coins,             0, MAX_COINS, 0);
    merged.gems              = clampNum(merged.gems,              0, MAX_GEMS,  100);
    merged.highScore         = clampNum(merged.highScore,         0, MAX_SCORE, 0);
    merged.battlePassXp      = clampNum(merged.battlePassXp,      0, 9_999_999, 0);
    merged.totalRuns         = clampNum(merged.totalRuns,         0, 9_999_999, 0);
    merged.totalKills        = clampNum(merged.totalKills,        0, 9_999_999, 0);
    merged.totalBossesKilled = clampNum(merged.totalBossesKilled, 0, 9_999_999, 0);
    merged.dailyStreak       = clampNum(merged.dailyStreak,       0, 9999,      0);

    // ── String/object field sanity ──────────────────────────────────────────
    if (typeof merged.selectedMap  !== "string") merged.selectedMap  = "streets";
    if (typeof merged.selectedMode !== "string") merged.selectedMode = "endless";
    if (typeof merged.dailyQuestProgress !== "object" || Array.isArray(merged.dailyQuestProgress)) {
      merged.dailyQuestProgress = {};
    }
    if (typeof merged.questsLastReset !== "number") merged.questsLastReset = 0;
    if (typeof merged.metaUpgrades !== "object" || Array.isArray(merged.metaUpgrades)) {
      merged.metaUpgrades = {};
    } else {
      // jeden Level-Wert säubern (Anti-Manipulation)
      for (const k of Object.keys(merged.metaUpgrades)) {
        merged.metaUpgrades[k] = clampNum(merged.metaUpgrades[k], 0, 99, 0);
      }
    }
    if (merged.language !== "en" && merged.language !== "de") merged.language = "";
    merged.perfMode = merged.perfMode === true;

    // ── Inventar / Ausrüstung säubern ────────────────────────────────────────
    if (!Array.isArray(merged.inventory)) {
      merged.inventory = [];
    } else {
      merged.inventory = merged.inventory
        .filter(it => it && typeof it.uid === "string" && typeof it.defId === "string" && itemDef(it.defId))
        .map(it => ({ uid: it.uid, defId: it.defId, level: clampNum(it.level, 1, 10, 1) }));
    }
    if (typeof merged.equipped !== "object" || Array.isArray(merged.equipped)) merged.equipped = {};
    // Verwaiste Equip-Referenzen entfernen (Item nicht mehr im Inventar).
    const ownedUids = new Set(merged.inventory.map(i => i.uid));
    for (const slot of Object.keys(merged.equipped)) {
      if (!ownedUids.has(merged.equipped[slot])) delete merged.equipped[slot];
    }
    // Immer eine Start-Waffe garantieren (Waffensystem ist Kern des Spiels).
    if (merged.inventory.length === 0) {
      merged.inventory = [{ uid: "starter_knife", defId: "knife", level: 1 }];
    }
    if (!merged.equipped.weapon) {
      merged.equipped.weapon = merged.inventory[0].uid;
    }

    // ── Premium: Legacy-Migration (boolean premiumPass → premiumUntil) ────────
    // Alte Speicherstände hatten lebenslanges `premiumPass: true`. Diese Spieler
    // bekommen einmalig 30 Tage ab Laden gutgeschrieben, danach gilt das Abo-Modell.
    const legacy = merged as SaveData & { premiumPass?: boolean };
    if (typeof merged.premiumUntil !== "number" || !Number.isFinite(merged.premiumUntil)) {
      merged.premiumUntil = legacy.premiumPass ? Date.now() + 30 * 24 * 60 * 60 * 1000 : 0;
    }
    merged.premiumUntil = clampNum(merged.premiumUntil, 0, Date.now() + 3650 * 24 * 60 * 60 * 1000, 0);
    delete legacy.premiumPass;

    return merged;
  } catch { return defaultSave(); }
}

export function saveGame(s: SaveData) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}
