import { describe, expect, it } from "vitest";
import type { LabeledExample } from "./examples";
import { suggestFromNeighbors } from "./neighbors";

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
    const s = suggestFromNeighbors([1, 0], vectors, examples);
    // Gewichte 1 und 0,8⁴ = 0,41; „Prüfung lernen“ hat Ähnlichkeit 0 und zählt nicht
    expect(s).toEqual({
      importance: 3, // (4 × 1 + 2 × 0,41) / 1,41 = 3,4
      effort: "small",
      timeSensitivity: "high",
      similarTo: ["Küche putzen", "Bad putzen"],
    });
  });

  it("entscheidet bei Stufen per gewichteter Mehrheit", () => {
    const s = suggestFromNeighbors([0.6, 0.8], vectors, examples);
    // Ähnlichkeiten: Küche 0,6, Bad 0,96, Prüfung 0,8 → Gewichte 0,13 / 0,85 / 0,41
    expect(s?.effort).toBe("small"); // 0,98 gegen 0,41
    expect(s?.similarTo).toEqual(["Bad putzen", "Prüfung lernen"]);
  });

  it("macht keinen Vorschlag, wenn nichts ähnlich genug ist", () => {
    expect(suggestFromNeighbors([0.3, -0.95], vectors, examples)).toBeNull();
  });
});
