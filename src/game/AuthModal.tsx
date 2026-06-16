import { useState } from "react";
import type { useAuth } from "@/integrations/supabase/useAuth";
import { sfx } from "./audio";

interface Props {
  auth: ReturnType<typeof useAuth>;
  onClose: () => void;
}

export function AuthModal({ auth, onClose }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === "login") {
        await auth.signIn(email.trim(), password);
        sfx.reward();
        onClose();
      } else {
        const { needsEmailConfirm } = await auth.signUp(email.trim(), password, username.trim());
        if (needsEmailConfirm) {
          setInfo("Account erstellt! Bitte E-Mail bestätigen, dann einloggen.");
          setMode("login");
        } else {
          sfx.reward();
          onClose();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Etwas ist schiefgelaufen.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-pop">
      <div className="w-full max-w-sm bg-card rounded-2xl border-4 border-[var(--neon-cyan)] shadow-[0_0_60px_var(--neon-cyan)] p-5">
        <div className="flex justify-between items-center mb-4">
          <div>
            <div className="text-[10px] font-black tracking-[0.3em] text-muted-foreground">BRAINROT ACCOUNT</div>
            <h2 className="text-2xl font-black neon-text-cyan uppercase">
              {mode === "login" ? "Einloggen" : "Registrieren"}
            </h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-black border border-[var(--neon-cyan)] text-white">✕</button>
        </div>

        <div className="text-xs text-white/60 mb-4">
          Sichere deinen Fortschritt 💾 und kämpf dich in die Online-Bestenliste 🏆
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          {mode === "register" && (
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Spielername (3-20 Zeichen)"
              autoComplete="username"
              minLength={3}
              maxLength={20}
              required
              className="w-full rounded-xl bg-black/50 border-2 border-[var(--neon-purple)] px-4 py-3 text-sm font-bold text-white outline-none focus:border-[var(--neon-cyan)]"
            />
          )}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="E-Mail"
            autoComplete="email"
            required
            className="w-full rounded-xl bg-black/50 border-2 border-[var(--neon-purple)] px-4 py-3 text-sm font-bold text-white outline-none focus:border-[var(--neon-cyan)]"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Passwort (min. 8 Zeichen)"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={8}
            required
            className="w-full rounded-xl bg-black/50 border-2 border-[var(--neon-purple)] px-4 py-3 text-sm font-bold text-white outline-none focus:border-[var(--neon-cyan)]"
          />

          {error && <div className="text-xs font-bold text-[var(--neon-pink)] text-center">{error}</div>}
          {info && <div className="text-xs font-bold text-[var(--neon-lime)] text-center">{info}</div>}

          <button type="submit" disabled={busy} className="chaos-btn py-4 text-lg active:[&]:chaos-btn-active disabled:opacity-50">
            {busy ? "..." : mode === "login" ? "EINLOGGEN 🔓" : "ACCOUNT ERSTELLEN 🚀"}
          </button>
        </form>

        <button
          onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(null); setInfo(null); }}
          className="mt-4 w-full text-center text-xs text-white/60 underline"
        >
          {mode === "login" ? "Noch kein Account? Jetzt registrieren" : "Schon ein Account? Einloggen"}
        </button>
      </div>
    </div>
  );
}
