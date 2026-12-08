import { describe, expect, it } from "vitest";
import { createTaskSchema, listTasksQuerySchema, taskIdSchema, updateTaskSchema } from "./schemas";

describe("createTaskSchema", () => {
  it("braucht nur einen Titel und trimmt ihn", () => {
    expect(createTaskSchema.parse({ title: "  Wäsche  " })).toEqual({ title: "Wäsche" });
  });

  it("lehnt leere Titel, Wichtigkeit außerhalb 1–10 und unbekannte Felder ab", () => {
    expect(createTaskSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: "x", importance: 11 }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: "x", importance: 2.5 }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: "x", userId: "fremd" }).success).toBe(false);
  });

  it("lehnt ungültige Daten ab", () => {
    expect(createTaskSchema.safeParse({ title: "x", dueDate: "2026-02-30" }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: "x", dueDate: null }).success).toBe(true);
  });
});

describe("updateTaskSchema", () => {
  it("lehnt einen leeren Body und null außer bei dueDate ab", () => {
    expect(updateTaskSchema.safeParse({}).success).toBe(false);
    expect(updateTaskSchema.safeParse({ title: null }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ completed: null }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ dueDate: null }).success).toBe(true);
  });
});

describe("Aufwand, Fortschritt, Zeitempfindlichkeit", () => {
  it("akzeptiert gültige Werte und effort null", () => {
    expect(
      createTaskSchema.safeParse({ title: "x", effort: "multi_day", progress: 30, timeSensitivity: "high" }).success,
    ).toBe(true);
    expect(updateTaskSchema.safeParse({ effort: null }).success).toBe(true);
  });

  it("lehnt unbekannte Stufen und Fortschritt außerhalb der Zehnerschritte ab", () => {
    expect(createTaskSchema.safeParse({ title: "x", effort: "week" }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ progress: 35 }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ progress: 110 }).success).toBe(false);
    expect(updateTaskSchema.safeParse({ timeSensitivity: null }).success).toBe(false);
  });
});

describe("listTasksQuerySchema", () => {
  it("verlangt today bei der offenen Liste, auch wenn status fehlt", () => {
    expect(listTasksQuerySchema.safeParse({}).success).toBe(false);
    expect(listTasksQuerySchema.parse({ today: "2026-11-23" })).toEqual({ status: "open", today: "2026-11-23" });
    expect(listTasksQuerySchema.parse({ status: "done" })).toEqual({ status: "done" });
    expect(listTasksQuerySchema.safeParse({ status: "alle" }).success).toBe(false);
  });
});

describe("taskIdSchema", () => {
  it("akzeptiert nur UUIDs", () => {
    expect(taskIdSchema.safeParse("3f0c2a4e-8b1d-4c6e-9a7f-2d5b1e8c9a10").success).toBe(true);
    expect(taskIdSchema.safeParse("1 or 1=1").success).toBe(false);
  });
});
