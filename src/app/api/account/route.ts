import { handleErrors, noContent, parseJsonBody } from "@/lib/http";
import { deleteAccountSchema } from "@/modules/account/schemas";
import { deleteAccount } from "@/modules/account/service";
import { requireUser } from "@/modules/auth/guard";
import { authErrorResponse } from "@/modules/auth/responses";
import { verifyPassword } from "@/modules/auth/service";
import { createStatelessClient } from "@/modules/auth/supabase";

// DELETE /api/account – Konto mit allen Aufgaben löschen, nur mit Passwort (US11)
export function DELETE(request: Request) {
  return handleErrors(async () => {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody(request, deleteAccountSchema);
    if (!body.ok) return body.response;

    // 1. Passwort prüfen. Die E-Mail kommt aus der Session, nie aus dem Request.
    const check = await verifyPassword(createStatelessClient(), {
      email: auth.user.email ?? "",
      password: body.data.password,
    });
    if (!check.ok) return authErrorResponse(check.reason);

    // 2. Konto löschen; die zu löschende ID kommt ausschließlich aus der Session.
    await deleteAccount(auth.user.id);

    // 3. Session-Cookies entfernen. Der Nutzer existiert nicht mehr, daher nur lokal.
    await auth.supabase.auth.signOut({ scope: "local" });
    return noContent();
  });
}
