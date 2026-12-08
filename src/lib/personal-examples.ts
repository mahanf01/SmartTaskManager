// Eigene erledigte Aufgaben als Beispiele für die Vorschläge (US17).

import type { LabeledExample } from "@/modules/suggestions/examples";
import { api } from "./api-client";
import type { TaskDto } from "./task-types";

/** höchstens so viele, damit das erste Umrechnen schnell bleibt */
const LIMIT = 200;

/**
 * Nur Aufgaben mit eingetragenem Aufwand: Dort hat der Nutzer bewusst bewertet. Aufgaben mit
 * reinen Standardwerten wären Rauschen. Bei gleichem Titel zählt die zuletzt erledigte.
 */
export function toPersonalExamples(done: TaskDto[]): LabeledExample[] {
  const seen = new Set<string>();
  const result: LabeledExample[] = [];
  for (const task of done) {
    if (!task.effort) continue;
    const key = task.title.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      text: task.title,
      importance: task.importance,
      effort: task.effort,
      timeSensitivity: task.timeSensitivity,
    });
    if (result.length === LIMIT) break;
  }
  return result;
}

/** Lädt die erledigten Aufgaben (zuletzt erledigte zuerst) und wandelt sie um. */
export async function loadPersonalExamples(): Promise<LabeledExample[]> {
  const { tasks } = await api<{ tasks: TaskDto[] }>("/api/tasks?status=done");
  return toPersonalExamples(tasks);
}
