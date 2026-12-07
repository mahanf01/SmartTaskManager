import { apiError, errors } from "@/lib/http";
import type { AuthResult } from "./service";

/** Übersetzt einen Auth-Fehler in die HTTP-Antwort aus api.md. */
export function authErrorResponse(reason: Exclude<AuthResult, { ok: true }>["reason"]) {
  switch (reason) {
    case "email_taken":
      return apiError(409, "EMAIL_TAKEN", "Diese E-Mail-Adresse ist bereits registriert.");
    case "invalid_credentials":
      return apiError(401, "INVALID_CREDENTIALS", "E-Mail oder Passwort ist falsch.");
    case "weak_password":
      return apiError(400, "VALIDATION_ERROR", "Das Passwort ist zu schwach.", {
        password: "Das Passwort ist zu schwach.",
      });
    case "rate_limited":
      return errors.rateLimited();
    default:
      return errors.internal();
  }
}
