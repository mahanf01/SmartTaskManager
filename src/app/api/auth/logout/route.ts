import { errors, noContent } from "@/lib/http";
import { getCurrentUser } from "@/modules/auth/session";
import { logout } from "@/modules/auth/service";
import { createSupabaseServerClient } from "@/modules/auth/supabase";

// POST /api/auth/logout – beendet die Session und löscht die Cookies
export async function POST() {
  const supabase = await createSupabaseServerClient();
  if (!(await getCurrentUser(supabase))) return errors.unauthorized();

  await logout(supabase);
  return noContent();
}
