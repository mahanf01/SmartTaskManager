// Begründung der Reihenfolge, z. B. „Frist in 5 Tagen, noch 1,5 Tage Arbeit: 3,5 Tage Puffer · Wichtigkeit 8“.

import { days, formatNumber } from "./labels";
import type { TaskDto } from "./task-types";

type Explainable = Pick<
  TaskDto,
  "importance" | "timeSensitivity" | "createdAt" | "daysLeft" | "remainingDays" | "bufferDays" | "dueDate"
>;

function timePart(task: Explainable, today: string): string {
  const { daysLeft, remainingDays = 0, bufferDays } = task;

  if (daysLeft === null || daysLeft === undefined) {
    if (task.timeSensitivity !== "high") return "keine Frist";
    const open = Math.max(0, Math.round((Date.parse(today) - Date.parse(task.createdAt.slice(0, 10))) / 86_400_000));
    return open === 0 ? "keine Frist, zeitkritisch" : `keine Frist, seit ${days(open)} offen, zeitkritisch`;
  }
  if (daysLeft < 0) return `überfällig seit ${days(-daysLeft)}`;
  if (daysLeft === 0) return "heute fällig";

  const deadline = daysLeft === 1 ? "Frist morgen" : `Frist in ${days(daysLeft)}`;
  if (remainingDays <= 0 || bufferDays === null || bufferDays === undefined) return deadline;
  const work = `noch ${formatNumber(remainingDays)} ${remainingDays === 1 ? "Tag" : "Tage"} Arbeit`;
  if (bufferDays <= 0) return `${deadline}, ${work}: wird knapp`;
  return `${deadline}, ${work}: ${formatNumber(bufferDays)} ${bufferDays === 1 ? "Tag" : "Tage"} Puffer`;
}

/** Kurze Begründung für eine Aufgabe der offenen Liste. `today` im Format YYYY-MM-DD. */
export function explain(task: Explainable, today: string): string {
  const parts = [timePart(task, today), `Wichtigkeit ${task.importance}`];
  if (task.timeSensitivity === "low" && task.dueDate && (task.daysLeft ?? 0) > 0) parts.push("kann noch warten");
  return parts.join(" · ");
}
