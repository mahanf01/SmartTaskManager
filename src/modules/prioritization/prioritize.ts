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
  const entries = tasks.map((task) => {
    const priority = priorityOf(task, today);
    return {
      task: { ...task, ...priority },
      sortKey: scoreTimesTen(task.importance, priority.urgency),
    };
  });

  entries.sort((a, b) => b.sortKey - a.sortKey || compareDueDates(a.task, b.task) || compareCreatedAt(a.task, b.task));

  return entries.map((entry) => entry.task);
}

/** Frühere Frist zuerst, Aufgaben ohne Frist zuletzt. */
function compareDueDates(a: PrioritizableTask, b: PrioritizableTask): number {
  if (a.dueDate === b.dueDate) return 0;
  if (a.dueDate === null) return 1;
  if (b.dueDate === null) return -1;
  return a.dueDate < b.dueDate ? -1 : 1;
}

/** Ältere Aufgabe zuerst. */
function compareCreatedAt(a: PrioritizableTask, b: PrioritizableTask): number {
  return Date.parse(a.createdAt) - Date.parse(b.createdAt);
}
