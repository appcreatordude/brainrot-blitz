import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({
  component: Privacy,
  head: () => ({
    meta: [
      { title: "Privacy Policy — Brainrot Bossfight" },
      { name: "description", content: "Privacy policy for the Brainrot Bossfight game." },
    ],
  }),
});

function Privacy() {
  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <Link to="/" className="text-sm font-black neon-text-cyan underline">← back to game</Link>
        <h1 className="mt-4 text-3xl font-black neon-text-pink">Privacy Policy</h1>
        <p className="text-xs text-muted-foreground mb-6">Brainrot Bossfight · last updated 2026-06-16</p>

        <div className="space-y-5 text-sm leading-relaxed text-white/85">
          <section>
            <h2 className="text-lg font-black neon-text-cyan mb-1">Play as guest — no data required</h2>
            <p>
              You can play the entire game without an account. In guest mode your progress
              (coins, gems, skins, high scores) is stored <strong>only on your device</strong>
              {" "}(local storage). Nothing is sent to us.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black neon-text-cyan mb-1">Optional account</h2>
            <p>
              If you choose to create an account, we process the following so you can log in and
              sync your progress across devices:
            </p>
            <ul className="mt-2 list-disc pl-5 space-y-1">
              <li><strong>Email address</strong> — used only for authentication (login / password reset).</li>
              <li><strong>Username</strong> — chosen by you, shown publicly on the global leaderboard.</li>
              <li><strong>Game save data &amp; high score</strong> — to sync your progress and rank you on the leaderboard.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-black neon-text-cyan mb-1">Public leaderboard</h2>
            <p>
              The global leaderboard publicly displays your chosen username and your high score.
              It never shows your email address. Don't use personal information as your username.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black neon-text-cyan mb-1">Where your data is processed</h2>
            <p>
              Account and sync data is stored with our hosting/database provider
              {" "}<strong>Supabase</strong> on servers in the EU (Frankfurt, Germany). We do not
              sell your data and do not share it with advertisers.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black neon-text-cyan mb-1">No ads, no tracking</h2>
            <p>
              The game does not currently use advertising SDKs, analytics, or third-party
              tracking. In-game "coins" and "gems" are virtual items with no cash value.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black neon-text-cyan mb-1">Delete your data</h2>
            <p>
              You can request deletion of your account and all associated data at any time by
              contacting us at the address below. Guest data can be removed at any time by clearing
              the site/app data on your device.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-black neon-text-cyan mb-1">Contact</h2>
            <p>
              Questions or data requests:{" "}
              <a href="mailto:kontakt@brainrot-blitz.app" className="neon-text-lime underline">
                kontakt@brainrot-blitz.app
              </a>
            </p>
          </section>
        </div>

        <div className="mt-8">
          <Link to="/" className="text-sm font-black neon-text-cyan underline">← back to game</Link>
        </div>
      </div>
    </div>
  );
}
