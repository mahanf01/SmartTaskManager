// Integrationstest Aufgaben-API: Route Handler → Guard → Zod-Schemas → Repository → Priorisierung → HTTP-Antwort.
// Nur Supabase ist durch einen Nachbau im Speicher ersetzt (src/test/fake-supabase.ts).

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { params, read, request } from "@/test/api";
import { FakeSupabase } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({ current: null as unknown as FakeSupabase }));

vi.mock("@/modules/auth/supabase", () => ({
  createSupabaseServerClient: async () => db.current.serverClient(),
  createStatelessClient: () => db.current.statelessClient(),
}));

const { GET, POST } = await import("./route");
const { PATCH, DELETE } = await import("./[id]/route");

const ID = "3f0c2a4e-8b1d-4c6e-9a7f-2d5b1e8c9a10";
type Ctx = Parameters<typeof PATCH>[1];
const ctx = (id: string) => params({ id }) as unknown as Ctx;

async function signIn(email: string) {
  const client = db.current.statelessClient();
  let user = db.current.users.find((u) => u.email === email);
  if (!user) {
    await client.auth.signUp({ email, password: "geheim123" });
    user = db.current.users.find((u) => u.email === email)!;
  }
  db.current.session = user.id;
}

async function create(body: unknown) {
  return read(await POST(request("POST", "/api/tasks", body)));
}

async function openTasks(today = "2026-11-23") {
  return read(await GET(request("GET", `/api/tasks?status=open&today=${today}`)));
}

async function patch(id: string, body: unknown) {
  return read(await PATCH(request("PATCH", `/api/tasks/${id}`, body), ctx(id)));
}

beforeEach(async () => {
  db.current = new FakeSupabase();
  await signIn("anna@example.com");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ohne Anmeldung", () => {
  it("antwortet auf alle Endpunkte mit 401 UNAUTHORIZED", async () => {
    db.current.session = null;
    const id = crypto.randomUUID();
    const responses = await Promise.all([
      GET(request("GET", "/api/tasks?today=2026-11-23")),
      POST(request("POST", "/api/tasks", { title: "x" })),
      PATCH(request("PATCH", `/api/tasks/${id}`, { completed: true }), ctx(id)),
      DELETE(request("DELETE", `/api/tasks/${id}`), ctx(id)),
    ]);
    for (const response of responses) {
      const { status, body } = await read(response);
      expect(status).toBe(401);
      expect(body.error.code).toBe("UNAUTHORIZED");
    }
  });
});

