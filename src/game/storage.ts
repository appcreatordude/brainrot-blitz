import { defaultSave, type SaveData } from "./types";

const KEY = "brainrot-bossfight-save-v1";

export function loadSave(): SaveData {
  if (typeof window === "undefined") return defaultSave();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const merged = { ...defaultSave(), ...JSON.parse(raw) } as SaveData;
    // Defensiv gegen korrupte/alte Saves: Array-Felder erzwingen, sonst crashen .sort/.map.
    if (!Array.isArray(merged.leaderboard)) merged.leaderboard = [];
    if (!Array.isArray(merged.ownedSkins) || merged.ownedSkins.length === 0) merged.ownedSkins = ["default"];
    if (!Array.isArray(merged.unlockedItems)) merged.unlockedItems = [];
    if (!Array.isArray(merged.claimedPassTiers)) merged.claimedPassTiers = [];
    if (!Array.isArray(merged.unlockedAchievements)) merged.unlockedAchievements = [];
    if (typeof merged.totalKills !== "number" || !Number.isFinite(merged.totalKills)) merged.totalKills = 0;
    if (typeof merged.selectedMap !== "string") merged.selectedMap = "streets";
    if (typeof merged.selectedMode !== "string") merged.selectedMode = "endless";
    return merged;
  } catch { return defaultSave(); }
}

export function saveGame(s: SaveData) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}
