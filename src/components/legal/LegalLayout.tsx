import { type ReactNode } from "react";
import { Link } from "@tanstack/react-router";

const NAV: { to: string; label: string }[] = [
  { to: "/impressum", label: "Impressum" },
  { to: "/datenschutz", label: "Datenschutz" },
  { to: "/privacy", label: "Privacy (EN)" },
];

export function LegalLayout({
  title,
  updated = "Juni 2026",
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen overflow-y-auto bg-background text-foreground">
      <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
        <div className="mb-6 flex items-center gap-3">
          <Link to="/" className="rounded-full bg-card border border-[var(--neon-cyan)]/40 p-2 text-sm font-black neon-text-cyan transition active:scale-95">←</Link>
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-[0.25em] text-muted-foreground">
              BRAINROT<span className="neon-text-pink"> BOSSFIGHT</span> · Rechtliches
            </div>
            <h1 className="truncate text-xl font-black sm:text-2xl neon-text-cyan">{title}</h1>
          </div>
        </div>

        <p className="mb-6 text-xs text-muted-foreground">Zuletzt aktualisiert: {updated}</p>

        <div className="space-y-6 text-sm leading-relaxed text-white/80">{children}</div>

        <nav className="mt-10 flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-5 text-xs font-bold">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="text-muted-foreground transition hover:text-[var(--neon-cyan)]">
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-base font-black neon-text-pink">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
