// Proxy (läuft vor jeder Seite): Weiterleitungen und erneuerte Session-Cookies.

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const supabase = vi.hoisted(() => ({ user: null as null | { id: string }, refresh: false }));

vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, options: { cookies: { setAll: (c: unknown, h: unknown) => void } }) => ({
    auth: {
      getUser: async () => {
        // Supabase erneuert ein abgelaufenes Token und schreibt es über setAll in die Cookies
        if (supabase.refresh) {
          options.cookies.setAll(
            [{ name: "sb-token", value: "neu", options: { httpOnly: true, path: "/" } }],
            { "Cache-Control": "private, no-store" },
          );
        }
        return { data: { user: supabase.user } };
      },
    },
  }),
}));

const { proxy, config } = await import("./proxy");

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "pub");
  supabase.user = null;
  supabase.refresh = false;
});

const visit = (path: string) => proxy(new NextRequest(`http://localhost${path}`));
const target = (response: Response) => response.headers.get("location");

describe("ohne Anmeldung", () => {
  it.each(["/tasks", "/tasks/done", "/account", "/"])("leitet %s zum Login", async (path) => {
    const response = await visit(path);
    expect(response.status).toBe(307);
    expect(target(response)).toBe("http://localhost/login");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it.each(["/login", "/register", "/tasksliste"])("lässt %s durch", async (path) => {
    expect(target(await visit(path))).toBeNull();
  });
});

describe("angemeldet", () => {
  beforeEach(() => {
    supabase.user = { id: "u1" };
  });

  it.each(["/", "/login", "/register"])("leitet %s zur Aufgabenliste", async (path) => {
    expect(target(await visit(path))).toBe("http://localhost/tasks");
  });

  it.each(["/tasks", "/account"])("lässt %s durch", async (path) => {
    expect(target(await visit(path))).toBeNull();
  });

  it("gibt erneuerte Session-Cookies weiter, auch bei einer Weiterleitung", async () => {
    supabase.refresh = true;
    const page = await visit("/tasks");
    expect(page.headers.get("set-cookie")).toContain("sb-token=neu");
    expect(page.headers.get("Cache-Control")).toBe("private, no-store");

    const redirect = await visit("/login");
    expect(target(redirect)).toBe("http://localhost/tasks");
    expect(redirect.headers.get("set-cookie")).toContain("sb-token=neu");
  });
});

it("läuft nicht vor der API und statischen Dateien", () => {
  const pattern = new RegExp(`^${config.matcher[0]}$`);
  expect(["/tasks", "/login", "/"].every((p) => pattern.test(p))).toBe(true);
  expect(["/api/tasks", "/_next/static/a.js", "/favicon.ico"].some((p) => pattern.test(p))).toBe(false);
});
