import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { authErrorResponse } from "./responses";
import { login, logout, register, verifyPassword } from "./service";

const creds = { email: "anna@example.com", password: "geheim123" };
const user = { id: "u1", email: "anna@example.com" };

function client(result: unknown) {
  return {
    auth: {
      signUp: vi.fn().mockResolvedValue(result),
      signInWithPassword: vi.fn().mockResolvedValue(result),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
  } as unknown as SupabaseClient & { auth: { signOut: ReturnType<typeof vi.fn> } };
}

const failing = (code: string | undefined, status = 400) => client({ data: {}, error: { code, status } });

describe("Fehler von Supabase Auth", () => {
  it.each([
    ["user_already_exists", 422, "email_taken"],
    ["email_exists", 422, "email_taken"],
    ["invalid_credentials", 400, "invalid_credentials"],
    ["weak_password", 422, "weak_password"],
    ["over_request_rate_limit", 429, "rate_limited"],
    ["over_email_send_rate_limit", 400, "rate_limited"],
    [undefined, 429, "rate_limited"],
    ["unexpected_failure", 500, "unknown"],
    [undefined, 0, "unknown"], // Netzwerkfehler
  ])("Code %s / Status %i → %s", async (code, status, reason) => {
    expect(await login(failing(code, status), creds)).toEqual({ ok: false, reason });
  });
});

describe("register", () => {
  it("liefert id und E-Mail", async () => {
    expect(await register(client({ data: { user, session: {} }, error: null }), creds)).toEqual({ ok: true, user });
  });

  it("ist ein Fehler, wenn Supabase keine Session liefert (E-Mail-Bestätigung noch aktiv)", async () => {
    expect(await register(client({ data: { user, session: null }, error: null }), creds)).toEqual({
      ok: false,
      reason: "unknown",
    });
  });

  it("nimmt die eingegebene E-Mail, falls Supabase keine liefert", async () => {
    const result = await register(client({ data: { user: { id: "u1" }, session: {} }, error: null }), creds);
    expect(result).toEqual({ ok: true, user: { id: "u1", email: creds.email } });
  });
});

describe("verifyPassword", () => {
  it("beendet die zusätzliche Session nach erfolgreicher Prüfung sofort wieder (nur lokal)", async () => {
    const c = client({ data: { user }, error: null });
    expect((await verifyPassword(c, creds)).ok).toBe(true);
    expect(c.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("ruft bei falschem Passwort kein signOut auf", async () => {
    const c = failing("invalid_credentials");
    expect((await verifyPassword(c, creds)).ok).toBe(false);
    expect(c.auth.signOut).not.toHaveBeenCalled();
  });
});

it("logout ruft signOut auf", async () => {
  const c = client({});
  await logout(c);
  expect(c.auth.signOut).toHaveBeenCalledOnce();
});

describe("authErrorResponse", () => {
  it.each([
    ["email_taken", 409, "EMAIL_TAKEN"],
    ["invalid_credentials", 401, "INVALID_CREDENTIALS"],
    ["weak_password", 400, "VALIDATION_ERROR"],
    ["rate_limited", 429, "RATE_LIMITED"],
    ["unknown", 500, "INTERNAL_ERROR"],
  ] as const)("%s → %i %s", async (reason, status, code) => {
    const response = authErrorResponse(reason);
    expect(response.status).toBe(status);
    expect((await response.json()).error.code).toBe(code);
  });
});
