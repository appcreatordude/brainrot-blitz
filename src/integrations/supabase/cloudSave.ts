import { supabase } from "./client";
import type { Json } from "./types";
import type { SaveData } from "@/game/types";
import { defaultSave } from "@/game/types";
import { itemDef } from "@/game/items";

export interface LeaderboardRow {
  username: string;
  high_score: number;
}

/**
 * Lädt den Cloud-Spielstand des eingeloggten Users.
 * Gibt `null` zurück, wenn das Profil noch leer ist (frischer Account) — dann
 * sollte der lokale Gast-Spielstand hochgeladen werden (Migration).
 */
export async function loadCloudSave(userId: string): Promise<SaveData | null> {
  // coins/gems werden als dedizierte Spalten mitgelesen (autoritativ für Währung).
  // `as any`, da die generierten Typen die neuen Spalten noch nicht kennen.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.from("profiles") as any)
    .select("save_data, username, coins, gems")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.error("[cloudSave] load failed:", error.message);
    return null;
  }
  if (!data) return null;

  const raw = data.save_data as Partial<SaveData> | null;
  const hasProgress = raw && typeof raw === "object" && Object.keys(raw).length > 0;
  if (!hasProgress) {
    // Frisches Profil — Spielername aus Profil übernehmen, sonst Migration durch Aufrufer.
    return null;
  }

  const merged = { ...defaultSave(), ...raw } as SaveData;
  // Währung: die DB-Spalten sind die Quelle der Wahrheit (Admin-Edits wirken sofort).
  if (typeof data.coins === "number") merged.coins = Math.max(0, Math.floor(data.coins));
  if (typeof data.gems === "number") merged.gems = Math.max(0, Math.floor(data.gems));
  // Legacy-Migration: altes lebenslanges premiumPass → 30-Tage premiumUntil.
  const legacy = merged as SaveData & { premiumPass?: boolean };
  if (typeof merged.premiumUntil !== "number" || !Number.isFinite(merged.premiumUntil)) {
    merged.premiumUntil = legacy.premiumPass ? Date.now() + 30 * 24 * 60 * 60 * 1000 : 0;
  }
  delete legacy.premiumPass;

  // Inventar/Ausrüstung säubern — Cloud-Saves umgehen storage.ts, daher hier dieselben
  // Regeln: nur bekannte Waffen-defIds, Level 1–10, keine verwaisten Equip-Referenzen,
  // und IMMER eine Start-Waffe (alte Accounts haben sonst equipped:{} → Waffensystem unsichtbar).
  if (!Array.isArray(merged.inventory)) merged.inventory = [];
  merged.inventory = merged.inventory
    .filter(it => it && typeof it.uid === "string" && typeof it.defId === "string" && itemDef(it.defId))
    .map(it => ({ uid: it.uid, defId: it.defId, level: Math.max(1, Math.min(10, Math.floor(Number(it.level) || 1))) }));
  if (typeof merged.equipped !== "object" || merged.equipped === null || Array.isArray(merged.equipped)) merged.equipped = {};
  const ownedUids = new Set(merged.inventory.map(i => i.uid));
  for (const slot of Object.keys(merged.equipped)) {
    if (!ownedUids.has(merged.equipped[slot])) delete merged.equipped[slot];
  }
  if (merged.inventory.length === 0) merged.inventory = [{ uid: "starter_knife", defId: "knife", level: 1 }];
  if (!merged.equipped.weapon) merged.equipped.weapon = merged.inventory[0].uid;

  // Spielername aus dem Profil hat Vorrang (eindeutig, gewählt bei Registrierung).
  if (data.username) merged.playerName = data.username;
  return merged;
}

/** Schreibt den kompletten Spielstand + abgeleiteten high_score in das eigene Profil (RLS). */
export async function pushCloudSave(userId: string, save: SaveData): Promise<void> {
  // Voller Spielstand im JSON + dedizierte Spalten (coins/gems/high_score) als
  // abfragbarer Spiegel. `as any`, da die generierten Typen die neuen Spalten
  // noch nicht kennen.
  const payload = {
    save_data: save as unknown as Json,
    high_score: Math.max(0, Math.floor(save.highScore || 0)),
    coins: Math.max(0, Math.floor(save.coins || 0)),
    gems: Math.max(0, Math.floor(save.gems || 0)),
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase.from("profiles") as any).update(payload).eq("id", userId);
  if (error) console.error("[cloudSave] push failed:", error.message);
}

/** Globale Online-Bestenliste (Top 100), öffentlich via SECURITY DEFINER Funktion. */
export async function fetchLeaderboard(): Promise<LeaderboardRow[]> {
  const { data, error } = await supabase.rpc("get_leaderboard");
  if (error) {
    console.error("[cloudSave] leaderboard failed:", error.message);
    return [];
  }
  return (data ?? []) as LeaderboardRow[];
}
