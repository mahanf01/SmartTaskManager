// Hilfen, um Route Handlers in Tests direkt aufzurufen (ohne laufenden Server).

/** Request an die API. Mit Body wird standardmäßig JSON gesendet. */
export function request(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const init: RequestInit = { method, headers: { ...headers } };
  if (body !== undefined) {
    init.body = typeof body === "string" ? body : JSON.stringify(body);
    init.headers = { "Content-Type": "application/json", ...headers };
  }
  return new Request(`http://localhost${path}`, init);
}

/** Zweites Argument der Route Handlers mit dynamischem Pfad, z. B. /api/tasks/[id]. */
export function params<T extends Record<string, string>>(values: T) {
  return { params: Promise.resolve(values) };
}

/** Status und JSON-Body einer Antwort (null bei 204). */
export async function read(response: Response) {
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null, headers: response.headers };
}
