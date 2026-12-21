// Integrationstest: vollständiger MVP-Anwendungsfall über alle Endpunkte (UC1–UC3, Demo-Ablauf aus mvp.md).
// Supabase ist durch einen Nachbau im Speicher ersetzt (src/test/fake-supabase.ts).

import { expect, it, vi } from "vitest";
import { params, read, request } from "@/test/api";
import { FakeSupabase } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({ current: null as unknown as FakeSupabase }));

vi.mock("@/modules/auth/supabase", () => ({
  createSupabaseServerClient: async () => db.current.serverClient(),
  createStatelessClient: () => db.current.statelessClient(),
}));

const register = (await import("./auth/register/route")).POST;
const login = (await import("./auth/login/route")).POST;
const logout = (await import("./auth/logout/route")).POST;
const { GET, POST } = await import("./tasks/route");
const { PATCH, DELETE } = await import("./tasks/[id]/route");

const ANNA = { email: "anna@example.com", password: "geheim123" };
const ctx = (id: string) => params({ id }) as unknown as Parameters<typeof PATCH>[1];

it("registrieren, anlegen, sortieren, ändern, abhaken, neu anmelden, löschen", async () => {
  db.current = new FakeSupabase();
  const list = async (query: string) => {
    const { status, body } = await read(await GET(request("GET", `/api/tasks?${query}`)));
    expect(status).toBe(200);
    return body.tasks as { id: string; title: string }[];
  };
  const open = async () => (await list("status=open&today=2026-11-23")).map((t) => t.title);
  const create = async (body: unknown) => (await read(await POST(request("POST", "/api/tasks", body)))).body.id as string;

  // US1: Konto anlegen, sofort angemeldet
  expect((await register(request("POST", "/api/auth/register", ANNA))).status).toBe(201);
  expect(await open()).toEqual([]);

  // US2–US5: Aufgaben anlegen, automatisch sortiert (Scores 8,2 / 6,4 / 4,6)
  const book = await create({ title: "Buch lesen", importance: 7 });
  const exam = await create({ title: "Prüfung lernen", importance: 9, dueDate: "2026-11-26" });
  await create({ title: "Steuererklärung", importance: 10 });
  expect(await open()).toEqual(["Prüfung lernen", "Steuererklärung", "Buch lesen"]);

  // US7, US5: Frist auf gestern setzen, die Aufgabe rückt sofort nach oben (Gleichstand 8,2: frühere Frist zuerst)
  await PATCH(request("PATCH", `/api/tasks/${book}`, { dueDate: "2026-11-22" }), ctx(book));
  expect(await open()).toEqual(["Buch lesen", "Prüfung lernen", "Steuererklärung"]);

  // US6: abhaken
  await PATCH(request("PATCH", `/api/tasks/${exam}`, { completed: true }), ctx(exam));
  expect(await open()).toEqual(["Buch lesen", "Steuererklärung"]);

  // US1: nach Logout kein Zugriff, nach erneutem Login ist alles wieder da
  expect((await logout()).status).toBe(204);
  expect((await GET(request("GET", "/api/tasks?status=done"))).status).toBe(401);
  expect((await login(request("POST", "/api/auth/login", ANNA))).status).toBe(200);
  expect(await open()).toEqual(["Buch lesen", "Steuererklärung"]);
  expect((await list("status=done")).map((t) => t.title)).toEqual(["Prüfung lernen"]);

  // US7: löschen
  expect((await DELETE(request("DELETE", `/api/tasks/${book}`), ctx(book))).status).toBe(204);
  expect(await open()).toEqual(["Steuererklärung"]);
});
