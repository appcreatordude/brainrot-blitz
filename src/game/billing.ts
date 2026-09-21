/**
 * In-App-Purchase Layer für Diamanten (Gems).
 *
 * Produktiv (Google Play, via TWA / Bubblewrap):
 *   Nutzt die Digital Goods API + PaymentRequest gegen "https://play.google.com/billing".
 *   Die hier definierten `productId`s müssen 1:1 als verwaltete Produkte (managed products)
 *   in der Google Play Console angelegt werden. Play liefert dann die echten, lokalisierten
 *   Preise (queryDetails) — der `priceEur`-Wert unten ist nur ein Fallback fürs Web/Preview.
 *
 * Web / Dev (kein Play-Billing verfügbar):
 *   Simuliert den Kauf (sofortiger Erfolg), damit der Store komplett testbar ist.
 *   → Für den echten Launch muss NUR die Play Console eingerichtet & die App als TWA gebaut werden.
 */

export interface GemPackage {
  id: string;
  productId: string;   // Google Play managed-product SKU
  gems: number;
  bonusGems: number;
  priceEur: number;    // Fallback-Anzeigepreis (Play überschreibt mit echtem Lokalpreis)
  emoji: string;
  badge?: string;
  popular?: boolean;
  best?: boolean;
}

// 6 Pakete — klassische F2P-Preisleiter mit steigendem Bonus-Anteil (mehr € = mehr Gratis-Gems).
export const GEM_PACKAGES: GemPackage[] = [
  { id: "handful", productId: "gems_handful_80",   gems: 80,   bonusGems: 0,    priceEur: 1.49,  emoji: "💎", badge: "STARTER" },
  { id: "stack",   productId: "gems_stack_270",    gems: 250,  bonusGems: 20,   priceEur: 3.99,  emoji: "💠", badge: "+8% GRATIS" },
  { id: "pouch",   productId: "gems_pouch_625",    gems: 550,  bonusGems: 75,   priceEur: 7.99,  emoji: "👛", badge: "BELIEBT", popular: true },
  { id: "chest",   productId: "gems_chest_1450",   gems: 1200, bonusGems: 250,  priceEur: 15.99, emoji: "🧰", badge: "+21% GRATIS" },
  { id: "vault",   productId: "gems_vault_3800",   gems: 3000, bonusGems: 800,  priceEur: 29.99, emoji: "🏦", badge: "BESTER WERT", best: true },
  { id: "galaxy",  productId: "gems_galaxy_10000", gems: 7500, bonusGems: 2500, priceEur: 59.99, emoji: "🌌", badge: "WHALE MODE" },
];

export const totalGems = (p: GemPackage) => p.gems + p.bonusGems;

// ── Gold-Pakete (Echtgeld) ──────────────────────────────────────────────────────
export interface GoldPackage {
  id: string;
  productId: string;
  coins: number;
  bonusCoins: number;
  priceEur: number;
  emoji: string;
  badge?: string;
  popular?: boolean;
  best?: boolean;
}

export const GOLD_PACKAGES: GoldPackage[] = [
  { id: "g_pile",  productId: "gold_pile_3000",    coins: 3000,  bonusCoins: 0,     priceEur: 0.99,  emoji: "🪙", badge: "STARTER" },
  { id: "g_sack",  productId: "gold_sack_10000",   coins: 9000,  bonusCoins: 1000,  priceEur: 2.99,  emoji: "💰", badge: "BELIEBT", popular: true },
  { id: "g_chest", productId: "gold_chest_25000",  coins: 21000, bonusCoins: 4000,  priceEur: 5.99,  emoji: "🧰", badge: "+19% GRATIS" },
  { id: "g_vault", productId: "gold_vault_60000",  coins: 48000, bonusCoins: 12000, priceEur: 11.99, emoji: "🏦", badge: "BESTER WERT", best: true },
];

export const totalGold = (p: GoldPackage) => p.coins + p.bonusCoins;

/** Wie viel % mehr Gems-pro-€ ggü. dem kleinsten Paket (= Spar-/Wert-Vorteil). */
export function bonusValuePct(p: GemPackage): number {
  const base = totalGems(GEM_PACKAGES[0]) / GEM_PACKAGES[0].priceEur;
  const rate = totalGems(p) / p.priceEur;
  return Math.round((rate / base - 1) * 100);
}

/** Bestes Wert-Paket (für Menü-Teaser). */
export const BEST_PACKAGE = GEM_PACKAGES.find((p) => p.best) ?? GEM_PACKAGES[GEM_PACKAGES.length - 1];

