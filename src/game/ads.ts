/**
 * Werbe-Abstraktion (Rewarded + Interstitial).
 *
 * Aktuell: No-Op-/Simulations-Layer, damit der Spielfluss & die Belohnungen schon
 * vollständig verdrahtet sind. Für den Launch muss NUR ein Ad-SDK eingehängt werden
 * (z.B. AdMob via TWA-Bridge oder ein Web-Ad-Netzwerk) — die Aufrufstellen im Spiel
 * (Revive, Coins verdoppeln, optionale Interstitials) bleiben unverändert.
 *
 * Integration (Produktiv):
 *   - `showRewarded()` → AdMob Rewarded Ad; resolve(true) NUR bei vollständig gesehener Ad.
 *   - `showInterstitial()` → AdMob Interstitial; frequency-capping via `interstitialGate`.
 */

let interstitialCounter = 0;
const INTERSTITIAL_EVERY = 3; // höchstens jede 3. Runde ein Interstitial (UX-schonend)

export interface AdNetwork {
  showRewarded(): Promise<boolean>;
  showInterstitial(): Promise<void>;
}

// Wird beim Launch durch das echte SDK ersetzt: `setAdNetwork(adMobBridge)`.
let network: AdNetwork | null = null;

export function setAdNetwork(net: AdNetwork) {
  network = net;
}

export function adsEnabled(): boolean {
  return network !== null;
}

/**
 * Zeigt eine Rewarded Ad. Gibt true zurück, wenn die Belohnung verdient wurde.
 * Ohne eingehängtes Netzwerk: false (KEINE Gratis-Belohnung im Live-Build) — die
 * Aufrufstellen blenden ad-gebundene Buttons via `adsEnabled()` ohnehin aus, bis
 * beim Launch `setAdNetwork(...)` aufgerufen wird.
 */
export async function showRewarded(): Promise<boolean> {
  if (network) {
    try { return await network.showRewarded(); }
    catch { return false; }
  }
  return false;
}

/** Zeigt ein Interstitial mit Frequency-Capping. Ohne Netzwerk: No-Op. */
export async function showInterstitial(): Promise<void> {
  interstitialCounter++;
  if (interstitialCounter % INTERSTITIAL_EVERY !== 0) return;
  if (network) {
    try { await network.showInterstitial(); } catch { /* ignore */ }
  }
}
