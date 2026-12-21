// Nachgebautes Supabase für Integrationstests der API (docs/testing.md, Kapitel 3).
// Kann genau das, was die App verwendet: Auth (signUp, signInWithPassword, getUser, signOut,
// admin.deleteUser) und die Abfragen aus src/modules/tasks/repository.ts auf der Tabelle tasks.
// Wie die echte Datenbank mit RLS sieht ein Client nur die Zeilen des angemeldeten Nutzers.
// Die echte Datenbank (Migrationen, RLS, Constraints) testet supabase/tests/database.test.ts.

import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown> & { id: string; user_id: string };
interface User {
  id: string;
  email: string;
  password: string;
}
type Result = { data: unknown; error: unknown };

/** Zeitstempel wie von Postgres geliefert: mit Mikrosekunden und +00:00 statt Z. */
function postgresNow(): string {
  return new Date().toISOString().replace("Z", "000+00:00");
}

function authError(code: string, status: number) {
  return { name: "AuthApiError", message: code, code, status };
}

/** Speicher für Konten und Aufgaben, gemeinsam für alle Clients eines Tests. */
export class FakeSupabase {
  users: User[] = [];
  tasks: Row[] = [];
  /** Session-Cookie des „Browsers“: ID des angemeldeten Nutzers oder null */
  session: string | null = null;
  /** RLS an (Standard). Aus: simuliert eine falsch eingerichtete Datenbank, dann schützt nur noch der Code. */
  rls = true;
  /** Für Fehlerfälle: nächste Datenbankabfrage schlägt fehl */
  failNextQuery = false;
  /** Für Fehlerfälle: Auth antwortet mit diesem Fehlercode */
  nextAuthError: { code: string; status: number } | null = null;

  /** Client wie aus createSupabaseServerClient(): liest und schreibt die Session im „Cookie“. */
  serverClient(): SupabaseClient {
    return this.client({
      get: () => this.session,
      set: (id) => (this.session = id),
    });
  }

  /** Client ohne Cookies wie aus createStatelessClient(): eigene Session, berührt den Browser nicht. */
  statelessClient(): SupabaseClient {
    let own: string | null = null;
    return this.client({ get: () => own, set: (id) => (own = id) });
  }

  /** Admin-Client mit Secret Key: löscht Nutzer samt Aufgaben (ON DELETE CASCADE). */
  adminClient(): SupabaseClient {
    return {
      auth: {
        admin: {
          deleteUser: async (id: string) => {
            if (!this.users.some((u) => u.id === id)) return { data: null, error: authError("user_not_found", 404) };
            this.users = this.users.filter((u) => u.id !== id);
            this.tasks = this.tasks.filter((t) => t.user_id !== id);
            return { data: {}, error: null };
          },
        },
      },
    } as unknown as SupabaseClient;
  }

  private takeAuthError() {
    const e = this.nextAuthError;
    this.nextAuthError = null;
    return e ? authError(e.code, e.status) : null;
  }

  private client(session: { get: () => string | null; set: (id: string | null) => void }): SupabaseClient {
    const auth = {
      signUp: async ({ email, password }: { email: string; password: string }) => {
        const forced = this.takeAuthError();
        if (forced) return { data: { user: null, session: null }, error: forced };
        if (this.users.some((u) => u.email === email.toLowerCase())) {
          return { data: { user: null, session: null }, error: authError("user_already_exists", 422) };
        }
        const user = { id: crypto.randomUUID(), email: email.toLowerCase(), password };
        this.users.push(user);
        session.set(user.id);
        return { data: { user: { id: user.id, email: user.email }, session: {} }, error: null };
      },
      signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
        const forced = this.takeAuthError();
        if (forced) return { data: { user: null, session: null }, error: forced };
        const user = this.users.find((u) => u.email === email.toLowerCase() && u.password === password);
        if (!user) return { data: { user: null, session: null }, error: authError("invalid_credentials", 400) };
        session.set(user.id);
        return { data: { user: { id: user.id, email: user.email }, session: {} }, error: null };
      },
      getUser: async () => {
        const user = this.users.find((u) => u.id === session.get());
        if (!user) return { data: { user: null }, error: authError("session_not_found", 401) };
        return { data: { user: { id: user.id, email: user.email } }, error: null };
      },
      signOut: async () => {
        session.set(null);
        return { error: null };
      },
    };

