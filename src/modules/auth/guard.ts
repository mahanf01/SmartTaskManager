import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { NextResponse } from "next/server";
import { errors } from "@/lib/http";
import { getCurrentUser } from "./session";
import { createSupabaseServerClient } from "./supabase";

type GuardResult = { ok: true; supabase: SupabaseClient; user: User } | { ok: false; response: NextResponse };

/** Für geschützte Endpunkte: Client mit Session und geprüfter Nutzer, sonst 401. */
export async function requireUser(): Promise<GuardResult> {
  const supabase = await createSupabaseServerClient();
  const user = await getCurrentUser(supabase);
  if (!user) return { ok: false, response: errors.unauthorized() };
  return { ok: true, supabase, user };
}
