// Supabase-Clients für den Server: richtige Cookie-Einstellungen und kein Speichern beim Passwort-Check.

import type { CookieOptions } from "@supabase/ssr";
import { beforeEach, describe, expect, it, vi } from "vitest";

interface ServerClientOptions {
  cookieOptions: CookieOptions;
  cookies: {
    getAll: () => unknown;
    setAll: (cookies: { name: string; value: string; options: CookieOptions }[]) => void;
  };
}

const calls = vi.hoisted(() => ({ server: [] as unknown[][], plain: [] as unknown[][] }));
const jar = vi.hoisted(() => ({ getAll: vi.fn(() => [{ name: "a", value: "1" }]), set: vi.fn() }));

vi.mock("@supabase/ssr", () => ({ createServerClient: (...args: unknown[]) => (calls.server.push(args), {}) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: (...args: unknown[]) => (calls.plain.push(args), {}) }));
vi.mock("next/headers", () => ({ cookies: async () => jar }));

const { createStatelessClient, createSupabaseServerClient } = await import("./supabase");

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "pub");
  calls.server.length = 0;
  calls.plain.length = 0;
});

describe("createSupabaseServerClient", () => {
  it("setzt HttpOnly- und SameSite-Cookies und liest/schreibt die Cookies der Anfrage", async () => {
    await createSupabaseServerClient();
    const [url, key, options] = calls.server[0] as [string, string, ServerClientOptions];
    expect([url, key]).toEqual(["http://localhost:54321", "pub"]);
    expect(options.cookieOptions).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", secure: false });

    expect(options.cookies.getAll()).toEqual([{ name: "a", value: "1" }]);
    options.cookies.setAll([{ name: "sb", value: "x", options: { path: "/" } }]);
    expect(jar.set).toHaveBeenCalledWith("sb", "x", { path: "/" });
  });
});

describe("createStatelessClient", () => {
  it("speichert keine Session und erneuert nichts", () => {
    createStatelessClient();
    expect(calls.plain[0][2]).toEqual({ auth: { persistSession: false, autoRefreshToken: false } });
  });
});

it("setzt secure nur in Produktion", async () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  const { authCookieOptions } = await import("./cookies");
  expect(authCookieOptions.secure).toBe(true);
  vi.unstubAllEnvs();
});
