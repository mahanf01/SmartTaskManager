// Kleines Sprachmodell im Browser (Transformers.js). Wandelt Texte in Bedeutungs-Vektoren um:
// ähnliche Aufgaben ergeben ähnliche Vektoren, auch bei anderen Wörtern („Abwasch“ ≈ „Geschirr spülen“).
// Läuft komplett lokal; die Aufgabentitel verlassen das Gerät nicht (NF5, ADR-005).
// Das Modell wird erst beim ersten Klick auf „Vorschlag“ geladen und danach vom Browser gecacht.

import type { FeatureExtractionPipeline, ProgressInfo } from "@huggingface/transformers";
import { EXAMPLES } from "./examples";
import { suggestFromNeighbors, type Suggestion } from "./neighbors";

/** mehrsprachig (inkl. Deutsch), quantisiert ca. 118 MB */
export const MODEL_ID = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";

interface LoadedModel {
  extractor: FeatureExtractionPipeline;
  exampleVectors: number[][];
}

let loaded: Promise<LoadedModel> | null = null;

async function embed(extractor: FeatureExtractionPipeline, texts: string[]): Promise<number[][]> {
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
    const exampleVectors = await embed(extractor, EXAMPLES.map((example) => example.text));
    return { extractor, exampleVectors };
  })().catch((error) => {
    loaded = null; // nächster Klick versucht es erneut
    throw error;
  });
  return loaded;
}

/** Schlägt Wichtigkeit, Aufwand und Zeitempfindlichkeit vor; null, wenn nichts ähnlich genug ist. */
export async function suggest(text: string, onProgress?: (percent: number) => void): Promise<Suggestion | null> {
  const { extractor, exampleVectors } = await load(onProgress);
  const [query] = await embed(extractor, [text]);
  return suggestFromNeighbors(query, exampleVectors, EXAMPLES);
}
