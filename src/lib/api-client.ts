// Fetch-Hilfe für die Oberfläche (läuft im Browser).

export interface ApiErrorBody {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: ApiErrorBody,
  ) {
    super(body.message);
  }
}

/** Ruft die eigene API auf. Bei 401 geht es zum Login, außer auf den Login-Seiten selbst. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(path, {
    method: init.method ?? "GET",
    headers: init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const body: ApiErrorBody = data?.error ?? { code: "INTERNAL_ERROR", message: "Unerwarteter Fehler." };
    if (response.status === 401 && body.code === "UNAUTHORIZED") {
      // Bewusst ein vollständiger Seitenwechsel: verwirft allen Zustand der abgelaufenen Session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    }
    throw new ApiError(response.status, body);
  }
  return data as T;
}

/** Fehlermeldung für die Anzeige. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const fieldMessages = Object.values(error.body.fields ?? {});
    return fieldMessages.length > 0 ? fieldMessages.join(" ") : error.body.message;
  }
  return "Keine Verbindung zum Server. Bitte versuche es erneut.";
}
