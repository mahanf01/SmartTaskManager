// Vorschlag aus den ähnlichsten Beispielen (k-nächste Nachbarn).
// Reine Funktion: bekommt fertige Vektoren, das Modell selbst steckt in model.ts.

import type { Effort, TimeSensitivity } from "@/modules/prioritization/prioritize";
import type { LabeledExample } from "./examples";

export interface Suggestion {
  importance: number;
  effort: Effort;
  timeSensitivity: TimeSensitivity;
  /** die ähnlichsten Beispiele, für die Anzeige „ähnlich wie …“ */
  similarTo: string[];
}

/** Unter dieser Ähnlichkeit ist kein Beispiel nah genug für einen Vorschlag. */
export const MIN_SIMILARITY = 0.35;
const K = 5;
const WEIGHT_POWER = 4;

/** Kosinus-Ähnlichkeit; die Vektoren des Modells sind schon auf Länge 1 normiert. */
function similarity(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function vote<T extends string>(entries: { value: T; weight: number }[]): T {
  const totals = new Map<T, number>();
  for (const { value, weight } of entries) totals.set(value, (totals.get(value) ?? 0) + weight);
  return [...totals.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * Gewichtet die K ähnlichsten Beispiele mit der 4. Potenz ihrer Ähnlichkeit:
 * sehr ähnliche Beispiele zählen deutlich mehr als entfernte. K und Potenz sind mit
 * scripts/evaluate-suggestions.ts ausgewählt (ai-usage.md, Phase 3b).
 * Gibt null zurück, wenn kein Beispiel ähnlich genug ist.
 */
export function suggestFromNeighbors(
  query: ArrayLike<number>,
  vectors: readonly ArrayLike<number>[],
  examples: readonly LabeledExample[],
): Suggestion | null {
  const ranked = examples
    .map((example, i) => ({ example, sim: similarity(query, vectors[i]) }))
    .sort((a, b) => b.sim - a.sim)
    .slice(0, K)
    .filter((n) => n.sim > 0);

  if (ranked.length === 0 || ranked[0].sim < MIN_SIMILARITY) return null;

  const weighted = ranked.map((n) => ({ ...n, weight: n.sim ** WEIGHT_POWER }));
  const totalWeight = weighted.reduce((sum, n) => sum + n.weight, 0);
  const importance = weighted.reduce((sum, n) => sum + n.example.importance * n.weight, 0) / totalWeight;

  return {
    importance: Math.min(10, Math.max(1, Math.round(importance))),
    effort: vote(weighted.map((n) => ({ value: n.example.effort, weight: n.weight }))),
    timeSensitivity: vote(weighted.map((n) => ({ value: n.example.timeSensitivity, weight: n.weight }))),
    similarTo: ranked.slice(0, 2).map((n) => n.example.text),
  };
}
