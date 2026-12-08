import { describe, expect, it } from "vitest";
import type { LabeledExample } from "./examples";
import { leaveOneOut, suggestFromNeighbors } from "./neighbors";

const examples: LabeledExample[] = [
  { text: "Küche putzen", importance: 4, effort: "small", timeSensitivity: "high" },
  { text: "Bad putzen", importance: 2, effort: "small", timeSensitivity: "high" },
  { text: "Prüfung lernen", importance: 9, effort: "multi_day", timeSensitivity: "low" },
];
// Einfache, auf Länge 1 normierte Vektoren: Putzen zeigt nach x, Lernen nach y
const vectors = [
  [1, 0],
  [0.8, 0.6],
  [0, 1],
];

describe("suggestFromNeighbors", () => {
  it("übernimmt die Werte der ähnlichsten Beispiele, gewichtet nach Ähnlichkeit", () => {
    const s = suggestFromNeighbors([1, 0], { vectors, examples });
    // Gewichte 1 und 0,8⁴ = 0,41; „Prüfung lernen“ hat Ähnlichkeit 0 und zählt nicht
    expect(s).toEqual({
      importance: 3, // (4 × 1 + 2 × 0,41) / 1,41 = 3,4
      effort: "small",
      timeSensitivity: "high",
      similarTo: ["Küche putzen", "Bad putzen"],
      source: "examples",
    });
  });

  it("entscheidet bei Stufen per gewichteter Mehrheit", () => {
    const s = suggestFromNeighbors([0.6, 0.8], { vectors, examples });
    // Ähnlichkeiten: Küche 0,6, Bad 0,96, Prüfung 0,8 → Gewichte 0,13 / 0,85 / 0,41
    expect(s?.effort).toBe("small"); // 0,98 gegen 0,41
    expect(s?.similarTo).toEqual(["Bad putzen", "Prüfung lernen"]);
  });

  it("macht keinen Vorschlag, wenn nichts ähnlich genug ist", () => {
    expect(suggestFromNeighbors([0.3, -0.95], { vectors, examples })).toBeNull();
  });

  describe("eigene erledigte Aufgaben", () => {
    // eigene Bewertung weicht bewusst von den allgemeinen Beispielen ab
    const personal = {
      vectors: [[0.98, 0.199], [0, -1]],
      examples: [
        { text: "Küche putzen (WG)", importance: 7, effort: "half_day" as const, timeSensitivity: "high" as const },
        { text: "Steuer", importance: 9, effort: "day" as const, timeSensitivity: "low" as const },
      ],
    };

    it("haben Vorrang, wenn eine praktisch dieselbe Aufgabe ist", () => {
      const s = suggestFromNeighbors([1, 0], { vectors, examples }, personal);
      expect(s).toMatchObject({ importance: 7, effort: "half_day", source: "personal", similarTo: ["Küche putzen (WG)"] });
    });

    it("zählen nicht, wenn sie nur entfernt ähnlich sind", () => {
      // Ähnlichkeit zu „Küche putzen (WG)“ nur ca. 0,7
      const s = suggestFromNeighbors([0.6, 0.8], { vectors, examples }, personal);
      expect(s?.source).toBe("examples");
    });
  });

  describe("leaveOneOut", () => {
    it("vergleicht jede eigene Aufgabe mit dem Vorschlag ohne sie selbst", () => {
      const personal = {
        vectors: [[1, 0], [0.99, 0.141], [0, 1]],
        examples: [
          { text: "Küche putzen", importance: 6, effort: "small" as const, timeSensitivity: "high" as const },
          { text: "Küche putzen gründlich", importance: 6, effort: "half_day" as const, timeSensitivity: "high" as const },
          { text: "Lernen", importance: 9, effort: "multi_day" as const, timeSensitivity: "low" as const },
        ],
      };
      const withOwn = leaveOneOut({ vectors, examples }, personal);
      expect(withOwn).toMatchObject({ count: 3, fromPersonal: 2 });
      expect(withOwn.importanceWithinOne).toBeCloseTo(1); // 6↔6 über eigene, Lernen 9↔9 über Beispiele
      const generalOnly = leaveOneOut({ vectors, examples }, personal, false);
      expect(generalOnly.fromPersonal).toBe(0);
      expect(generalOnly.importanceWithinOne).toBeCloseTo(1 / 3); // Küche: Beispiele sagen 3–4 statt 6
    });
  });
});
