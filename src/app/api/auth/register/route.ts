import { json, parseJsonBody } from "@/lib/http";
import { authErrorResponse } from "@/modules/auth/responses";
import { registerSchema } from "@/modules/auth/schemas";
import { register } from "@/modules/auth/service";
import { createSupabaseServerClient } from "@/modules/auth/supabase";

// POST /api/auth/register – Konto anlegen und sofort anmelden (US1)
export async function POST(request: Request) {
  const body = await parseJsonBody(request, registerSchema);
  if (!body.ok) return body.response;

  const supabase = await createSupabaseServerClient();
  const result = await register(supabase, body.data);
  if (!result.ok) return authErrorResponse(result.reason);

  return json({ user: result.user }, 201);
}
