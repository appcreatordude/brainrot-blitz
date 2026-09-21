import { createFileRoute } from "@tanstack/react-router";
import { LegalLayout, LegalSection } from "@/components/legal/LegalLayout";

export const Route = createFileRoute("/impressum")({
  head: () => ({
    meta: [
      { title: "Impressum — Brainrot Bossfight" },
      { name: "description", content: "Impressum / Anbieterkennzeichnung für Brainrot Bossfight gemäß § 5 DDG." },
    ],
  }),
  component: Impressum,
});

function Impressum() {
  return (
    <LegalLayout title="Impressum">
      <LegalSection title="Angaben gemäß § 5 DDG (Digitale-Dienste-Gesetz)">
        <p>Verantwortlicher für das Angebot „Brainrot Bossfight":</p>
        <div className="mt-2 space-y-0.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Inhaber</p>
          <p className="font-bold text-foreground">Leon Beck</p>
          <p>
            c/o COCENTER<br />
            Koppoldstraße 1<br />
            86551 Aichach<br />
            Deutschland
          </p>
        </div>
      </LegalSection>

      <LegalSection title="Kontakt">
        <p>
          E-Mail:{" "}
          <a href="mailto:mrzockbox@gmail.com" className="neon-text-cyan underline">mrzockbox@gmail.com</a>
        </p>
      </LegalSection>

      <LegalSection title="Inhaltlich verantwortlich gemäß § 18 Abs. 2 MStV">
        <p>Leon Beck, Anschrift wie oben.</p>
      </LegalSection>

      <LegalSection title="EU-Streitschlichtung / § 36 VSBG">
        <p>
          Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit:{" "}
          <a href="https://ec.europa.eu/consumers/odr" target="_blank" rel="noreferrer" className="neon-text-cyan underline">
            ec.europa.eu/consumers/odr
          </a>
          . Wir sind weder verpflichtet noch bereit, an einem Streitbeilegungsverfahren vor einer
          Verbraucherschlichtungsstelle teilzunehmen.
        </p>
      </LegalSection>

      <LegalSection title="Haftung für Inhalte & In-App-Käufe">
        <p>
          „Brainrot Bossfight" ist ein humoristisches Arcade-/Survivor-Spiel. Optionale In-App-Käufe
          (Diamanten, Gold, Premium) sind rein virtuelle Güter ohne Geldwert; sie können weder
          ausgezahlt noch zurückgetauscht werden. Alle Angaben ohne Gewähr.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
