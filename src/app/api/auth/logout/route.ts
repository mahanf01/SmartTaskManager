import { errors, handleErrors, noContent } from "@/lib/http";
import { getCurrentUser } from "@/modules/auth/session";
import { logout } from "@/modules/auth/service";
import { createSupabaseServerClient } from "@/modules/auth/supabase";

// POST /api/auth/logout – beendet die Session und löscht die Cookies
export function POST() {
  return handleErrors(async () => {
    const supabase = await createSupabaseServerClient();
    if (!(await getCurrentUser(supabase))) return errors.unauthorized();

    await logout(supabase);
    return noContent();
  });
}
