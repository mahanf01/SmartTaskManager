// Integrationstest Datenbank: Alle Migrationen laufen auf einem echten Postgres (PGlite, läuft in Node,
// keine Installation nötig). Geprüft werden Rechte, RLS-Regeln, Constraints und ON DELETE CASCADE.
// Supabase-spezifische Teile (Schema auth, Rollen anon/authenticated, auth.uid()) sind unten
// so nachgebaut, wie Supabase sie bereitstellt (docs/testing.md, Kapitel 3).

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const MIGRATIONS = join(import.meta.dirname, "..", "migrations");
const ANNA = "11111111-1111-4111-8111-111111111111";
const BEN = "22222222-2222-4222-8222-222222222222";

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  -- wie bei Supabase: ID des angemeldeten Nutzers aus dem JWT der Anfrage
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`;

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
});

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  await db.exec(`reset role; delete from public.tasks; delete from auth.users;
    insert into auth.users (id, email) values ('${ANNA}', 'anna@example.com'), ('${BEN}', 'ben@example.com');`);
});

/** Führt SQL als angemeldeter Nutzer (Rolle authenticated) oder als anon aus, wie eine Anfrage über die API. */
async function as<T = Record<string, unknown>>(user: string | "anon", sql: string, params: unknown[] = []) {
  const role = user === "anon" ? "anon" : "authenticated";
  const sub = user === "anon" ? "" : user;
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [sub]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}

const insertTask = (user: string, title: string, owner = user) =>
  as<{ id: string }>(user, `insert into public.tasks (user_id, title) values ($1, $2) returning id`, [owner, title]);

describe("Migrationen", () => {
  it("legen die Tabelle mit allen Spalten und Standardwerten an", async () => {
    const [task] = await as(ANNA, `insert into public.tasks (user_id, title) values ($1, 'x') returning *`, [ANNA]);
    expect(task).toMatchObject({ importance: 5, progress: 0, time_sensitivity: "normal", effort: null, due_date: null });
    expect(task.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(task.created_at).toBeInstanceOf(Date);
  });
});

describe("RLS: jeder Nutzer sieht und ändert nur eigene Aufgaben", () => {
  it("SELECT liefert nur eigene Zeilen", async () => {
    await insertTask(ANNA, "Annas Aufgabe");
    await insertTask(BEN, "Bens Aufgabe");
    expect((await as(ANNA, "select title from public.tasks")).map((r) => r.title)).toEqual(["Annas Aufgabe"]);
    expect((await as(BEN, "select title from public.tasks")).map((r) => r.title)).toEqual(["Bens Aufgabe"]);
  });

  it("UPDATE und DELETE auf fremde Zeilen betreffen 0 Zeilen statt einen Fehler zu werfen (api.md)", async () => {
    const [{ id }] = await insertTask(ANNA, "Annas Aufgabe");
    expect(await as(BEN, `update public.tasks set title = 'gehackt' where id = $1 returning id`, [id])).toEqual([]);
    expect(await as(BEN, `delete from public.tasks where id = $1 returning id`, [id])).toEqual([]);
    expect(await as(ANNA, "select title from public.tasks")).toEqual([{ title: "Annas Aufgabe" }]);
  });

  it("verbietet Aufgaben im Namen eines anderen Nutzers", async () => {
    await expect(insertTask(BEN, "untergeschoben", ANNA)).rejects.toThrow(/row-level security/);
  });

  it("verbietet, eine eigene Aufgabe einem anderen Nutzer zuzuschieben", async () => {
    const [{ id }] = await insertTask(ANNA, "Annas Aufgabe");
    await expect(as(ANNA, `update public.tasks set user_id = $1 where id = $2`, [BEN, id])).rejects.toThrow(
      /row-level security/,
    );
  });

  it("anon (ohne Login) hat gar keinen Zugriff auf die Tabelle", async () => {
    await insertTask(ANNA, "Annas Aufgabe");
    await expect(as("anon", "select * from public.tasks")).rejects.toThrow(/permission denied/);
    await expect(as("anon", `insert into public.tasks (user_id, title) values ($1, 'x')`, [ANNA])).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe("Constraints: die Datenbank prüft dieselben Regeln wie die API", () => {
  const invalid: [string, string][] = [
    ["leerer Titel", `title = ''`],
    ["Titel mit Leerzeichen am Rand", `title = ' x '`],
    ["Titel mit 201 Zeichen", `title = repeat('a', 201)`],
    ["Wichtigkeit 0", `importance = 0`],
    ["Wichtigkeit 11", `importance = 11`],
    ["Fortschritt 15", `progress = 15`],
    ["Fortschritt 110", `progress = 110`],
    ["unbekannter Aufwand", `effort = 'year'`],
    ["unbekannte Zeitempfindlichkeit", `time_sensitivity = 'urgent'`],
  ];

  it.each(invalid)("lehnt %s ab", async (_, change) => {
    const [{ id }] = await insertTask(ANNA, "gültig");
    await expect(as(ANNA, `update public.tasks set ${change} where id = $1`, [id])).rejects.toThrow(/check constraint/);
  });

  it("akzeptiert die Grenzwerte und alle Aufwandsstufen inkl. multi_week", async () => {
    const [{ id }] = await insertTask(ANNA, "a".repeat(200));
    for (const effort of ["small", "half_day", "day", "multi_day", "multi_week"]) {
      await as(ANNA, `update public.tasks set effort = $1, importance = 10, progress = 100 where id = $2`, [effort, id]);
    }
    await as(ANNA, `update public.tasks set importance = 1, progress = 0, effort = null where id = $1`, [id]);
  });
});

describe("Konto löschen", () => {
  it("löscht per ON DELETE CASCADE alle Aufgaben des Nutzers, die anderer bleiben (US11)", async () => {
    await insertTask(ANNA, "Annas Aufgabe");
    await insertTask(BEN, "Bens Aufgabe");
    await db.exec(`delete from auth.users where id = '${ANNA}'`);
    const rows = await db.query<{ title: string }>("select title from public.tasks");
    expect(rows.rows.map((r) => r.title)).toEqual(["Bens Aufgabe"]);
  });
});
