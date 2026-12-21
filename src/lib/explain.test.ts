import { describe, expect, it } from "vitest";
import { explain } from "./explain";

const TODAY = "2026-12-07";
const base = {
  importance: 8,
  timeSensitivity: "normal" as const,
  createdAt: "2026-12-01T10:00:00.000Z",
  dueDate: "2026-12-12",
  urgency: 5,
  daysLeft: 5,
  remainingDays: 0,
  bufferDays: 5,
};

describe("explain", () => {
  it("nennt Frist und Wichtigkeit", () => {
    expect(explain(base, TODAY)).toBe("Frist in 5 Tagen · Wichtigkeit 8");
    expect(explain({ ...base, daysLeft: 1 }, TODAY)).toBe("Frist morgen · Wichtigkeit 8");
    expect(explain({ ...base, daysLeft: 0 }, TODAY)).toBe("heute fällig · Wichtigkeit 8");
    expect(explain({ ...base, daysLeft: -1 }, TODAY)).toBe("überfällig seit 1 Tag · Wichtigkeit 8");
  });

  it("zeigt den Puffer, wenn ein Aufwand angegeben ist", () => {
    expect(explain({ ...base, remainingDays: 1.5, bufferDays: 3.5 }, TODAY)).toBe(
      "Frist in 5 Tagen, noch 1,5 Tage Arbeit: 3,5 Tage Puffer · Wichtigkeit 8",
    );
    expect(explain({ ...base, daysLeft: 2, remainingDays: 3, bufferDays: -1 }, TODAY)).toBe(
      "Frist in 2 Tagen, noch 3 Tage Arbeit: wird knapp · Wichtigkeit 8",
    );
  });

  it("erklärt Aufgaben ohne Frist und mit Zeitempfindlichkeit", () => {
    const noDeadline = { ...base, dueDate: null, daysLeft: null, bufferDays: null };
    expect(explain(noDeadline, TODAY)).toBe("keine Frist · Wichtigkeit 8");
    expect(explain({ ...noDeadline, timeSensitivity: "high" }, TODAY)).toBe(
      "keine Frist, seit 6 Tagen offen, zeitkritisch · Wichtigkeit 8",
    );
    expect(explain({ ...base, timeSensitivity: "low", urgency: 1 }, TODAY)).toBe(
      "Frist in 5 Tagen · Wichtigkeit 8 · kann noch warten",
    );
  });
});

// Phase 4: ergänzte Grenzfälle
describe("explain – Einzahl, heute angelegt, ohne Puffer", () => {
  it("schreibt „1 Tag“ in der Einzahl", () => {
    expect(explain({ ...base, daysLeft: 2, remainingDays: 1, bufferDays: 1 }, TODAY)).toBe(
      "Frist in 2 Tagen, noch 1 Tag Arbeit: 1 Tag Puffer · Wichtigkeit 8",
    );
  });

  it("zeitkritisch ohne Frist, heute angelegt", () => {
    const noDeadline = { ...base, dueDate: null, daysLeft: null, bufferDays: null, timeSensitivity: "high" as const };
    expect(explain({ ...noDeadline, createdAt: "2026-12-07T08:00:00Z" }, TODAY)).toBe(
      "keine Frist, zeitkritisch · Wichtigkeit 8",
    );
  });

  it("kommt mit fehlenden Feldern aus der erledigten Liste zurecht", () => {
    const minimal = { importance: 8, timeSensitivity: "normal" as const, createdAt: base.createdAt, dueDate: null };
    expect(explain(minimal, TODAY)).toBe("keine Frist · Wichtigkeit 8");
    expect(explain({ ...base, remainingDays: undefined, bufferDays: undefined }, TODAY)).toBe(
      "Frist in 5 Tagen · Wichtigkeit 8",
    );
  });

  it("sagt bei niedriger Zeitempfindlichkeit nicht „kann noch warten“, wenn die Frist heute ist", () => {
    expect(explain({ ...base, timeSensitivity: "low", daysLeft: 0 }, TODAY)).toBe("heute fällig · Wichtigkeit 8");
  });

  it("widerspricht sich nicht: „wird knapp“ und „kann noch warten“ nie zusammen (Review R14)", () => {
    // Bachelorarbeit: 14 Tage Arbeit, 10 Tage Zeit, Dringlichkeit 10
    const thesis = { ...base, timeSensitivity: "low" as const, urgency: 10, daysLeft: 10, remainingDays: 14, bufferDays: -4 };
    expect(explain(thesis, TODAY)).toBe("Frist in 10 Tagen, noch 14 Tage Arbeit: wird knapp · Wichtigkeit 8");
    expect(explain({ ...base, timeSensitivity: "low", urgency: 8, daysLeft: 1, bufferDays: 1 }, TODAY)).toBe(
      "Frist morgen · Wichtigkeit 8",
    );
  });
});
