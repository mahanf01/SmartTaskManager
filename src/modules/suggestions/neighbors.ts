// Vorschlag aus den ähnlichsten Beispielen (k-nächste Nachbarn).
// Reine Funktionen: bekommen fertige Vektoren, das Modell selbst steckt in model.ts.

import type { Effort, TimeSensitivity } from "@/modules/prioritization/prioritize";
import type { LabeledExample } from "./examples";

export interface Suggestion {
  importance: number;
  effort: Effort;
  timeSensitivity: TimeSensitivity;
  /** die ähnlichsten Beispiele, für die Anzeige „ähnlich wie …“ */
  similarTo: string[];
  /** personal: aus eigenen erledigten Aufgaben, examples: aus den allgemeinen Beispielen */
  source: "personal" | "examples";
}

/** Vektoren zusammen mit den bewerteten Texten, zu denen sie gehören (gleiche Reihenfolge). */
export interface ExampleSet {
  vectors: readonly ArrayLike<number>[];
  examples: readonly LabeledExample[];
}

/** Unter dieser Ähnlichkeit ist kein allgemeines Beispiel nah genug für einen Vorschlag. */
export const MIN_SIMILARITY = 0.35;
/**
 * Ab dieser Ähnlichkeit gilt eine eigene erledigte Aufgabe als „praktisch dieselbe Aufgabe“
 * (gemessen: „Übungsblatt Mathe 4/5“ 0,91, „Küche putzen/sauber machen“ 0,87,
 * dagegen „Stromrechnung überweisen/Elektrogeräte entsorgen“ 0,66). Darunter zählen eigene
 * Aufgaben nicht, damit thematisch nur verwandte Einträge nichts verschlechtern (ai-usage.md).
 */
export const PERSONAL_MIN_SIMILARITY = 0.75;
const K = 5;
const WEIGHT_POWER = 4;

interface Neighbor {
  example: LabeledExample;
  sim: number;
}

/** Kosinus-Ähnlichkeit; die Vektoren des Modells sind schon auf Länge 1 normiert. */
function similarity(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function nearest(query: ArrayLike<number>, set: ExampleSet, minSimilarity: number): Neighbor[] {
  return set.examples
    .map((example, i) => ({ example, sim: similarity(query, set.vectors[i]) }))
    .sort((a, b) => b.sim - a.sim)
    .slice(0, K)
    .filter((n) => n.sim >= minSimilarity && n.sim > 0);
}

function vote<T extends string>(entries: { value: T; weight: number }[]): T {
  const totals = new Map<T, number>();
  for (const { value, weight } of entries) totals.set(value, (totals.get(value) ?? 0) + weight);
  return [...totals.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * Gewichtet die Nachbarn mit der 4. Potenz ihrer Ähnlichkeit: sehr ähnliche Beispiele zählen
 * deutlich mehr als entfernte. K und Potenz sind mit scripts/evaluate-suggestions.mts
 * ausgewählt (ai-usage.md, Phase 3b).
 */
function combine(neighbors: Neighbor[], source: Suggestion["source"]): Suggestion {
  const weighted = neighbors.map((n) => ({ ...n, weight: n.sim ** WEIGHT_POWER }));
  const totalWeight = weighted.reduce((sum, n) => sum + n.weight, 0);
  const importance = weighted.reduce((sum, n) => sum + n.example.importance * n.weight, 0) / totalWeight;

  return {
    importance: Math.min(10, Math.max(1, Math.round(importance))),
    effort: vote(weighted.map((n) => ({ value: n.example.effort, weight: n.weight }))),
    timeSensitivity: vote(weighted.map((n) => ({ value: n.example.timeSensitivity, weight: n.weight }))),
    similarTo: neighbors.slice(0, 2).map((n) => n.example.text),
    source,
  };
}

/**
 * Vorschlag für einen Titel. Eigene erledigte Aufgaben haben Vorrang, aber nur, wenn eine davon
 * praktisch dieselbe Aufgabe ist; sonst entscheiden die allgemeinen Beispiele.
 * Gibt null zurück, wenn nichts ähnlich genug ist.
 */
export function suggestFromNeighbors(
  query: ArrayLike<number>,
  examples: ExampleSet,
  personal: ExampleSet = { vectors: [], examples: [] },
): Suggestion | null {
  const own = nearest(query, personal, PERSONAL_MIN_SIMILARITY);
  if (own.length > 0) return combine(own, "personal");

  const general = nearest(query, examples, 0);
  if (general.length === 0 || general[0].sim < MIN_SIMILARITY) return null;
  return combine(general, "examples");
}

export interface LeaveOneOutResult {
  /** Aufgaben, für die ein Vorschlag möglich war */
  count: number;
  /** Anteil mit Wichtigkeit höchstens ±1 daneben, 0–1 */
  importanceWithinOne: number;
  effortCorrect: number;
  sensitivityCorrect: number;
  /** wie oft eine andere eigene Aufgabe den Vorschlag geliefert hat */
  fromPersonal: number;
}

/**
 * Misst, wie gut die Vorschläge zu den eigenen Bewertungen passen: Für jede erledigte Aufgabe
 * wird der Vorschlag ohne sie selbst berechnet und mit ihren tatsächlichen Werten verglichen.
 * `usePersonal: false` liefert den Vergleichswert nur mit den allgemeinen Beispielen.
 */
export function leaveOneOut(examples: ExampleSet, personal: ExampleSet, usePersonal = true): LeaveOneOutResult {
  let count = 0, withinOne = 0, effort = 0, sensitivity = 0, fromPersonal = 0;

  personal.examples.forEach((actual, i) => {
    const others: ExampleSet = usePersonal
      ? {
          vectors: personal.vectors.filter((_, j) => j !== i),
          examples: personal.examples.filter((_, j) => j !== i),
        }
      : { vectors: [], examples: [] };
    const s = suggestFromNeighbors(personal.vectors[i], examples, others);
    if (!s) return;
    count++;
    if (Math.abs(s.importance - actual.importance) <= 1) withinOne++;
    if (s.effort === actual.effort) effort++;
    if (s.timeSensitivity === actual.timeSensitivity) sensitivity++;
    if (s.source === "personal") fromPersonal++;
  });

  const share = (n: number) => (count === 0 ? 0 : n / count);
  return {
    count,
    importanceWithinOne: share(withinOne),
    effortCorrect: share(effort),
    sensitivityCorrect: share(sensitivity),
    fromPersonal,
  };
}
