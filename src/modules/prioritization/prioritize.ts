// Priorisierungsregel aus requirements.md, Kapitel 7.
// Reine Funktion: keine Datenbank, keine Uhrzeit. `today` kommt vom Aufrufer (ADR-003).

import { daysBetween } from "./dates";

export interface PrioritizableTask {
  dueDate: string | null;
  importance: number;
  createdAt: string;
}

export interface Priority {
  /** Dringlichkeit D, 1 bis 10 */
  urgency: number;
  /** 0,6 × Wichtigkeit + 0,4 × D, eine Nachkommastelle */
  score: number;
  /** Frist liegt vor heute */
  overdue: boolean;
}

export function urgency(dueDate: string | null, today: string): number {
  if (dueDate === null) {
    return 1;
  }
  const daysLeft = daysBetween(today, dueDate);
  if (daysLeft <= 0) {
    return 10;
  }
  return Math.max(1, 10 - daysLeft);
}

/**
 * 10 × Score als ganze Zahl. Sortiert wird nur damit, weil 0,6 und 0,4 als
 * Kommazahl nicht exakt darstellbar sind und Gleichstände sonst unzuverlässig wären.
 */
function scoreTimesTen(importance: number, urgencyValue: number): number {
  return 6 * importance + 4 * urgencyValue;
}

export function priorityOf(task: PrioritizableTask, today: string): Priority {
  const d = urgency(task.dueDate, today);
  return {
    urgency: d,
    score: scoreTimesTen(task.importance, d) / 10,
    overdue: task.dueDate !== null && daysBetween(today, task.dueDate) < 0,
  };
}

/**
 * Sortiert offene Aufgaben: Score absteigend; bei Gleichstand frühere Frist
 * zuerst (ohne Frist zuletzt), danach älteste Aufgabe zuerst.
 * Gibt eine neue Liste zurück, die Eingabe bleibt unverändert.
 */
export function prioritize<T extends PrioritizableTask>(
  tasks: readonly T[],
  today: string,
): (T & Priority)[] {
  const withPriority = tasks.map((task) => {
    const priority = priorityOf(task, today);
    return { ...task, ...priority, sortKey: scoreTimesTen(task.importance, priority.urgency) };
  });

  withPriority.sort((a, b) => {
    if (a.sortKey !== b.sortKey) {
      return b.sortKey - a.sortKey;
    }
    if (a.dueDate !== b.dueDate) {
      if (a.dueDate === null) return 1;
      if (b.dueDate === null) return -1;
      return a.dueDate < b.dueDate ? -1 : 1;
    }
    return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
  });

  return withPriority.map((task) => {
    const result: Partial<typeof task> = { ...task };
    delete result.sortKey;
    return result as T & Priority;
  });
}
