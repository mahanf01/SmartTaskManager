// Supabase-Clients für den Server. Jede Anfrage bekommt einen eigenen Client,
// weil er die Session aus den Cookies dieser Anfrage liest.

import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseConfig } from "@/lib/env";
import { authCookieOptions } from "./cookies";

/** Client mit der Session des Nutzers aus den Cookies. Für Route Handlers. */
export async function createSupabaseServerClient(): Promise<SupabaseClient> {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = supabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: authCookieOptions,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
  });
}

/**
 * Client ohne Cookies und ohne gespeicherte Session. Nur zum Prüfen eines Passworts
 * (Konto löschen), damit die Session des Nutzers dabei nicht ersetzt wird.
 */
export function createStatelessClient(): SupabaseClient {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = supabaseConfig();
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
