import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Suggestion } from "./neighbors";
import type { WorkerRequest, WorkerResponse } from "./protocol";

/** Ersatz für den Web Worker: Antworten kommen aus dem Test. */
class FakeWorker {
  static last: FakeWorker;
  static created = 0;
  sent: WorkerRequest[] = [];
  terminated = false;
  onmessage: ((event: { data: WorkerResponse }) => void) | null = null;
  onerror: ((event: { message: string }) => void) | null = null;
  constructor() {
    FakeWorker.last = this;
    FakeWorker.created++;
  }
  postMessage(request: WorkerRequest) {
    this.sent.push(request);
  }
  terminate() {
    this.terminated = true;
  }
  answer(data: WorkerResponse) {
    this.onmessage?.({ data });
  }
}

let model: typeof import("./model");

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("Worker", FakeWorker);
  FakeWorker.created = 0;
  model = await import("./model");
});

describe("AI-Modell im Web Worker (US18)", () => {
  it("startet ohne Zustimmung keinen Worker und meldet beim Laden den Fortschritt", async () => {
    expect(FakeWorker.created).toBe(0);
    const loading = model.preload();
    FakeWorker.last.answer({ type: "progress", percent: 40 });
    expect(model.getModelStatus()).toEqual({ state: "loading", percent: 40 });
    FakeWorker.last.answer({ type: "result", id: FakeWorker.last.sent[0].id, result: null });
    await loading;
    expect(model.getModelStatus().state).toBe("ready");
  });

  it("ordnet Antworten über die id zu, auch in anderer Reihenfolge", async () => {
    const suggestion = (text: string): Suggestion => ({
      importance: 1,
      effort: "small",
      timeSensitivity: "low",
      similarTo: [text],
      source: "examples",
    });
    const first = model.suggest("erste", []);
    const second = model.suggest("zweite", []);
    const [a, b] = FakeWorker.last.sent;
    FakeWorker.last.answer({ type: "result", id: b.id, result: suggestion("zweite") });
    FakeWorker.last.answer({ type: "result", id: a.id, result: suggestion("erste") });
    expect((await first)?.similarTo).toEqual(["erste"]);
    expect((await second)?.similarTo).toEqual(["zweite"]);
  });

  it("meldet einen Ladefehler und erlaubt einen neuen Versuch", async () => {
    const loading = model.preload();
    FakeWorker.last.answer({ type: "error", id: FakeWorker.last.sent[0].id, message: "kein Netz" });
    await expect(loading).rejects.toThrow("kein Netz");
    expect(model.getModelStatus().state).toBe("error");

    const retry = model.preload();
    FakeWorker.last.answer({ type: "result", id: FakeWorker.last.sent[1].id, result: null });
    await retry;
    expect(model.getModelStatus().state).toBe("ready");
  });

  it("bleibt nicht bei „lädt“ hängen, wenn der Worker selbst nicht startet (Review R13)", async () => {
    const loading = model.preload();
    const waiting = model.suggest("x", []);
    const broken = FakeWorker.last;
    expect(broken.onerror).toBeTypeOf("function");
    broken.onerror!({ message: "Skript nicht ladbar" });
    await expect(loading).rejects.toThrow("Skript nicht ladbar");
    await expect(waiting).rejects.toThrow("Skript nicht ladbar");
    expect(model.getModelStatus().state).toBe("error");

    void model.preload().catch(() => {});
    expect(FakeWorker.last).not.toBe(broken); // neuer Versuch mit neuem Worker
  });
});
