import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, errorMessage } from "./api-client";

const assign = vi.fn();
const fetchMock = vi.fn();

function respond(status: number, body?: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(body === undefined ? null : typeof body === "string" ? body : JSON.stringify(body), { status }),
  );
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", { location: { assign } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("api", () => {
  it("sendet JSON mit Content-Type nur, wenn es einen Body gibt", async () => {
    respond(200, { tasks: [] });
    await api("/api/tasks");
    expect(fetchMock).toHaveBeenCalledWith("/api/tasks", { method: "GET", headers: undefined, body: undefined });

    respond(201, { id: "1" });
    expect(await api("/api/tasks", { method: "POST", body: { title: "x" } })).toEqual({ id: "1" });
    expect(fetchMock).toHaveBeenLastCalledWith("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"title":"x"}',
    });
  });

  it("liefert bei 204 undefined", async () => {
    respond(204);
    expect(await api("/api/tasks/1", { method: "DELETE" })).toBeUndefined();
  });

  it("wirft ApiError mit dem Fehler aus dem Body", async () => {
    respond(400, { error: { code: "VALIDATION_ERROR", message: "ungültig", fields: { title: "leer" } } });
    const error = (await api("/api/tasks", { method: "POST", body: {} }).catch((e: unknown) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(errorMessage(error)).toBe("leer");
    expect(assign).not.toHaveBeenCalled();
  });

  it("leitet bei abgelaufener Session (401 UNAUTHORIZED) zum Login, aber nicht bei falschem Passwort", async () => {
    respond(401, { error: { code: "UNAUTHORIZED", message: "Bitte melde dich an." } });
    await expect(api("/api/tasks")).rejects.toThrow("Bitte melde dich an.");
    expect(assign).toHaveBeenCalledWith("/login");

    assign.mockClear();
    respond(401, { error: { code: "INVALID_CREDENTIALS", message: "falsch" } });
    await expect(api("/api/auth/login", { method: "POST", body: {} })).rejects.toThrow("falsch");
    expect(assign).not.toHaveBeenCalled();
  });

  it("kommt mit Antworten ohne JSON zurecht (z. B. Fehlerseite eines Proxys)", async () => {
    respond(502, "<html>Bad Gateway</html>");
    const error = (await api("/api/tasks").catch((e: unknown) => e)) as ApiError;
    expect(error.body).toEqual({ code: "INTERNAL_ERROR", message: "Unerwarteter Fehler." });
  });
});

describe("errorMessage", () => {
  it("verbindet mehrere Feldmeldungen und nimmt sonst die Hauptmeldung", () => {
    const fields = new ApiError(400, { code: "VALIDATION_ERROR", message: "x", fields: { a: "A.", b: "B." } });
    expect(errorMessage(fields)).toBe("A. B.");
    expect(errorMessage(new ApiError(404, { code: "NOT_FOUND", message: "weg" }))).toBe("weg");
  });

  it("meldet bei anderen Fehlern ein Verbindungsproblem", () => {
    expect(errorMessage(new TypeError("Failed to fetch"))).toBe("Keine Verbindung zum Server. Bitte versuche es erneut.");
  });
});
