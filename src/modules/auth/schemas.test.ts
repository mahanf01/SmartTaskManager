import { describe, expect, it } from "vitest";
import { deleteAccountSchema } from "@/modules/account/schemas";
import { loginSchema, registerSchema } from "./schemas";

describe("registerSchema", () => {
  it("entfernt Leerzeichen um die E-Mail vor der Prüfung (Review R1)", () => {
    expect(registerSchema.parse({ email: "  anna@example.com ", password: "12345678" }).email).toBe(
      "anna@example.com",
    );
  });

  it("prüft Passwortlänge 8 bis 72 (Grenzwerte)", () => {
    const ok = (password: string) => registerSchema.safeParse({ email: "a@b.de", password }).success;
    expect([7, 8, 72, 73].map((n) => ok("x".repeat(n)))).toEqual([false, true, true, false]);
  });

  it("lehnt ungültige E-Mails, fehlende Felder und Zusatzfelder ab", () => {
    for (const body of [
      { email: "anna", password: "12345678" },
      { email: "", password: "12345678" },
      { email: "a@b.de" },
      { email: "a@b.de", password: "12345678", role: "admin" },
      { email: `${"a".repeat(250)}@b.de`, password: "12345678" },
    ]) {
      expect(registerSchema.safeParse(body).success).toBe(false);
    }
  });
});

describe("loginSchema", () => {
  it("hat keine Mindestlänge, damit nichts über Passwortregeln verraten wird", () => {
    expect(loginSchema.safeParse({ email: "a@b.de", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "a@b.de", password: "" }).success).toBe(false);
  });
});

describe("deleteAccountSchema", () => {
  it("verlangt ein Passwort als Text", () => {
    expect(deleteAccountSchema.safeParse({ password: "x" }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ password: "" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ password: 123 }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({}).success).toBe(false);
  });
});
