import { supabase } from "./client";

// Die generierten Typen kennen nur `profiles` + bestehende RPCs. Markt-Tabelle/RPCs
// sind neu → hier bewusst lose typisiert (isoliert auf dieses Integrationsmodul).
const sb = supabase as unknown as {
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, params?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
};

/**
 * Item-Marktplatz (echtes Trading zwischen Spielern) über Supabase.
 *
 * Modell: Ein gelistetes Item lebt als Zeile in `market_listings` (verlässt das
 * lokale Inventar des Verkäufers). Käufe laufen atomar über die RPC `market_buy`
 * (verhindert Doppelkäufe/Dupes). Der Verkäufer-Erlös wird serverseitig als
 * `market_payouts` verbucht und beim nächsten Markt-Besuch abgeholt.
 *
 * Hinweis: Coins/Gems liegen (wie das ganze Spiel) clientseitig im Save —
 * die Käufer-Zahlung ist daher vertrauensbasiert (ok für Closed Test).
 * Server-autoritative Währung = spätere Härtung.
 */
export interface MarketListing {
  id: string;
  seller_name: string;
  def_id: string;
  level: number;
  price: number;
  created_at: string;
}

/** Item zum Verkauf einstellen. Gibt true bei Erfolg. */
export async function listItem(defId: string, level: number, price: number, sellerName: string): Promise<boolean> {
  const { error } = await sb.from("market_listings").insert({
    def_id: defId, level, price, seller_name: sellerName, status: "active",
  });
  if (error) { console.error("[market] list failed:", error.message); return false; }
  return true;
}

/** Aktive Listings anderer Spieler. */
export async function fetchMarket(): Promise<MarketListing[]> {
  const { data, error } = await sb.rpc("market_list", { p_limit: 60 });
  if (error) { console.error("[market] fetch failed:", error.message); return []; }
  return (data ?? []) as MarketListing[];
}

/** Eigene aktive Listings. */
export async function fetchMyListings(userId: string): Promise<(MarketListing & { id: string })[]> {
  const { data, error } = await sb
    .from("market_listings")
    .select("id, seller_name, def_id, level, price, created_at")
    .eq("seller_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (error) { console.error("[market] my-listings failed:", error.message); return []; }
  return (data ?? []) as MarketListing[];
}

export type BuyResult =
  | { ok: true; defId: string; level: number; price: number }
  | { ok: false; reason: string };

/** Item kaufen (atomar). */
export async function buyItem(listingId: string): Promise<BuyResult> {
  const { data, error } = await sb.rpc("market_buy", { p_listing: listingId });
  if (error) return { ok: false, reason: error.message };
  const row = (Array.isArray(data) ? data[0] : data) as { def_id: string; level: number; price: number } | undefined;
  if (!row) return { ok: false, reason: "unavailable" };
  return { ok: true, defId: row.def_id, level: row.level, price: row.price };
}

/** Eigenes Listing zurückziehen → Item zurück ins Inventar. */
export async function cancelListing(listingId: string): Promise<{ ok: boolean; defId?: string; level?: number }> {
  const { data, error } = await sb.rpc("market_cancel", { p_listing: listingId });
  if (error) { console.error("[market] cancel failed:", error.message); return { ok: false }; }
  const row = (Array.isArray(data) ? data[0] : data) as { def_id: string; level: number } | undefined;
  return { ok: true, defId: row?.def_id, level: row?.level };
}

/** Verkäufer-Erlöse abholen → gutgeschriebene Coin-Summe. */
export async function claimPayouts(): Promise<number> {
  const { data, error } = await sb.rpc("market_claim_payouts");
  if (error) { console.error("[market] claim failed:", error.message); return 0; }
  return Number(data ?? 0);
}
