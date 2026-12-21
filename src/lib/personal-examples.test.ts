import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPersonalExamples, toPersonalExamples } from "./personal-examples";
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

describe("loadPersonalExamples", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("lädt die erledigten Aufgaben und hört nach 200 Beispielen auf", async () => {
    const tasks = Array.from({ length: 250 }, (_, i) => done(`Aufgabe ${i}`, "small"));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ tasks })));
    vi.stubGlobal("fetch", fetchMock);
    const result = await loadPersonalExamples();
    expect(fetchMock).toHaveBeenCalledWith("/api/tasks?status=done", expect.anything());
    expect(result).toHaveLength(200);
    expect(result[0].text).toBe("Aufgabe 0");
  });
});
