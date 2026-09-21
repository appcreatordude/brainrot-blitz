import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, LegalSection } from "@/components/legal/LegalLayout";

export const Route = createFileRoute("/datenschutz")({
  head: () => ({
    meta: [
      { title: "Datenschutz — Brainrot Bossfight" },
      { name: "description", content: "Datenschutzerklärung für Brainrot Bossfight (DSGVO)." },
    ],
  }),
  component: Datenschutz,
});

function Datenschutz() {
  return (
    <LegalLayout title="Datenschutzerklärung">
      <LegalSection title="Kurzfassung">
        <p>
          Du kannst das komplette Spiel <strong className="text-foreground">als Gast ohne Konto</strong> spielen.
          Dein Fortschritt liegt dann nur lokal auf deinem Gerät. Ein Konto (E-Mail + Passwort) ist
          optional und nur nötig, um in der Online-Bestenliste zu erscheinen, geräteübergreifend zu
          speichern und Items zu handeln.
        </p>
      </LegalSection>

      <LegalSection title="Gastmodus — keine Datenübertragung">
        <p>
          Im Gastmodus werden Coins, Diamanten, Waffen/Items, Skins, Highscores und Einstellungen
          ausschließlich im <strong className="text-foreground">lokalen Speicher (localStorage)</strong> deines
          Browsers/Geräts gespeichert. Es werden dabei keine personenbezogenen Daten an uns übermittelt.
        </p>
      </LegalSection>

      <LegalSection title="Konto (optional) — verarbeitete Daten">
        <p>Wenn du dich registrierst, verarbeiten wir über unseren Dienstleister Supabase:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>E-Mail-Adresse (Login/Authentifizierung)</li>
          <li>Selbst gewählter Spielername (für die Bestenliste sichtbar)</li>
          <li>Spielstand (save_data), Coins, Diamanten und Highscore</li>
          <li>Markt-Angebote &amp; -Käufe (für das Item-Trading)</li>
        </ul>
        <p>
          Rechtsgrundlage: Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO). Hosting/Datenbank:
          Supabase (EU-Region, Frankfurt). Daten werden gespeichert, bis du dein Konto löschst.
        </p>
      </LegalSection>

      <LegalSection title="Online-Bestenliste & Markt">
        <p>
          Dein Spielername und Highscore sind für andere Spieler in der globalen Bestenliste sichtbar.
          Beim Item-Markt ist dein Spielername als Verkäufer eines Angebots sichtbar. E-Mail-Adressen
          werden niemals öffentlich angezeigt.
        </p>
      </LegalSection>

      <LegalSection title="In-App-Käufe & Werbung">
        <p>
          Optionale In-App-Käufe (Diamanten/Gold/Premium) werden — sofern als App im Store
          veröffentlicht — über die Abrechnung des jeweiligen Stores (z. B. Google Play Billing)
          abgewickelt; deren Datenschutzbestimmungen gelten zusätzlich. Werbung ist in der aktuellen
          Version nicht aktiv; falls künftig Werbung integriert wird, aktualisieren wir diese Erklärung.
        </p>
      </LegalSection>

      <LegalSection title="Deine Rechte (DSGVO)">
        <p>
          Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung und Datenübertragbarkeit
          (Art. 15–20 DSGVO). Zum Abmelden kannst du dich jederzeit im Spiel ausloggen. Für Lösch- oder
          Auskunftsanfragen schreibe an{" "}
          <a href="mailto:mrzockbox@gmail.com" className="neon-text-cyan underline">mrzockbox@gmail.com</a>{" "}
          — wir löschen dein Konto und alle zugehörigen Daten dauerhaft.
        </p>
      </LegalSection>

      <LegalSection title="Verantwortlicher">
        <p>
          Leon Beck, c/o COCENTER, Koppoldstraße 1, 86551 Aichach, Deutschland.
          Kontakt: <a href="mailto:mrzockbox@gmail.com" className="neon-text-cyan underline">mrzockbox@gmail.com</a>.
          Vollständige Angaben im <a href="/impressum" className="neon-text-cyan underline">Impressum</a>.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
