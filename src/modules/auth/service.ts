// Registrierung, Login und Logout über Supabase Auth.
// Die Funktionen geben ein Ergebnis zurück statt HTTP-Antworten; die Route Handlers übersetzen es.

import type { AuthError, SupabaseClient } from "@supabase/supabase-js";
import type { Credentials } from "./schemas";

export interface AuthUser {
  id: string;
  email: string;
}

export type AuthResult =
  | { ok: true; user: AuthUser }
  | { ok: false; reason: "email_taken" | "invalid_credentials" | "weak_password" | "rate_limited" | "unknown" };

function toReason(error: AuthError): Exclude<AuthResult, { ok: true }>["reason"] {
  if (error.status === 429 || error.code?.startsWith("over_")) return "rate_limited";
  switch (error.code) {
    case "user_already_exists":
    case "email_exists":
      return "email_taken";
    case "invalid_credentials":
      return "invalid_credentials";
    case "weak_password":
      return "weak_password";
    default:
      return "unknown";
  }
}

export async function register(supabase: SupabaseClient, { email, password }: Credentials): Promise<AuthResult> {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { ok: false, reason: toReason(error) };
  // Ohne Session war die E-Mail-Bestätigung in Supabase noch aktiv (requirements.md #15: aus).
  if (!data.user || !data.session) return { ok: false, reason: "unknown" };
  return { ok: true, user: { id: data.user.id, email: data.user.email ?? email } };
}

export async function login(supabase: SupabaseClient, { email, password }: Credentials): Promise<AuthResult> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, reason: toReason(error) };
  return { ok: true, user: { id: data.user.id, email: data.user.email ?? email } };
}

/** Prüft ein Passwort, ohne die Session des Nutzers anzufassen (eigener Client ohne Cookies). */
export async function verifyPassword(
  statelessClient: SupabaseClient,
  credentials: Credentials,
): Promise<AuthResult> {
  const result = await login(statelessClient, credentials);
  if (result.ok) {
    // Die dabei entstandene zweite Session sofort wieder beenden.
    await statelessClient.auth.signOut({ scope: "local" });
  }
  return result;
}

export async function logout(supabase: SupabaseClient): Promise<void> {
  await supabase.auth.signOut();
}
