// Schnittstelle der Oberfläche zum AI-Modell. Das Modell selbst läuft in einem Web Worker
// (worker.ts) komplett im Browser; die Aufgabentitel verlassen das Gerät nicht (NF5, ADR-005).
// Geladen wird es nur, wenn der Nutzer die AI-Vorschläge eingeschaltet hat (ADR-006).

import type { LabeledExample } from "./examples";
import type { Suggestion } from "./neighbors";
import type { EvaluationResult, WorkerRequest, WorkerResponse } from "./protocol";

export type ModelState = "idle" | "loading" | "ready" | "error";
export interface ModelStatus {
  state: ModelState;
  /** Download-Fortschritt beim ersten Laden, 0–100 */
  percent: number;
}

type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void };
type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, Pending>();
let status: ModelStatus = { state: "idle", percent: 0 };
const listeners = new Set<() => void>();

function setStatus(next: ModelStatus) {
  status = next;
  listeners.forEach((listener) => listener());
}

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
    if (data.type === "progress") {
      setStatus({ state: "loading", percent: data.percent });
      return;
    }
    const request = pending.get(data.id);
    pending.delete(data.id);
    if (data.type === "error") {
      request?.reject(new Error(data.message));
    } else {
      setStatus({ state: "ready", percent: 100 });
      request?.resolve(data.result);
    }
  };
  // Der Worker selbst startet nicht (z. B. Skript nicht ladbar): Er antwortet dann nie. Alle
  // wartenden Anfragen beenden, der nächste Versuch bekommt einen neuen Worker (Review R13).
  worker.onerror = (event) => {
    worker?.terminate();
    worker = null;
    const waiting = [...pending.values()];
    pending.clear();
    setStatus({ state: "error", percent: 0 });
    waiting.forEach((request) => request.reject(new Error(event.message || "Web Worker nicht verfügbar")));
  };
  return worker;
}

function send<T>(request: DistributiveOmit<WorkerRequest, "id">): Promise<T> {
  const id = nextId++;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
    getWorker().postMessage({ ...request, id });
  });
}

/** Für useSyncExternalStore: Status des Modells beobachten. */
export function subscribeModelStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const getModelStatus = () => status;
export const getServerModelStatus = (): ModelStatus => ({ state: "idle", percent: 0 });

/** Lädt das Modell im Hintergrund; aus dem Browser-Cache dauert das nur Sekunden. */
export async function preload(): Promise<void> {
  if (status.state === "loading" || status.state === "ready") return;
  setStatus({ state: "loading", percent: 0 });
  try {
    await send({ type: "load" });
  } catch (error) {
    setStatus({ state: "error", percent: 0 });
    throw error;
  }
}

/** Schlägt Wichtigkeit, Aufwand und Zeitempfindlichkeit vor; null, wenn nichts ähnlich genug ist. */
export function suggest(text: string, personal: LabeledExample[]): Promise<Suggestion | null> {
  return send({ type: "suggest", text, personal });
}

/** Leave-one-out-Messung an den eigenen erledigten Aufgaben, mit und ohne eigene Beispiele. */
export function evaluatePersonal(personal: LabeledExample[]): Promise<EvaluationResult> {
  return send({ type: "evaluate", personal });
}
