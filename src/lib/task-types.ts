import type { Effort, TimeSensitivity } from "@/modules/prioritization/prioritize";

/** Aufgabe, wie die API sie liefert (api.md, Datenobjekt Task). */
export interface TaskDto {
  id: string;
  title: string;
  dueDate: string | null;
  importance: number;
  effort: Effort | null;
  progress: number;
  timeSensitivity: TimeSensitivity;
  completedAt: string | null;
  createdAt: string;
  /** nur in der offenen Liste */
  urgency?: number;
  score?: number;
  overdue?: boolean;
  daysLeft?: number | null;
  remainingDays?: number;
  bufferDays?: number | null;
}
