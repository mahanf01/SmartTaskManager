import type { Effort, TimeSensitivity } from "@/modules/prioritization/prioritize";

export const EFFORT_LABELS: Record<Effort, string> = {
  small: "unter 1 Std.",
  half_day: "halber Tag",
  day: "1 Tag",
  multi_day: "mehrere Tage",
  multi_week: "mehrere Wochen",
};

export const SENSITIVITY_LABELS: Record<TimeSensitivity, string> = {
  low: "niedrig – lange ruhig, kurz vor der Frist kritisch",
  normal: "normal",
  high: "hoch – jeder Tag zählt",
};

/** 1.5 → „1,5“ */
export function formatNumber(value: number): string {
  return String(Math.round(value * 10) / 10).replace(".", ",");
}

export function days(value: number): string {
  return `${formatNumber(value)} ${Math.abs(value) === 1 ? "Tag" : "Tagen"}`;
}
