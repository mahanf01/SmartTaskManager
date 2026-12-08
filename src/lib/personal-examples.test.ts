import { describe, expect, it } from "vitest";
import { toPersonalExamples } from "./personal-examples";
import type { TaskDto } from "./task-types";

const done = (title: string, effort: TaskDto["effort"], importance = 5): TaskDto => ({
  id: title,
  title,
  dueDate: null,
  importance,
  effort,
  progress: 0,
  timeSensitivity: "normal",
  completedAt: "2026-12-08T10:00:00.000Z",
  createdAt: "2026-12-01T10:00:00.000Z",
});

describe("toPersonalExamples", () => {
  it("nimmt nur Aufgaben mit Aufwand und bei gleichem Titel die zuletzt erledigte", () => {
    const result = toPersonalExamples([
      done("Küche putzen", "small", 6), // zuletzt erledigt (Liste ist absteigend sortiert)
      done("Wäsche", null),
      done("küche putzen ", "half_day", 3),
    ]);
    expect(result).toEqual([{ text: "Küche putzen", importance: 6, effort: "small", timeSensitivity: "normal" }]);
  });
});
