// Gemeinsame Hilfen für die Route Handlers: einheitliches Fehlerformat (api.md),
// kein Caching von Nutzerdaten, JSON-Pflicht als CSRF-Schutz.

import { NextResponse } from "next/server";
import type { z } from "zod";

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "INVALID_CREDENTIALS"
  | "NOT_FOUND"
  | "EMAIL_TAKEN"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

const NO_STORE = { "Cache-Control": "private, no-store" };

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204, headers: NO_STORE });
}

export function apiError(
  status: number,
  code: ErrorCode,
  message: string,
  fields?: Record<string, string>,
): NextResponse {
  return json({ error: { code, message, ...(fields ? { fields } : {}) } }, status);
}

export const errors = {
  unauthorized: () => apiError(401, "UNAUTHORIZED", "Bitte melde dich an."),
  notFound: () => apiError(404, "NOT_FOUND", "Aufgabe nicht gefunden."),
  rateLimited: () => apiError(429, "RATE_LIMITED", "Zu viele Anfragen. Bitte warte kurz."),
  internal: () => apiError(500, "INTERNAL_ERROR", "Unerwarteter Fehler. Bitte versuche es erneut."),
};

/** Wandelt Zod-Fehler in `{ feld: meldung }` um (erste Meldung pro Feld). */
export function validationError(error: z.ZodError): NextResponse {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "body";
    fields[key] ??= issue.message;
  }
  return apiError(400, "VALIDATION_ERROR", "Eingaben sind ungültig.", fields);
}

type ParseResult<T> = { ok: true; data: T } | { ok: false; response: NextResponse };

/**
 * Liest einen JSON-Body und prüft ihn mit einem Zod-Schema.
 * Ohne `Content-Type: application/json` gibt es 415: Formulare fremder Seiten
 * können diesen Typ nicht senden (CSRF-Schutz, api.md).
 */
export async function parseJsonBody<T>(request: Request, schema: z.ZodType<T>): Promise<ParseResult<T>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return {
      ok: false,
      response: apiError(415, "UNSUPPORTED_MEDIA_TYPE", "Erwartet wird Content-Type: application/json."),
    };
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { ok: false, response: apiError(400, "VALIDATION_ERROR", "Der Body ist kein gültiges JSON.") };
  }

  const result = schema.safeParse(body);
  return result.success ? { ok: true, data: result.data } : { ok: false, response: validationError(result.error) };
}

/** Fängt unerwartete Fehler ab: Details nur ins Server-Log, nach außen nur 500. */
export async function handleErrors(handler: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await handler();
  } catch (error) {
    console.error(error);
    return errors.internal();
  }
}
