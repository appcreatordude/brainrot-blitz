import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./client";

/**
 * Client-seitiger Auth-Hook für Brainrot Blitz.
 * - Gastmodus: man kann sofort spielen, Login ist optional.
 * - Registrierung + Login laufen rein über supabase.auth (anon key), kein Server-Secret nötig.
 *
 * Hinweis: Für sofortiges Einloggen nach der Registrierung muss im Supabase-Dashboard
 * unter Authentication → Providers → Email die Option "Confirm email" deaktiviert sein
 * (sonst liefert signUp keine Session, bis der User die Bestätigungs-Mail anklickt).
 */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Hard 8s timeout — getSession() darf nie ewig blockieren (z.B. Netz weg).
    const timeout = new Promise<{ data: { session: null } }>((resolve) =>
      setTimeout(() => resolve({ data: { session: null } }), 8000),
    );
    Promise.race([supabase.auth.getSession(), timeout])
      .then(({ data }) => {
        setUser((data as { session: { user: User } | null }).session?.user ?? null);
        setReady(true);
      })
      .catch(() => {
        setUser(null);
        setReady(true);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => {
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(translateAuthError(error.message));
    setUser(data.user);
    return data.user;
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, username: string) => {
      // Username-Verfügbarkeit prüfen (RLS-sicher via SECURITY DEFINER Funktion).
      const { data: available, error: checkErr } = await supabase.rpc(
        "is_username_available",
        { name: username },
      );
      if (checkErr) throw new Error("Konnte Benutzername nicht prüfen. Versuch es nochmal.");
      if (available === false) throw new Error("Benutzername bereits vergeben.");

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username } },
      });
      if (error) throw new Error(translateAuthError(error.message));

      // Falls "Confirm email" aktiv ist, gibt es noch keine Session.
      const hasSession = Boolean(data.session);
      return { user: data.user, needsEmailConfirm: !hasSession };
    },
    [],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
  }, []);

  return {
    user,
    userId: user?.id ?? null,
    isLoggedIn: Boolean(user),
    ready,
    signIn,
    signUp,
    signOut,
  };
}

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-Mail oder Passwort falsch.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "Diese E-Mail ist bereits registriert. Bitte einloggen.";
  if (m.includes("password")) return "Passwort zu kurz (min. 8 Zeichen).";
  if (m.includes("email")) return "Ungültige E-Mail-Adresse.";
  return message;
}
