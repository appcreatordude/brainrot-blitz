# Brainrot Bossfight — Google Play (TWA) Anleitung

Die App ist eine **PWA** (Manifest + Icons + Service Worker) und wird per **TWA**
(Trusted Web Activity) als `.aab` für die Play Console verpackt. Die Web-App läuft
auf Cloudflare Workers; die TWA lädt diese URL im Vollbild ohne Browser-UI.

## 1. Web-App deployen (öffentliche HTTPS-URL)

```bash
npm run deploy        # vite build && wrangler deploy  → https://brainrot-blitz.<account>.workers.dev
```

Voraussetzung Cloudflare-Secret (einmalig, im Dashboard → Workers → brainrot-blitz →
Settings → Variables and Secrets, Typ **Secret**):

> Für die aktuelle, rein client-seitige Auth ist **kein** Secret nötig — `SUPABASE_URL`
> und `SUPABASE_PUBLISHABLE_KEY` stehen bereits öffentlich in `wrangler.jsonc`.

## 2. Supabase: E-Mail-Bestätigung deaktivieren (einmalig)

Damit sich Tester direkt nach der Registrierung einloggen können (kein SMTP):

> Supabase Dashboard → Projekt **brainrot-blitz** → Authentication → Sign In / Providers →
> **Email** → „Confirm email" **AUS**.

## 3. TWA bauen — Variante A: PWABuilder (am einfachsten)

1. Auf https://www.pwabuilder.com die deployte URL eingeben → „Package for stores" → Android.
2. Package-ID auf `com.brainrot.blitz` setzen (muss zu `public/.well-known/assetlinks.json` passen).
3. `.aab` + den **Signing-Key** (SHA256-Fingerprint) herunterladen.

## 3. TWA bauen — Variante B: Bubblewrap (CLI)

```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest https://<deine-url>/manifest.json
bubblewrap build         # erzeugt app-release-bundle.aab + Keystore
```

## 4. Asset Links verknüpfen (Pflicht für Vollbild ohne Adressleiste)

1. SHA256-Fingerprint des Signing-Keys holen:
   ```bash
   keytool -list -v -keystore <dein.keystore> -alias <alias>
   ```
2. Fingerprint in `public/.well-known/assetlinks.json` eintragen (Platzhalter ersetzen).
3. Erneut deployen (`npm run deploy`) → prüfen: `https://<url>/.well-known/assetlinks.json`.

## 5. Play Console

1. Entwicklerkonto (einmalig 25 USD).
2. Neue App anlegen → `.aab` in **Internen Test** hochladen.
3. Tester-E-Mails eintragen → Test-Link teilen.

## Offene manuelle Schritte
- [ ] Echtes App-Icon-Artwork (ersetzt `public/icons/*` — Generator: `node scripts/gen-icons.mjs`)
- [ ] Keystore erstellen + SHA256 in `assetlinks.json`
- [ ] Supabase „Confirm email" auf AUS (siehe Schritt 2)
- [ ] Play-Store-Grafiken (Feature-Graphic, Screenshots)
