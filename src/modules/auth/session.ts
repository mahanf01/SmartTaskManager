import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * Angemeldeter Nutzer oder null. `getUser()` prüft das Token beim Auth-Server;
 * `getSession()` würde nur das Cookie lesen und wäre damit nicht vertrauenswürdig.
 */
export async function getCurrentUser(supabase: SupabaseClient): Promise<User | null> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return null;
  }
  return data.user;
}
