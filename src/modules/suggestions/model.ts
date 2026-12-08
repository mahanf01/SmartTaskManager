// Kleines Sprachmodell im Browser (Transformers.js). Wandelt Texte in Bedeutungs-Vektoren um:
// ähnliche Aufgaben ergeben ähnliche Vektoren, auch bei anderen Wörtern („Abwasch“ ≈ „Geschirr spülen“).
// Läuft komplett lokal; die Aufgabentitel verlassen das Gerät nicht (NF5, ADR-005).
// Das Modell wird erst beim ersten Klick auf „Vorschlag“ geladen und danach vom Browser gecacht.

import type { FeatureExtractionPipeline, ProgressInfo } from "@huggingface/transformers";
import { EXAMPLES, type LabeledExample } from "./examples";
import { leaveOneOut, suggestFromNeighbors, type ExampleSet, type LeaveOneOutResult, type Suggestion } from "./neighbors";

/** mehrsprachig (inkl. Deutsch), quantisiert ca. 118 MB */
export const MODEL_ID = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";

interface LoadedModel {
  extractor: FeatureExtractionPipeline;
  examples: ExampleSet;
}

let loaded: Promise<LoadedModel> | null = null;
/** Vektoren eigener Aufgaben, damit sie nicht bei jedem Klick neu berechnet werden */
const personalCache = new Map<string, number[]>();

async function embed(extractor: FeatureExtractionPipeline, texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const output = await extractor(texts, { pooling: "mean", normalize: true });
  return output.tolist() as number[][];
}

function load(onProgress?: (percent: number) => void): Promise<LoadedModel> {
  loaded ??= (async () => {
    const { pipeline } = await import("@huggingface/transformers");
    const extractor = await pipeline("feature-extraction", MODEL_ID, {
      dtype: "q8",
      progress_callback: (info: ProgressInfo) => {
        if (info.status === "progress" && info.file.endsWith(".onnx")) onProgress?.(Math.round(info.progress));
      },
    });
    const vectors = await embed(extractor, EXAMPLES.map((example) => example.text));
    return { extractor, examples: { vectors, examples: EXAMPLES } };
  })().catch((error) => {
    loaded = null; // nächster Klick versucht es erneut
    throw error;
  });
  return loaded;
}

async function personalSet(extractor: FeatureExtractionPipeline, personal: LabeledExample[]): Promise<ExampleSet> {
  const missing = [...new Set(personal.map((p) => p.text))].filter((text) => !personalCache.has(text));
  const vectors = await embed(extractor, missing);
  missing.forEach((text, i) => personalCache.set(text, vectors[i]));
  return { vectors: personal.map((p) => personalCache.get(p.text)!), examples: personal };
}

/**
 * Schlägt Wichtigkeit, Aufwand und Zeitempfindlichkeit vor; null, wenn nichts ähnlich genug ist.
 * `personal`: eigene erledigte Aufgaben, die bei praktisch gleichen Titeln Vorrang haben.
 */
export async function suggest(
  text: string,
  personal: LabeledExample[] = [],
  onProgress?: (percent: number) => void,
): Promise<Suggestion | null> {
  const { extractor, examples } = await load(onProgress);
  const [query] = await embed(extractor, [text]);
  return suggestFromNeighbors(query, examples, await personalSet(extractor, personal));
}

/** Leave-one-out-Messung an den eigenen erledigten Aufgaben, mit und ohne eigene Beispiele. */
export async function evaluatePersonal(
  personal: LabeledExample[],
  onProgress?: (percent: number) => void,
): Promise<{ withPersonal: LeaveOneOutResult; examplesOnly: LeaveOneOutResult }> {
  const { extractor, examples } = await load(onProgress);
  const own = await personalSet(extractor, personal);
  return { withPersonal: leaveOneOut(examples, own), examplesOnly: leaveOneOut(examples, own, false) };
}
