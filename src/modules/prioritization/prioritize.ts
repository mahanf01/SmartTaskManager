// Priorisierungsregel aus requirements.md, Kapitel 7 (mit Erweiterung um Aufwand,
// Fortschritt und Zeitempfindlichkeit aus Kapitel 7.2).
// Reine Funktion: keine Datenbank, keine Uhrzeit. `today` kommt vom Aufrufer (ADR-003).

import { daysBetween } from "./dates";

export const EFFORT_LEVELS = ["small", "half_day", "day", "multi_day", "multi_week"] as const;
export type Effort = (typeof EFFORT_LEVELS)[number];

export const TIME_SENSITIVITIES = ["low", "normal", "high"] as const;
export type TimeSensitivity = (typeof TIME_SENSITIVITIES)[number];

/** Aufwand in Zehntel-Tagen. „unter 1 Stunde“ zählt nicht als Aufwand. */
const EFFORT_TENTHS: Record<Effort, number> = { small: 0, half_day: 5, day: 10, multi_day: 30, multi_week: 140 };

/**
 * Wie stark ein Tag Puffer die Dringlichkeit senkt, als Bruch.
 * low: bleibt lange ruhig und wird dann steil kritisch, sobald der Puffer knapp wird.
 * normal: ein Tag Puffer = ein Punkt (Regel aus Phase 1).
 * high: jeder Tag zählt, die Dringlichkeit steigt schon früh.
 */
const DAY_WEIGHT: Record<TimeSensitivity, { num: number; den: number }> = {
  low: { num: 2, den: 1 },
  normal: { num: 1, den: 1 },
  high: { num: 1, den: 2 },
};

export interface PrioritizableTask {
  dueDate: string | null;
  importance: number;
  createdAt: string;
  /** null oder fehlend: Aufwand unbekannt, zählt wie 0 */
  effort?: Effort | null;
  /** Fortschritt in Prozent, 0 bis 100 in Zehnerschritten */
  progress?: number;
  timeSensitivity?: TimeSensitivity;
}

export interface Priority {
  /** Dringlichkeit D, 1 bis 10 */
  urgency: number;
  /** 0,6 × Wichtigkeit + 0,4 × D, eine Nachkommastelle */
  score: number;
  /** Frist liegt vor heute */
  overdue: boolean;
  /** Tage bis zur Frist (negativ = überfällig), null ohne Frist */
  daysLeft: number | null;
  /** Restaufwand in Tagen: Aufwand × (1 − Fortschritt) */
  remainingDays: number;
  /** Tage bis zur Frist minus Restaufwand, null ohne Frist */
  bufferDays: number | null;
}

function remainingHundredths(task: PrioritizableTask): number {
  const tenths = task.effort ? EFFORT_TENTHS[task.effort] : 0;
  // Zehntel × Prozent ergibt ganze Hundertstel, weil der Fortschritt in Zehnerschritten kommt
  return (tenths * (100 - (task.progress ?? 0))) / 10;
}

/**
 * Dringlichkeit D (requirements.md, Kapitel 7.2):
 * - Frist heute oder überfällig: 10
 * - mit Frist: 10 − Puffer × Tagesgewicht, gerundet, 1 bis 10
 * - ohne Frist: 1; bei hoher Zeitempfindlichkeit 1 + Tage seit dem Anlegen, höchstens 10
 * Gerechnet wird mit ganzen Zahlen (Hundertstel-Tage), damit .5 sicher aufgerundet wird.
 */
export function urgencyOf(task: PrioritizableTask, today: string): number {
  const sensitivity = task.timeSensitivity ?? "normal";

  if (task.dueDate === null) {
    if (sensitivity !== "high") return 1;
    const age = Math.max(0, daysBetween(task.createdAt.slice(0, 10), today));
    return Math.min(10, 1 + age);
  }

  const daysLeft = daysBetween(today, task.dueDate);
  if (daysLeft <= 0) return 10;

  const buffer = daysLeft * 100 - remainingHundredths(task);
  const { num, den } = DAY_WEIGHT[sensitivity];
  const value = Math.round((1000 * den - buffer * num) / (100 * den));
  return Math.min(10, Math.max(1, value));
}

/**
 * 10 × Score als ganze Zahl. Sortiert wird nur damit, weil 0,6 und 0,4 als
 * Kommazahl nicht exakt darstellbar sind und Gleichstände sonst unzuverlässig wären.
 */
function scoreTimesTen(importance: number, urgencyValue: number): number {
  return 6 * importance + 4 * urgencyValue;
}

export function priorityOf(task: PrioritizableTask, today: string): Priority {
  const d = urgencyOf(task, today);
  const daysLeft = task.dueDate === null ? null : daysBetween(today, task.dueDate);
  const remaining = remainingHundredths(task);
  return {
    urgency: d,
    score: scoreTimesTen(task.importance, d) / 10,
    overdue: daysLeft !== null && daysLeft < 0,
    daysLeft,
    remainingDays: remaining / 100,
    bufferDays: daysLeft === null ? null : (daysLeft * 100 - remaining) / 100,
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
