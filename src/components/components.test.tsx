// @vitest-environment happy-dom
// Komponententests: Bedienlogik der Oberfläche, die im ersten Review nicht geprüft war
// (docs/testing.md, Kapitel 7, R9–R14). Ersetzt sind nur die API und das AI-Modell.

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TaskDto } from "@/lib/task-types";

const suggest = vi.hoisted(() => vi.fn());
vi.mock("@/modules/suggestions/model", () => ({ suggest }));
vi.mock("@/lib/personal-examples", () => ({ loadPersonalExamples: async () => [] }));
vi.mock("./AiSuggestionsProvider", () => ({
  AiSwitch: () => null,
  useAiSuggestions: () => ({ consent: "on", model: { state: "ready", percent: 100 } }),
}));

const { TaskForm } = await import("./TaskForm");
const { TaskItem } = await import("./TaskItem");
const { default: OpenTasksPage } = await import("@/app/(app)/tasks/page");

const task: TaskDto = {
  id: "3f0c2a4e-8b1d-4c6e-9a7f-2d5b1e8c9a10",
  title: "Bericht",
  dueDate: "2026-11-30",
  importance: 8,
  effort: "day",
  progress: 20,
  timeSensitivity: "normal",
  completedAt: null,
  createdAt: "2026-11-20T10:00:00.000Z",
  urgency: 4,
  score: 6.4,
  overdue: false,
  daysLeft: 7,
  remainingDays: 0.8,
  bufferDays: 6.2,
};

beforeEach(() => {
  // Montag, 23.11.2026, mittags Ortszeit
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date(2026, 10, 23, 12) });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  suggest.mockReset();
});

const title = () => screen.getByRole<HTMLInputElement>("textbox");
const field = (name: RegExp) => screen.getByLabelText<HTMLInputElement | HTMLSelectElement>(name);
const type = (value: string) => fireEvent.change(title(), { target: { value } });
/** Tipp-Pause abwarten, bis das (ersetzte) Modell geantwortet hat */
const pause = () => act(() => vi.advanceTimersByTimeAsync(600));

