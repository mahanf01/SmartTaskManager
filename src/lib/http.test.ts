import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { apiError, handleErrors, json, noContent, parseJsonBody, validationError } from "./http";

const schema = z.strictObject({ name: z.string().min(1, "Name fehlt."), age: z.int().optional() });
const req = (body: string, contentType?: string) =>
  new Request("http://localhost/x", {
    method: "POST",
    body,
    headers: contentType ? { "Content-Type": contentType } : {},
  });

describe("Antworten", () => {
  it("setzen immer Cache-Control: private, no-store", async () => {
    expect(json({ a: 1 }).headers.get("Cache-Control")).toBe("private, no-store");
    expect(noContent().headers.get("Cache-Control")).toBe("private, no-store");
    expect(noContent().status).toBe(204);
  });

  it("apiError lässt fields weg, wenn es keine gibt", async () => {
    expect(await apiError(404, "NOT_FOUND", "weg").json()).toEqual({ error: { code: "NOT_FOUND", message: "weg" } });
  });
});

describe("validationError", () => {
  it("nimmt die erste Meldung pro Feld und nennt Fehler ohne Feld „body“", async () => {
    const result = z
      .object({ name: z.string().min(3, "zu kurz").regex(/^[a-z]+$/, "nur Kleinbuchstaben") })
      .refine(() => false, "ganz falsch")
      .safeParse({ name: "A" });
    const body = await validationError(result.error!).json();
    // Zod 4 führt refine() auch aus, wenn ein Feld schon ungültig ist (die AI hatte das anders erwartet)
    expect(body.error.fields).toEqual({ name: "zu kurz", body: "ganz falsch" });

    const whole = z.object({}).refine(() => false, "ganz falsch").safeParse({});
    expect((await validationError(whole.error!).json()).error.fields).toEqual({ body: "ganz falsch" });
  });
});

describe("parseJsonBody", () => {
  it("akzeptiert application/json auch mit charset und in Großbuchstaben", async () => {
    expect(await parseJsonBody(req('{"name":"a"}', "application/json; charset=utf-8"), schema)).toEqual({
      ok: true,
      data: { name: "a" },
    });
    expect((await parseJsonBody(req('{"name":"a"}', "Application/JSON"), schema)).ok).toBe(true);
  });

  it.each([undefined, "text/plain", "application/x-www-form-urlencoded", "multipart/form-data"])(
    "antwortet bei Content-Type %s mit 415 (CSRF-Schutz)",
    async (type) => {
      const result = await parseJsonBody(req('{"name":"a"}', type), schema);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.response.status).toBe(415);
    },
  );

  it("antwortet bei kaputtem JSON und bei Schemafehlern mit 400", async () => {
    const broken = await parseJsonBody(req("{", "application/json"), schema);
    expect(!broken.ok && (await broken.response.json()).error.message).toBe("Der Body ist kein gültiges JSON.");

    const invalid = await parseJsonBody(req('{"name":"","extra":1}', "application/json"), schema);
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      const body = await invalid.response.json();
      expect(invalid.response.status).toBe(400);
      expect(body.error.fields.name).toBe("Name fehlt.");
    }
  });
});

describe("handleErrors", () => {
  it("gibt die Antwort des Handlers weiter", async () => {
    expect((await handleErrors(async () => json({ ok: 1 }, 201))).status).toBe(201);
  });

  it("macht aus einer Ausnahme 500 ohne Details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await handleErrors(async () => {
      throw new Error("geheimes Detail");
    });
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("geheimes Detail");
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
