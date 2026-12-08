// Nachrichten zwischen Oberfläche und Web Worker (worker.ts).

import type { LabeledExample } from "./examples";
import type { LeaveOneOutResult, Suggestion } from "./neighbors";

/** mehrsprachig (inkl. Deutsch), quantisiert ca. 118 MB */
export const MODEL_ID = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";

export type WorkerRequest =
  | { id: number; type: "load" }
  | { id: number; type: "suggest"; text: string; personal: LabeledExample[] }
  | { id: number; type: "evaluate"; personal: LabeledExample[] };

export interface EvaluationResult {
  withPersonal: LeaveOneOutResult;
  examplesOnly: LeaveOneOutResult;
}

export type WorkerResponse =
  | { type: "progress"; percent: number }
  | { type: "result"; id: number; result: null | Suggestion | EvaluationResult }
  | { type: "error"; id: number; message: string };
