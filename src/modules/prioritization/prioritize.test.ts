import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isValidDate, makeDate, weekdayOf } from "./dates";
import { prioritize, priorityOf, urgencyOf, type PrioritizableTask } from "./prioritize";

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

describe("prioritize – Beispiel aus Kapitel 7.2", () => {
  it("bringt viel Arbeit kurz vor der Frist nach oben und lässt Haushalt mit jedem Tag steigen", () => {
    const today = "2026-12-07";
    const in5 = "2026-12-12";
    const tasks = [
      { title: "Küche putzen", importance: 4, dueDate: null, createdAt: "2026-12-03T09:00:00Z", effort: "small" as const, timeSensitivity: "high" as const },
      { title: "Mail an Professorin", importance: 7, dueDate: in5, createdAt: "2026-12-01T09:00:00Z", effort: "small" as const },
      { title: "Prüfung lernen", importance: 9, dueDate: in5, createdAt: "2026-12-01T09:00:00Z", effort: "multi_day" as const, timeSensitivity: "low" as const },
      { title: "Projektbericht schreiben", importance: 8, dueDate: in5, createdAt: "2026-12-01T09:00:00Z", effort: "multi_day" as const },
    ];
    expect(prioritize(tasks, today).map((t) => [t.title, t.urgency, t.score])).toEqual([
      ["Projektbericht schreiben", 8, 8],
      ["Prüfung lernen", 6, 7.8],
      ["Mail an Professorin", 5, 6.2],
      ["Küche putzen", 5, 4.4],
    ]);
    // Halbe Prüfung gelernt: Puffer 3,5 Tage, Dringlichkeit 3
    const halfDone = prioritize([{ ...tasks[2], progress: 50 }], today)[0];
    expect([halfDone.urgency, halfDone.score]).toEqual([3, 6.6]);
  });
});