    return {
      auth,
      from: (table: string) => {
        if (table !== "tasks") throw new Error(`Unbekannte Tabelle ${table}`);
        return new Query(this, session.get());
      },
    } as unknown as SupabaseClient;
  }
}

/** Abfrage auf tasks. Wie unter RLS: nur Zeilen von `uid`, ohne Session gar keine. */
class Query implements PromiseLike<Result> {
  private action: "select" | "insert" | "update" | "delete" = "select";
  private payload: Record<string, unknown> = {};
  private filters: ((row: Row) => boolean)[] = [];
  private sort: { column: string; ascending: boolean } | null = null;
  private columns: string[] | null = null;
  private mode: "many" | "single" | "maybeSingle" = "many";

  constructor(
    private db: FakeSupabase,
    private uid: string | null,
  ) {}

  select(columns: string) {
    this.columns = columns.split(",").map((c) => c.trim());
    return this;
  }
  insert(row: Record<string, unknown>) {
    this.action = "insert";
    this.payload = row;
    return this;
  }
  update(changes: Record<string, unknown>) {
    this.action = "update";
    this.payload = changes;
    return this;
  }
  delete() {
    this.action = "delete";
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }
  is(column: string, value: null) {
    this.filters.push((row) => row[column] === value);
    return this;
  }
  not(column: string, operator: "is", value: null) {
    this.filters.push((row) => row[column] !== value);
    return this;
  }
  order(column: string, { ascending }: { ascending: boolean }) {
    this.sort = { column, ascending };
    return this;
  }
  single() {
    this.mode = "single";
    return this;
  }
  maybeSingle() {
    this.mode = "maybeSingle";
    return this;
  }

  then<A = Result, B = never>(
    onFulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve(this.run()).then(onFulfilled, onRejected);
  }

  private visible(row: Row) {
    const allowed = !this.db.rls || (this.uid !== null && row.user_id === this.uid);
    return allowed && this.filters.every((f) => f(row));
  }

  private run(): Result {
    if (this.db.failNextQuery) {
      this.db.failNextQuery = false;
      return { data: null, error: { message: "Verbindung verloren", code: "08006" } };
    }

    let rows: Row[];
    if (this.action === "insert") {
      // RLS „with check“: nur Zeilen für sich selbst
      if (this.db.rls && (this.uid === null || this.payload.user_id !== this.uid)) {
        return { data: null, error: { message: "new row violates row-level security policy", code: "42501" } };
      }
      const row = { id: crypto.randomUUID(), completed_at: null, created_at: postgresNow(), ...this.payload } as unknown as Row;
      this.db.tasks.push(row);
      rows = [row];
    } else if (this.action === "update") {
      rows = this.db.tasks.filter((r) => this.visible(r));
      rows.forEach((r) => Object.assign(r, this.payload));
    } else if (this.action === "delete") {
      rows = this.db.tasks.filter((r) => this.visible(r));
      this.db.tasks = this.db.tasks.filter((r) => !rows.includes(r));
    } else {
      rows = this.db.tasks.filter((r) => this.visible(r));
    }

    if (this.sort) {
      const { column, ascending } = this.sort;
      rows = [...rows].sort((a, b) => String(a[column]).localeCompare(String(b[column])) * (ascending ? 1 : -1));
    }
    const shaped = rows.map((r) =>
      this.columns ? Object.fromEntries(this.columns.map((c) => [c, r[c] ?? null])) : { ...r },
    );

    if (this.mode === "many") return { data: shaped, error: null };
    if (shaped.length > 1) return { data: null, error: { message: "mehrere Zeilen", code: "PGRST116" } };
    if (shaped.length === 0) {
      return this.mode === "single"
        ? { data: null, error: { message: "keine Zeile", code: "PGRST116" } }
        : { data: null, error: null };
    }
    return { data: shaped[0], error: null };
  }
}
