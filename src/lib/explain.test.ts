import { describe, expect, it } from "vitest";
import { explain } from "./explain";

const TODAY = "2026-12-07";
const base = {
  importance: 8,
  timeSensitivity: "normal" as const,
  createdAt: "2026-12-01T10:00:00.000Z",
  dueDate: "2026-12-12",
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
    expect(explain({ ...base, timeSensitivity: "low" }, TODAY)).toBe(
      "Frist in 5 Tagen · Wichtigkeit 8 · kann noch warten",
    );
  });
});