describe("POST /api/tasks", () => {
  it("legt eine Aufgabe mit Standardwerten an (US2, US4)", async () => {
    const { status, body, headers } = await create({ title: "  Wäsche waschen  " });
    expect(status).toBe(201);
    expect(body).toMatchObject({
      title: "Wäsche waschen",
      dueDate: null,
      importance: 5,
      effort: null,
      progress: 0,
      timeSensitivity: "normal",
      completedAt: null,
    });
    // Datenbank liefert „+00:00“, die API vereinheitlicht auf „Z“ (api.md)
    expect(body.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("speichert die Aufgabe für den angemeldeten Nutzer, nicht für eine user_id aus dem Body", async () => {
    const { status, body } = await create({ title: "x", user_id: crypto.randomUUID() });
    expect(status).toBe(400); // strict: unbekannte Felder sind nicht erlaubt
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(db.current.tasks).toHaveLength(0);
  });

  it("meldet ungültige Eingaben pro Feld (400)", async () => {
    const { status, body } = await create({ title: "", importance: 11, dueDate: "2026-02-30", progress: 15 });
    expect(status).toBe(400);
    expect(Object.keys(body.error.fields).sort()).toEqual(["dueDate", "importance", "progress", "title"]);
  });

  it("erlaubt 200 Zeichen im Titel und lehnt 201 mit 400 ab, bevor die Datenbank antwortet", async () => {
    expect((await create({ title: "a".repeat(200) })).status).toBe(201);
    const { status, body } = await create({ title: "a".repeat(201) });
    expect(status).toBe(400);
    expect(body.error.fields).toHaveProperty("title");
    expect(db.current.tasks).toHaveLength(1);
  });

  it("verlangt JSON (415, CSRF-Schutz) und gültiges JSON (400)", async () => {
    const form = await read(
      await POST(request("POST", "/api/tasks", "title=x", { "Content-Type": "application/x-www-form-urlencoded" })),
    );
    expect(form.status).toBe(415);
    expect(form.body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");

    const broken = await read(await POST(request("POST", "/api/tasks", "{title:")));
    expect(broken.status).toBe(400);
    expect(db.current.tasks).toHaveLength(0);
  });
});

describe("GET /api/tasks", () => {
  it("liefert offene Aufgaben in der Reihenfolge aus requirements.md, Kapitel 7", async () => {
    await create({ title: "Pflanzen umtopfen", importance: 1, dueDate: "2026-12-23" });
    await create({ title: "Buch lesen", importance: 7 });
    await create({ title: "Wäsche waschen", importance: 3, dueDate: "2026-11-23" });
    await create({ title: "Steuererklärung", importance: 10 });
    await create({ title: "Abgabe Übungsblatt", importance: 6, dueDate: "2026-11-24" });
    await create({ title: "Prüfung lernen", importance: 9, dueDate: "2026-11-26" });

    const { status, body } = await openTasks("2026-11-23");
    expect(status).toBe(200);
    expect(body.tasks.map((t: { title: string; score: number }) => [t.title, t.score])).toEqual([
      ["Prüfung lernen", 8.2],
      ["Abgabe Übungsblatt", 7.2],
      ["Steuererklärung", 6.4],
      ["Wäsche waschen", 5.8],
      ["Buch lesen", 4.6],
      ["Pflanzen umtopfen", 1.0],
    ]);
  });

  it("rechnet mit dem Datum des Browsers: am nächsten Tag ist die Aufgabe überfällig (ADR-003)", async () => {
    await create({ title: "Wäsche", importance: 3, dueDate: "2026-11-23" });
    expect((await openTasks("2026-11-23")).body.tasks[0]).toMatchObject({ urgency: 10, overdue: false });
    expect((await openTasks("2026-11-24")).body.tasks[0]).toMatchObject({ urgency: 10, overdue: true, daysLeft: -1 });
  });

  it("verlangt today bei offenen Aufgaben und prüft status", async () => {
    const noToday = await read(await GET(request("GET", "/api/tasks")));
    expect(noToday.status).toBe(400);
    expect(noToday.body.error.fields).toHaveProperty("today");

    const badStatus = await read(await GET(request("GET", "/api/tasks?status=alle")));
    expect(badStatus.status).toBe(400);
  });
});

describe("PATCH und DELETE /api/tasks/{id}", () => {
  it("abhaken, in der erledigten Liste zeigen und rückgängig machen (US6)", async () => {
    const { body: task } = await create({ title: "Abgabe", dueDate: "2026-11-24" });

    const done = await patch(task.id, { completed: true });
    expect(done.status).toBe(200);
    expect(done.body.completedAt).toMatch(/Z$/);
    expect((await openTasks()).body.tasks).toHaveLength(0);

    const list = await read(await GET(request("GET", "/api/tasks?status=done")));
    expect(list.body.tasks.map((t: { id: string }) => t.id)).toEqual([task.id]);
    expect(list.body.tasks[0]).not.toHaveProperty("score"); // erledigte werden nicht priorisiert

    const undone = await patch(task.id, { completed: false });
    expect(undone.body.completedAt).toBeNull();
    expect((await openTasks()).body.tasks).toHaveLength(1);
  });

  it("zeigt erledigte Aufgaben zuletzt erledigt zuerst", async () => {
    vi.useFakeTimers();
    try {
      const ids: string[] = [];
      for (const [i, title] of ["erste", "zweite", "dritte"].entries()) {
        vi.setSystemTime(new Date(`2026-11-2${i}T10:00:00Z`));
        const { body } = await create({ title });
        ids.push(body.id);
      }
      for (const [i, id] of [ids[1], ids[0], ids[2]].entries()) {
        vi.setSystemTime(new Date(`2026-11-23T1${i}:00:00Z`));
        await patch(id, { completed: true });
      }
      const list = await read(await GET(request("GET", "/api/tasks?status=done")));
      expect(list.body.tasks.map((t: { title: string }) => t.title)).toEqual(["dritte", "erste", "zweite"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("ändert nur übergebene Felder und kann die Frist entfernen (US3)", async () => {
    const { body: task } = await create({ title: "Bericht", dueDate: "2026-11-30", importance: 8, effort: "day" });
    const { status, body } = await patch(task.id, { dueDate: null, progress: 50 });
    expect(status).toBe(200);
    expect(body).toMatchObject({ title: "Bericht", dueDate: null, importance: 8, effort: "day", progress: 50 });
  });

  it("lehnt leere und ungültige Änderungen ab", async () => {
    const { body: task } = await create({ title: "Bericht" });
    expect((await patch(task.id, {})).status).toBe(400);
    expect((await patch(task.id, { completed: null })).status).toBe(400);
    expect((await patch(task.id, { title: "   " })).status).toBe(400);
    expect((await patch(task.id, { owner: "x" })).status).toBe(400);
  });

  it("löscht eine Aufgabe; danach gibt es sie nicht mehr (US7)", async () => {
    const { body: task } = await create({ title: "weg damit" });
    const first = await read(await DELETE(request("DELETE", `/api/tasks/${task.id}`), ctx(task.id)));
    expect(first.status).toBe(204);
    expect(first.body).toBeNull();
    const second = await read(await DELETE(request("DELETE", `/api/tasks/${task.id}`), ctx(task.id)));
    expect(second.status).toBe(404);
  });

  it("antwortet bei einer ID, die keine UUID ist, mit 404 statt 400", async () => {
    expect((await patch("123", { completed: true })).status).toBe(404);
    expect((await read(await DELETE(request("DELETE", "/api/tasks/abc"), ctx("abc")))).status).toBe(404);
  });
});

describe("Trennung zwischen Nutzern", () => {
  it("ein zweiter Nutzer sieht, ändert und löscht keine fremden Aufgaben", async () => {
    const { body: annas } = await create({ title: "Annas Aufgabe" });

    await signIn("ben@example.com");
    expect((await openTasks()).body.tasks).toEqual([]);
    expect((await read(await GET(request("GET", "/api/tasks?status=done")))).body.tasks).toEqual([]);
    expect((await patch(annas.id, { title: "gehackt" })).status).toBe(404);
    expect((await read(await DELETE(request("DELETE", `/api/tasks/${annas.id}`), ctx(annas.id)))).status).toBe(404);

    await signIn("anna@example.com");
    const { body } = await openTasks();
    expect(body.tasks.map((t: { title: string }) => t.title)).toEqual(["Annas Aufgabe"]);
  });
});

describe("zweite Schutzschicht: der Code filtert selbst nach user_id", () => {
  it("auch wenn RLS in der Datenbank fehlt, sieht und ändert ein Nutzer keine fremden Aufgaben", async () => {
    await create({ title: "Annas offene Aufgabe" });
    const { body: annas } = await create({ title: "Annas erledigte Aufgabe" });
    await patch(annas.id, { completed: true });
    db.current.rls = false; // z. B. Migration vergessen oder Regel versehentlich gelöscht

    await signIn("ben@example.com");
    expect((await openTasks()).body.tasks).toEqual([]);
    expect((await read(await GET(request("GET", "/api/tasks?status=done")))).body.tasks).toEqual([]);
    expect((await patch(annas.id, { completed: false })).status).toBe(404);
    expect((await read(await DELETE(request("DELETE", `/api/tasks/${annas.id}`), ctx(annas.id)))).status).toBe(404);
  });
});

describe("Fehler der Datenbank", () => {
  it("antwortet mit 500 ohne Details und schreibt den Fehler ins Server-Log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    db.current.failNextQuery = true;
    const { status, body } = await openTasks();
    expect(status).toBe(500);
    expect(body).toEqual({ error: { code: "INTERNAL_ERROR", message: "Unerwarteter Fehler. Bitte versuche es erneut." } });
    expect(JSON.stringify(body)).not.toContain("Verbindung");
    expect(log).toHaveBeenCalledOnce();
  });
});

describe("Fehler der Datenbank bei jeder Operation", () => {
  it.each([
    ["erledigte Liste", () => GET(request("GET", "/api/tasks?status=done"))],
    ["anlegen", () => POST(request("POST", "/api/tasks", { title: "x" }))],
    ["ändern", () => PATCH(request("PATCH", `/api/tasks/${ID}`, { title: "x" }), ctx(ID))],
    ["löschen", () => DELETE(request("DELETE", `/api/tasks/${ID}`), ctx(ID))],
  ])("%s → 500", async (_, call) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.current.failNextQuery = true;
    expect((await call()).status).toBe(500);
  });
});