describe("urgencyOf – Regel aus Phase 1 (ohne Aufwand, Zeitempfindlichkeit normal)", () => {
  it("ist 1 ohne Frist", () => {
    expect(urgencyOf(task("x", 5, null), TODAY)).toBe(1);
  });

  it("ist 10 bei Frist heute oder überfällig", () => {
    expect(urgencyOf(task("x", 5, "2026-11-23"), TODAY)).toBe(10);
    expect(urgencyOf(task("x", 5, "2026-11-01"), TODAY)).toBe(10);
  });

  it("ist 10 − Tage bis zur Frist, mindestens 1", () => {
    expect(urgencyOf(task("x", 5, "2026-11-24"), TODAY)).toBe(9);
    expect(urgencyOf(task("x", 5, "2026-12-02"), TODAY)).toBe(1); // 9 Tage
    expect(urgencyOf(task("x", 5, "2026-12-23"), TODAY)).toBe(1); // 30 Tage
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

describe("urgencyOf – Aufwand und Fortschritt (Kapitel 7.2)", () => {
  const in5 = "2026-11-28";
  const u = (extra: Partial<PrioritizableTask>, dueDate: string | null = in5) =>
    urgencyOf({ ...task("x", 5, dueDate), ...extra }, TODAY);

  it("rechnet mit dem Puffer: Tage bis zur Frist minus Restaufwand", () => {
    expect(u({})).toBe(5);
    expect(u({ effort: "small" })).toBe(5); // unter 1 Stunde zählt nicht
    expect(u({ effort: "half_day" })).toBe(6); // Puffer 4,5 → 5,5 → aufgerundet
    expect(u({ effort: "day" })).toBe(6);
    expect(u({ effort: "multi_day" })).toBe(8); // Puffer 2
  });

  it("zieht den Fortschritt vom Aufwand ab", () => {
    expect(u({ effort: "multi_day", progress: 50 })).toBe(7); // Rest 1,5, Puffer 3,5 → 6,5 → 7
    expect(u({ effort: "multi_day", progress: 100 })).toBe(5);
    expect(u({ effort: "half_day", progress: 30 })).toBe(5); // Rest 0,35, Puffer 4,65 → 5,35
  });

  it("Bachelorarbeit (mehrere Wochen, niedrig): ruhig, bis die Zeit für die Restarbeit knapp wird", () => {
    const thesis = (daysLeft: number, progress = 0) =>
      urgencyOf(
        { ...task("Bachelorarbeit", 10, addDays(TODAY, daysLeft)), effort: "multi_week", timeSensitivity: "low", progress },
        TODAY,
      );
    expect([30, 21, 18, 16, 15, 14].map((d) => thesis(d))).toEqual([1, 1, 2, 6, 8, 10]);
    // zur Hälfte geschrieben: Rest 7 Tage, kritisch genau eine Woche vorher
    expect([14, 11, 9, 7].map((d) => thesis(d, 50))).toEqual([1, 2, 6, 10]);
  });

  it("ist 10, wenn der Restaufwand nicht mehr in die Zeit bis zur Frist passt", () => {
    expect(u({ effort: "multi_day" }, "2026-11-25")).toBe(10);
  });
});

describe("urgencyOf – Zeitempfindlichkeit (Kapitel 7.2)", () => {
  const u = (timeSensitivity: PrioritizableTask["timeSensitivity"], dueDate: string | null, createdAt?: string) =>
    urgencyOf({ ...task("x", 5, dueDate, createdAt), timeSensitivity }, TODAY);

  it("niedrig: bleibt lange bei 1 und steigt kurz vor der Frist steil an", () => {
    expect(u("low", "2026-11-28")).toBe(1); // 5 Tage
    expect(u("low", "2026-11-25")).toBe(6); // 2 Tage
    expect(u("low", "2026-11-24")).toBe(8); // morgen
  });

  it("hoch: steigt schon früh an", () => {
    expect(u("high", "2026-11-28")).toBe(8); // 10 − 2,5 = 7,5 → 8
    expect(u("high", "2026-12-03")).toBe(5); // 10 Tage
  });

  it("überfällig oder heute fällig ist immer 10", () => {
    expect(u("low", "2026-11-23")).toBe(10);
    expect(u("low", "2026-11-20")).toBe(10);
  });

  it("ohne Frist: hoch steigt pro Tag seit dem Anlegen um 1, sonst bleibt es bei 1", () => {
    expect(u("high", null, "2026-11-23T08:00:00Z")).toBe(1);
    expect(u("high", null, "2026-11-20T08:00:00Z")).toBe(4);
    expect(u("high", null, "2026-10-01T08:00:00Z")).toBe(10);
    expect(u("normal", null, "2026-10-01T08:00:00Z")).toBe(1);
    expect(u("low", null, "2026-10-01T08:00:00Z")).toBe(1);
  });
});

describe("priorityOf", () => {
  it("liefert Tage bis zur Frist, Restaufwand und Puffer für die Begründung", () => {
    const p = priorityOf({ ...task("x", 5, "2026-11-28"), effort: "multi_day", progress: 50 }, TODAY);
    expect(p).toMatchObject({ daysLeft: 5, remainingDays: 1.5, bufferDays: 3.5 });
    expect(priorityOf(task("x", 5, null), TODAY)).toMatchObject({ daysLeft: null, remainingDays: 0, bufferDays: null });
  });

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

// Phase 4: ergänzte Grenzfälle
describe("dates – Hilfsfunktionen", () => {
  it("addDays und weekdayOf über Monats- und Jahresgrenzen", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(weekdayOf("2026-12-07")).toBe(1); // Montag
    expect(weekdayOf("2026-12-13")).toBe(0); // Sonntag
  });

  it("makeDate prüft den Kalender und füllt mit Nullen auf", () => {
    expect(makeDate(2026, 3, 5)).toBe("2026-03-05");
    expect(makeDate(2027, 2, 29)).toBeNull();
    expect(makeDate(2026, 13, 1)).toBeNull();
  });

  it("wirft bei falschem Format statt still falsch zu rechnen", () => {
    expect(() => daysBetween("23.11.2026", "2026-11-24")).toThrow("Ungültiges Datum");
  });
});

describe("prioritize – Gleichstand bei Fristen", () => {
  it("stellt die frühere Frist vor die spätere, egal in welcher Reihenfolge sie kommen", () => {
    // beide Wichtigkeit 5, Frist in 10 bzw. 12 Tagen → beide D = 1, Score 3,4
    const a = task("später", 5, "2026-12-05");
    const b = task("früher", 5, "2026-12-03");
    expect(prioritize([a, b], TODAY).map((t) => t.title)).toEqual(["früher", "später"]);
    expect(prioritize([b, a], TODAY).map((t) => t.title)).toEqual(["früher", "später"]);
  });

  it("vergleicht createdAt als Zeitpunkt, auch bei gemischtem Format (+00:00 und Z)", () => {
    const result = prioritize(
      [task("neu", 5, null, "2026-11-20T10:00:00Z"), task("alt", 5, null, "2026-11-20T09:00:00.000000+00:00")],
      TODAY,
    );
    expect(result.map((t) => t.title)).toEqual(["alt", "neu"]);
  });

  it("ist bei leerer Liste leer", () => {
    expect(prioritize([], TODAY)).toEqual([]);
  });
});
