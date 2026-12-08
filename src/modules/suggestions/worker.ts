// Web Worker: lädt das Modell und rechnet Vorschläge in einem eigenen Thread,
// damit die Oberfläche beim Laden und bei jeder Tipp-Pause nicht ruckelt.

import { pipeline, type FeatureExtractionPipeline, type ProgressInfo } from "@huggingface/transformers";
import { EXAMPLES, type LabeledExample } from "./examples";
import { leaveOneOut, suggestFromNeighbors, type ExampleSet } from "./neighbors";
import { MODEL_ID, type WorkerRequest, type WorkerResponse } from "./protocol";

const scope = self as unknown as {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
};

let model: Promise<{ extractor: FeatureExtractionPipeline; examples: ExampleSet }> | null = null;
/** Vektoren eigener Aufgaben, damit sie nicht bei jeder Anfrage neu berechnet werden */
const personalCache = new Map<string, number[]>();

async function embed(extractor: FeatureExtractionPipeline, texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const output = await extractor(texts, { pooling: "mean", normalize: true });
  return output.tolist() as number[][];
}

function load() {
  model ??= (async () => {
    const extractor = await pipeline("feature-extraction", MODEL_ID, {
      dtype: "q8",
      progress_callback: (info: ProgressInfo) => {
        if (info.status === "progress" && info.file.endsWith(".onnx")) {
          scope.postMessage({ type: "progress", percent: Math.round(info.progress) });
        }
      },
    });
    const vectors = await embed(extractor, EXAMPLES.map((example) => example.text));
    return { extractor, examples: { vectors, examples: EXAMPLES } };
  })().catch((error) => {
    model = null; // nächster Versuch lädt neu
    throw error;
  });
  return model;
}

async function personalSet(extractor: FeatureExtractionPipeline, personal: LabeledExample[]): Promise<ExampleSet> {
  const missing = [...new Set(personal.map((p) => p.text))].filter((text) => !personalCache.has(text));
  const vectors = await embed(extractor, missing);
  missing.forEach((text, i) => personalCache.set(text, vectors[i]));
  return { vectors: personal.map((p) => personalCache.get(p.text)!), examples: personal };
}

scope.onmessage = async ({ data: request }) => {
  try {
    const { extractor, examples } = await load();
    if (request.type === "load") {
      scope.postMessage({ type: "result", id: request.id, result: null });
    } else if (request.type === "suggest") {
      const [query] = await embed(extractor, [request.text]);
      const own = await personalSet(extractor, request.personal);
      scope.postMessage({ type: "result", id: request.id, result: suggestFromNeighbors(query, examples, own) });
    } else {
      const own = await personalSet(extractor, request.personal);
      scope.postMessage({
        type: "result",
        id: request.id,
        result: { withPersonal: leaveOneOut(examples, own), examplesOnly: leaveOneOut(examples, own, false) },
      });
    }
  } catch (error) {
    scope.postMessage({ type: "error", id: request.id, message: String(error) });
  }
};
