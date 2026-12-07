import { describe, expect, it } from "vitest";
import { daysBetween, isValidDate } from "./dates";
import { prioritize, priorityOf, urgency } from "./prioritize";

const TODAY = "2026-11-23";

function task(title: string, importance: number, dueDate: string | null, createdAt = "2026-11-01T10:00:00Z") {
  return { title, importance, dueDate, createdAt };
}

// Beispiel aus requirements.md, Kapitel 7
const example = [
  task("Pflanzen umtopfen", 1, "2026-12-23"), // in 30 Tagen
  task("Buch lesen", 7, null),
  task("Wäsche waschen", 3, "2026-11-23"), // heute
  task("Steuererklärung", 10, null),
  task("Abgabe Übungsblatt", 6, "2026-11-24"), // morgen
  task("Prüfung lernen", 9, "2026-11-26"), // in 3 Tagen
];

describe("urgency", () => {
  it("ist 1 ohne Frist", () => {
    expect(urgency(null, TODAY)).toBe(1);
  });

  it("ist 10 bei Frist heute oder überfällig", () => {
    expect(urgency("2026-11-23", TODAY)).toBe(10);
    expect(urgency("2026-11-01", TODAY)).toBe(10);
  });

  it("ist 10 − Tage bis zur Frist, mindestens 1", () => {
    expect(urgency("2026-11-24", TODAY)).toBe(9);
    expect(urgency("2026-12-02", TODAY)).toBe(1); // 9 Tage
    expect(urgency("2026-12-23", TODAY)).toBe(1); // 30 Tage
  });
});

describe("prioritize", () => {
  it("liefert die Reihenfolge und Scores aus requirements.md, Kapitel 7", () => {
    const result = prioritize(example, TODAY);
    expect(result.map((t) => [t.title, t.urgency, t.score])).toEqual([
      ["Prüfung lernen", 7, 8.2],
      ["Abgabe Übungsblatt", 9, 7.2],
      ["Steuererklärung", 1, 6.4],
      ["Wäsche waschen", 10, 5.8],
      ["Buch lesen", 1, 4.6],
      ["Pflanzen umtopfen", 1, 1.0],
    ]);
  });

  it("Demo-Schritt 4: Buch lesen mit Frist gestern steht auf Platz 1 (Gleichstand, frühere Frist gewinnt)", () => {
    const changed = example.map((t) => (t.title === "Buch lesen" ? { ...t, dueDate: "2026-11-22" } : t));
    const result = prioritize(changed, TODAY);
    expect(result[0]).toMatchObject({ title: "Buch lesen", score: 8.2, overdue: true });
    expect(result[1]).toMatchObject({ title: "Prüfung lernen", score: 8.2, overdue: false });
  });

  it("stellt bei gleichem Score und gleicher Frist die ältere Aufgabe nach oben", () => {
    const result = prioritize(
      [task("neu", 5, null, "2026-11-20T10:00:00Z"), task("alt", 5, null, "2026-11-10T10:00:00Z")],
      TODAY,
    );
    expect(result.map((t) => t.title)).toEqual(["alt", "neu"]);
  });

  it("stellt bei gleichem Score Aufgaben ohne Frist hinter Aufgaben mit Frist", () => {
    // Wichtigkeit 5 ohne Frist: 6×5 + 4×1 = 34; Wichtigkeit 5 in 20 Tagen: 6×5 + 4×1 = 34
    const result = prioritize([task("ohne Frist", 5, null), task("mit Frist", 5, "2026-12-13")], TODAY);
    expect(result.map((t) => t.title)).toEqual(["mit Frist", "ohne Frist"]);
  });

  it("vergleicht ohne Rundungsfehler (0,6 × 6 + 0,4 × 4 = 5,2)", () => {
    // Wichtigkeit 6, D = 4 (Frist in 6 Tagen) gegen Wichtigkeit 2, D = 10 (heute): beide 5,2
    const result = prioritize([task("heute", 2, TODAY), task("in 6 Tagen", 6, "2026-11-29")], TODAY);
    expect(result.map((t) => t.score)).toEqual([5.2, 5.2]);
    expect(result.map((t) => t.title)).toEqual(["heute", "in 6 Tagen"]);
  });

  it("verändert die Eingabe nicht", () => {
    const input = [...example];
    prioritize(input, TODAY);
    expect(input).toEqual(example);
  });
});

describe("priorityOf", () => {
  it("markiert nur Fristen vor heute als überfällig", () => {
    expect(priorityOf(task("x", 5, "2026-11-22"), TODAY).overdue).toBe(true);
    expect(priorityOf(task("x", 5, TODAY), TODAY).overdue).toBe(false);
    expect(priorityOf(task("x", 5, null), TODAY).overdue).toBe(false);
  });
});

describe("dates", () => {
  it("zählt Kalendertage auch über die Zeitumstellung hinweg korrekt", () => {
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2); // Sommerzeit ab 29.03.
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2); // Winterzeit ab 25.10.
    expect(daysBetween("2026-11-23", "2026-11-22")).toBe(-1);
  });

  it("erkennt ungültige Daten", () => {
    expect(isValidDate("2026-11-23")).toBe(true);
    expect(isValidDate("2028-02-29")).toBe(true);
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("23.11.2026")).toBe(false);
    expect(isValidDate("2026-1-5")).toBe(false);
  });
});
