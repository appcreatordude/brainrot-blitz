import { supabase } from "./client";
import type { Json } from "./types";
import type { SaveData } from "@/game/types";
import { defaultSave } from "@/game/types";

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
  const { data, error } = await supabase
    .from("profiles")
    .select("save_data, username")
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
  // Spielername aus dem Profil hat Vorrang (eindeutig, gewählt bei Registrierung).
  if (data.username) merged.playerName = data.username;
  return merged;
}

/** Schreibt den kompletten Spielstand + abgeleiteten high_score in das eigene Profil (RLS). */
export async function pushCloudSave(userId: string, save: SaveData): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({
      save_data: save as unknown as Json,
      high_score: Math.max(0, Math.floor(save.highScore || 0)),
    })
    .eq("id", userId);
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