describe("TaskForm – Vorschläge beim Tippen (US15, US18)", () => {
  const thesis = {
    importance: 10,
    effort: "multi_week",
    timeSensitivity: "low",
    similarTo: ["Bachelorarbeit schreiben"],
    source: "examples",
  };
  const form = (onSubmit = vi.fn(async () => true)) => {
    render(<TaskForm submitLabel="Anlegen" onSubmit={onSubmit} />);
    return onSubmit;
  };

  it("setzt die Frist aus dem Titel und entfernt die Angabe erst beim Anlegen", async () => {
    suggest.mockResolvedValue(null);
    const onSubmit = form();
    type("Steuer bis Freitag");
    expect(title().value).toBe("Steuer bis Freitag");
    expect(field(/^Frist/).value).toBe("2026-11-27");

    fireEvent.click(screen.getByRole("button", { name: "Anlegen" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ title: "Steuer", dueDate: "2026-11-27" }));
    await waitFor(() => expect(title().value).toBe("")); // leer für die nächste Aufgabe
  });

  it("überschreibt ein selbst geändertes Feld nicht mehr", async () => {
    suggest.mockResolvedValue(thesis);
    form();
    fireEvent.change(field(/^Wichtigkeit/), { target: { value: "2" } });
    type("Bachelorarbeit");
    await pause();
    expect(field(/^Aufwand/).value).toBe("multi_week");
    expect(field(/^Wichtigkeit/).value).toBe("2");
  });

  it("nimmt alte Vorschläge zurück, wenn der neue Titel keinen Vorschlag ergibt (Review R9)", async () => {
    suggest.mockResolvedValueOnce(thesis).mockResolvedValueOnce(null);
    form();
    type("Bachelorarbeit");
    await pause();
    expect(field(/^Wichtigkeit/).value).toBe("10");

    type("Xylophon stimmen");
    await pause();
    expect(field(/^Wichtigkeit/).value).toBe("5");
    expect(field(/^Aufwand/).value).toBe("");
    expect(field(/^Zeitempfindlichkeit/).value).toBe("normal");
    expect(screen.queryAllByLabelText("vorgeschlagen")).toHaveLength(0);
  });

  it("nimmt Vorschläge auch zurück, wenn der Titel geleert wird", async () => {
    suggest.mockResolvedValue(thesis);
    form();
    type("Bachelorarbeit");
    await pause();
    type("");
    expect(field(/^Wichtigkeit/).value).toBe("5");
    expect(screen.queryAllByLabelText("vorgeschlagen")).toHaveLength(0);
  });

  it("behält das Formular, wenn das Speichern fehlschlägt", async () => {
    suggest.mockResolvedValue(null);
    const onSubmit = form(vi.fn(async () => false));
    type("Wäsche");
    fireEvent.click(screen.getByRole("button", { name: "Anlegen" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(title().value).toBe("Wäsche");
  });

  it("schlägt beim Bearbeiten nichts vor", async () => {
    render(<TaskForm submitLabel="Speichern" onSubmit={async () => true} onCancel={() => {}} />);
    type("Bachelorarbeit bis Freitag");
    await pause();
    expect(suggest).not.toHaveBeenCalled();
    expect(field(/^Frist/).value).toBe("");
  });
});

describe("TaskItem", () => {
  const item = (overrides: Partial<TaskDto> = {}, handlers = {}) => {
    const props = { rank: 1, onComplete: vi.fn(), onUpdate: vi.fn(), onProgress: vi.fn(async () => true), onDelete: vi.fn(), ...handlers };
    const ui = (extra: Partial<TaskDto> = {}) => <TaskItem task={{ ...task, ...overrides, ...extra }} {...props} />;
    const view = render(ui());
    return { ...props, update: (extra: Partial<TaskDto>) => view.rerender(ui(extra)) };
  };

  it("zeigt die Frist und markiert nur überfällige Aufgaben (US3)", () => {
    const { update } = item();
    expect(screen.getByText(/Frist 30\.11\.2026/)).toBeTruthy();
    expect(screen.queryByText(/· überfällig/)).toBeNull();
    update({ overdue: true, daysLeft: -1 });
    expect(screen.getByText(/· überfällig/).className).toContain("text-red-700");
    expect(screen.getByRole("listitem").className).toContain("border-red-300");
  });

  it("zeigt die Aufgabe nicht als abgehakt, solange sie offen ist, z. B. nach einem Fehler (Review R10)", () => {
    const { onComplete } = item();
    const box = screen.getByRole<HTMLInputElement>("checkbox");
    fireEvent.click(box);
    expect(onComplete).toHaveBeenCalledOnce();
    expect(box.checked).toBe(false);
  });

  it("Schieberegler behält nach dem Speichern den Tastaturfokus (Review R11)", () => {
    const { onProgress, update } = item();
    const slider = screen.getByRole<HTMLInputElement>("slider");
    slider.focus();
    fireEvent.change(slider, { target: { value: "30" } });
    fireEvent.keyUp(slider, { key: "ArrowRight" });
    expect(onProgress).toHaveBeenCalledWith(30);
    update({ progress: 30 });
    expect(document.activeElement).toBe(screen.getByRole("slider"));
    expect(screen.getByRole<HTMLInputElement>("slider").value).toBe("30");
  });

  it("Schieberegler speichert denselben Wert nur einmal (Review R12)", () => {
    const { onProgress } = item();
    const slider = screen.getByRole("slider");
    fireEvent.change(slider, { target: { value: "50" } });
    fireEvent.pointerUp(slider);
    fireEvent.blur(slider);
    expect(onProgress).toHaveBeenCalledOnce();
  });

  it("Schieberegler zeigt nach einem Fehler wieder den gespeicherten Wert", async () => {
    item({}, { onProgress: vi.fn(async () => false) });
    const slider = screen.getByRole<HTMLInputElement>("slider");
    fireEvent.change(slider, { target: { value: "50" } });
    fireEvent.pointerUp(slider);
    await waitFor(() => expect(slider.value).toBe("20"));
  });
});

describe("Seite „Offen“ – löschen (US7)", () => {
  it("löscht erst nach der Bestätigung", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      calls.push(`${init?.method} ${path}`);
      return init?.method === "DELETE" ? new Response(null, { status: 204 }) : Response.json({ tasks: [task] });
    });
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);

    render(<OpenTasksPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Löschen" }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(calls).toEqual(["GET /api/tasks?status=open&today=2026-11-23"]);

    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Löschen" }));
    // danach neu laden, damit die Liste stimmt (US5)
    await waitFor(() => expect(calls).toHaveLength(3));
    expect(calls[1]).toBe(`DELETE /api/tasks/${task.id}`);
  });
});
