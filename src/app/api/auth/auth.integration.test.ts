// Integrationstest Konto-API: Registrieren, Login, Logout und Konto löschen über die Route Handlers.
// Supabase ist durch einen Nachbau im Speicher ersetzt (src/test/fake-supabase.ts).

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { read, request } from "@/test/api";
import { FakeSupabase } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({ current: null as unknown as FakeSupabase }));
const serverClient = vi.hoisted(() => vi.fn());

vi.mock("@/modules/auth/supabase", () => ({
  createSupabaseServerClient: serverClient,
  createStatelessClient: () => db.current.statelessClient(),
}));
// Admin-Client für das Löschen des Kontos (src/modules/account/service.ts)
vi.mock("@supabase/supabase-js", () => ({ createClient: () => db.current.adminClient() }));

const register = (await import("./register/route")).POST;
const login = (await import("./login/route")).POST;
const logout = (await import("./logout/route")).POST;
const deleteAccount = (await import("../account/route")).DELETE;
const tasks = await import("../tasks/route");

const ANNA = { email: "anna@example.com", password: "geheim123" };

beforeEach(() => {
  db.current = new FakeSupabase();
  serverClient.mockImplementation(async () => db.current.serverClient());
  vi.stubEnv("SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  vi.stubEnv("SUPABASE_SECRET_KEY", "test-secret");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const post = async (handler: (r: Request) => Promise<Response>, body?: unknown) =>
  read(await handler(request("POST", "/api/auth", body)));

describe("POST /api/auth/register", () => {
  it("legt ein Konto an und meldet sofort an (US1)", async () => {
    const { status, body } = await post(register, ANNA);
    expect(status).toBe(201);
    expect(body.user).toEqual({ id: expect.any(String), email: ANNA.email });
    expect(db.current.session).toBe(body.user.id);
  });

  it("antwortet bei bereits registrierter E-Mail mit 409", async () => {
    await post(register, ANNA);
    const { status, body } = await post(register, { ...ANNA, email: "ANNA@example.com" });
    expect(status).toBe(409);
    expect(body.error.code).toBe("EMAIL_TAKEN");
  });

  it("akzeptiert E-Mail-Adressen mit Leerzeichen am Rand (Review R1)", async () => {
    const { status, body } = await post(register, { ...ANNA, email: "  anna@example.com " });
    expect(status).toBe(201);
    expect(body.user.email).toBe("anna@example.com");
  });

  it("prüft Passwortlänge und E-Mail (400 pro Feld)", async () => {
    const { status, body } = await post(register, { email: "keine-mail", password: "kurz" });
    expect(status).toBe(400);
    expect(Object.keys(body.error.fields).sort()).toEqual(["email", "password"]);
  });

  it("übersetzt ein Rate-Limit von Supabase in 429", async () => {
    db.current.nextAuthError = { code: "over_email_send_rate_limit", status: 429 };
    expect((await post(register, ANNA)).status).toBe(429);
  });
});

describe("POST /api/auth/login und /logout", () => {
  beforeEach(async () => {
    await post(register, ANNA);
    db.current.session = null;
  });

  it("meldet mit richtigem Passwort an und verrät bei falschem nicht, was falsch war", async () => {
    const wrong = await post(login, { ...ANNA, password: "falsch" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error).toEqual({ code: "INVALID_CREDENTIALS", message: "E-Mail oder Passwort ist falsch." });
    const unknown = await post(login, { email: "niemand@example.com", password: "falsch" });
    expect(unknown.body).toEqual(wrong.body);
    expect(db.current.session).toBeNull();

    const right = await post(login, ANNA);
    expect(right.status).toBe(200);
    expect(right.body.user.email).toBe(ANNA.email);
  });

  it("beendet beim Logout die Session; danach liefert die Aufgaben-API 401", async () => {
    await post(login, ANNA);
    const out = await read(await logout());
    expect(out.status).toBe(204);
    const list = await read(await tasks.GET(request("GET", "/api/tasks?today=2026-11-23")));
    expect(list.status).toBe(401);
    expect((await read(await logout())).status).toBe(401);
  });

  it("antwortet bei unerwarteten Fehlern mit 500 im Fehlerformat der API (Review R4)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    serverClient.mockRejectedValueOnce(new Error("Fehlende oder ungültige Umgebungsvariablen: SUPABASE_URL"));
    const { status, body } = await post(login, ANNA);
    expect(status).toBe(500);
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(body)).not.toContain("SUPABASE_URL");
  });
});

describe("DELETE /api/account", () => {
  const remove = async (body: unknown) => read(await deleteAccount(request("DELETE", "/api/account", body)));

  beforeEach(async () => {
    await post(register, { email: "ben@example.com", password: "passwort1" });
    await tasks.POST(request("POST", "/api/tasks", { title: "Bens Aufgabe" }));
    await post(register, ANNA);
    await tasks.POST(request("POST", "/api/tasks", { title: "Annas Aufgabe" }));
  });

  it("löscht mit falschem Passwort nichts und lässt den Nutzer angemeldet", async () => {
    const { status } = await remove({ password: "falsch" });
    expect(status).toBe(401);
    expect(db.current.users).toHaveLength(2);
    expect(db.current.session).not.toBeNull();
  });

  it("verlangt das Passwort (400) und JSON (415)", async () => {
    expect((await remove({})).status).toBe(400);
    const form = await read(
      await deleteAccount(request("DELETE", "/api/account", "password=x", { "Content-Type": "text/plain" })),
    );
    expect(form.status).toBe(415);
  });

  it("löscht das eigene Konto mit allen Aufgaben, fremde Daten bleiben (US11)", async () => {
    const { status } = await remove({ password: ANNA.password });
    expect(status).toBe(204);
    expect(db.current.session).toBeNull();
    expect(db.current.users.map((u) => u.email)).toEqual(["ben@example.com"]);
    expect(db.current.tasks.map((t) => t.title)).toEqual(["Bens Aufgabe"]);
    expect((await post(login, ANNA)).status).toBe(401);
  });

  it("verlangt eine Anmeldung", async () => {
    db.current.session = null;
    expect((await remove({ password: ANNA.password })).status).toBe(401);
    expect(db.current.users).toHaveLength(2);
  });
});
