// Konto löschen (F9, US11). Einzige Stelle, die den Secret Key verwendet (Risiko R6).

import { createClient } from "@supabase/supabase-js";
import { supabaseConfig, supabaseSecretKey } from "@/lib/env";

/**
 * Löscht das Konto über die Admin-API. Alle Aufgaben löscht die Datenbank per
 * ON DELETE CASCADE mit. Eigener Client ohne Cookies: Mit dem Cookie-Client könnte
 * das Token des Nutzers den Secret Key überschreiben (api.md).
 */
export async function deleteAccount(userId: string): Promise<void> {
  const { SUPABASE_URL } = supabaseConfig();
  const admin = createClient(SUPABASE_URL, supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw error;
}
