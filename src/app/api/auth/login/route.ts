import { json, parseJsonBody } from "@/lib/http";
import { authErrorResponse } from "@/modules/auth/responses";
import { loginSchema } from "@/modules/auth/schemas";
import { login } from "@/modules/auth/service";
import { createSupabaseServerClient } from "@/modules/auth/supabase";

// POST /api/auth/login
export async function POST(request: Request) {
  const body = await parseJsonBody(request, loginSchema);
  if (!body.ok) return body.response;

  const supabase = await createSupabaseServerClient();
  const result = await login(supabase, body.data);
  if (!result.ok) return authErrorResponse(result.reason);

  return json({ user: result.user });
}