// ── Währung & Preisformatierung ────────────────────────────────────────────────
const EUR_REGIONS = new Set([
  "DE","AT","FR","ES","IT","NL","BE","IE","PT","FI","GR","LU","SK","SI","EE","LV","LT","CY","MT","HR",
]);

function detectRegion(): string | undefined {
  if (typeof navigator === "undefined") return undefined;
  try {
    const loc = new Intl.Locale(navigator.language);
    // maximize() leitet die Region aus der Sprache ab (z.B. "de" → "DE")
    const max = (loc as Intl.Locale & { maximize?: () => Intl.Locale }).maximize?.() ?? loc;
    return max.region ?? undefined;
  } catch { return undefined; }
}

/** Wählt die Anzeigewährung anhand der Geräte-Region (Play überschreibt das produktiv ohnehin). */
export function detectCurrency(): string {
  const region = detectRegion();
  if (!region) return "USD";
  if (EUR_REGIONS.has(region)) return "EUR";
  if (region === "GB") return "GBP";
  if (region === "CH") return "CHF";
  if (region === "US" || region === "CA" || region === "AU" || region === "NZ") return "USD";
  // Eurozone-nahe Fallbacks → EUR, sonst USD
  return "USD";
}

const CURRENCY = detectCurrency();
const LOCALE = typeof navigator !== "undefined" ? navigator.language : "en-US";

/**
 * Formatiert einen €-Tarifwert in der lokalen Währung. App-Stores nutzen Preis-Tiers,
 * d.h. €0,99 ≈ $0.99 ≈ £0.99 — derselbe Zahlenwert je Tier. Produktiv liefert Play den
 * exakten Lokalpreis; das hier ist die saubere Vorschau/Fallback-Darstellung.
 */
export function formatPrice(priceEur: number): string {
  try {
    return new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY }).format(priceEur);
  } catch {
    return `€${priceEur.toFixed(2)}`;
  }
}

// ── Kauf-Flow ──────────────────────────────────────────────────────────────────
export type PurchaseResult =
  | { ok: true; productId: string; simulated: boolean }
  | { ok: false; reason: string };

const PLAY_BILLING = "https://play.google.com/billing";

interface DigitalGoodsService {
  getDetails(ids: string[]): Promise<unknown[]>;
}
type DGWindow = Window & {
  getDigitalGoodsService?: (provider: string) => Promise<DigitalGoodsService>;
  PaymentRequest?: typeof PaymentRequest;
};

/** True, wenn die App in einer TWA mit Google-Play-Billing läuft. */
export function isPlayBillingAvailable(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as DGWindow;
  return typeof w.getDigitalGoodsService === "function" && typeof w.PaymentRequest === "function";
}

/**
 * Startet den Kauf eines beliebigen Produkts. Produktiv: echter Play-Billing-Flow.
 * Web/Dev: simulierter Erfolg. Der Aufrufer schreibt die Belohnung erst bei `ok: true` gut.
 */
export async function purchaseProduct(productId: string, priceEur: number): Promise<PurchaseResult> {
  if (typeof window === "undefined") return { ok: false, reason: "no-window" };
  const w = window as DGWindow;

  if (isPlayBillingAvailable()) {
    try {
      // 1) Produktdetails von Play holen (validiert die SKU)
      const service = await w.getDigitalGoodsService!(PLAY_BILLING);
      await service.getDetails([productId]);

      // 2) PaymentRequest gegen Play Billing
      const request = new w.PaymentRequest!(
        [{ supportedMethods: PLAY_BILLING, data: { sku: productId } }],
        { total: { label: productId, amount: { currency: CURRENCY, value: String(priceEur) } } },
      );
      const response = await request.show();
      // 3) Kauf-Token an Backend reichen & verifizieren (TODO: Play Developer API)
      //    Danach acknowledge + consume. Hier: clientseitig bestätigen.
      await response.complete("success");
      return { ok: true, productId, simulated: false };
    } catch (err) {
      const reason = err instanceof Error ? err.message : "purchase-failed";
      if (/cancel|abort/i.test(reason)) return { ok: false, reason: "cancelled" };
      return { ok: false, reason };
    }
  }

  // Web/Dev-Fallback: Kauf simulieren, damit der Store voll testbar ist.
  return { ok: true, productId, simulated: true };
}

export const purchaseGems = (pkg: GemPackage) => purchaseProduct(pkg.productId, pkg.priceEur);
export const purchaseGold = (pkg: GoldPackage) => purchaseProduct(pkg.productId, pkg.priceEur);
