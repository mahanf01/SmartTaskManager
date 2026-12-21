// Prüft die AI-Vorschläge an Aufgaben, die NICHT in den Beispielen stehen.
// Start: npm run evaluate:ai   (lädt das Modell einmalig, ca. 118 MB)

import { pipeline } from "@huggingface/transformers";
import { EXAMPLES, type LabeledExample } from "../src/modules/suggestions/examples.ts";
import { MIN_SIMILARITY, suggestFromNeighbors } from "../src/modules/suggestions/neighbors.ts";
import { MODEL_ID } from "../src/modules/suggestions/protocol.ts";

// Soll-Bewertung (von der AI vorgeschlagen, vom Team zu prüfen), andere Formulierungen als in den Beispielen
const TEST_SET: LabeledExample[] = [
  { text: "Klausur Mathe vorbereiten", importance: 9, effort: "multi_day", timeSensitivity: "low" },
  { text: "Masterarbeit Kapitel 3", importance: 9, effort: "multi_day", timeSensitivity: "low" },
  { text: "Abwasch machen", importance: 4, effort: "small", timeSensitivity: "high" },
  { text: "Staubsaugen", importance: 3, effort: "small", timeSensitivity: "high" },
  { text: "Altpapier wegbringen", importance: 3, effort: "small", timeSensitivity: "high" },
  { text: "Blumen gießen", importance: 3, effort: "small", timeSensitivity: "high" },
  { text: "Strafzettel bezahlen", importance: 8, effort: "small", timeSensitivity: "high" },
  { text: "Stromrechnung überweisen", importance: 8, effort: "small", timeSensitivity: "normal" },
  { text: "Termin beim Hausarzt ausmachen", importance: 8, effort: "small", timeSensitivity: "normal" },
  { text: "Rezept in der Apotheke einlösen", importance: 8, effort: "small", timeSensitivity: "high" },
  { text: "Mail an Professorin schreiben", importance: 7, effort: "small", timeSensitivity: "normal" },
  { text: "Lebenslauf aktualisieren", importance: 7, effort: "half_day", timeSensitivity: "normal" },
  { text: "Folien für das Referat machen", importance: 8, effort: "day", timeSensitivity: "low" },
  { text: "Laborprotokoll schreiben", importance: 7, effort: "half_day", timeSensitivity: "normal" },
  { text: "Joggen gehen", importance: 4, effort: "small", timeSensitivity: "normal" },
  { text: "Roman zu Ende lesen", importance: 3, effort: "multi_day", timeSensitivity: "low" },
  { text: "Film anschauen", importance: 1, effort: "small", timeSensitivity: "low" },
  { text: "Dachboden entrümpeln", importance: 3, effort: "day", timeSensitivity: "low" },
  { text: "Geschenk für den Geburtstag von Paul besorgen", importance: 6, effort: "small", timeSensitivity: "normal" },
  { text: "Papa zurückrufen", importance: 6, effort: "small", timeSensitivity: "normal" },
  { text: "Brot und Milch kaufen", importance: 6, effort: "small", timeSensitivity: "high" },
  { text: "Bettwäsche wechseln", importance: 3, effort: "small", timeSensitivity: "high" },
  { text: "Zugtickets für Weihnachten buchen", importance: 6, effort: "small", timeSensitivity: "high" },
  { text: "Kündigung Fitnessstudio schicken", importance: 5, effort: "small", timeSensitivity: "normal" },
  { text: "Personalausweis beantragen", importance: 7, effort: "half_day", timeSensitivity: "low" },
  { text: "Reifen wechseln lassen", importance: 6, effort: "half_day", timeSensitivity: "normal" },
  { text: "Französisch Vokabeln wiederholen", importance: 4, effort: "small", timeSensitivity: "low" },
  { text: "Projektbericht schreiben", importance: 8, effort: "day", timeSensitivity: "normal" },
];

const extractor = await pipeline("feature-extraction", MODEL_ID, { dtype: "q8" });
const embed = async (texts: string[]) =>
  (await extractor(texts, { pooling: "mean", normalize: true })).tolist() as number[][];

const exampleVectors = await embed(EXAMPLES.map((e) => e.text));
const testVectors = await embed(TEST_SET.map((t) => t.text));

let absError = 0, withinOne = 0, effortHits = 0, sensitivityHits = 0, none = 0;
for (const [i, expected] of TEST_SET.entries()) {
  const s = suggestFromNeighbors(testVectors[i], { vectors: exampleVectors, examples: EXAMPLES });
  if (!s) {
    none++;
    console.log(`– ${expected.text}: kein Vorschlag`);
    continue;
  }
  const diff = Math.abs(s.importance - expected.importance);
  absError += diff;
  if (diff <= 1) withinOne++;
  if (s.effort === expected.effort) effortHits++;
  if (s.timeSensitivity === expected.timeSensitivity) sensitivityHits++;
  const mark = (ok: boolean) => (ok ? "✓" : "✗");
  console.log(
    `${expected.text}: W ${s.importance}/${expected.importance} ${mark(diff <= 1)}  ` +
      `A ${s.effort}/${expected.effort} ${mark(s.effort === expected.effort)}  ` +
      `Z ${s.timeSensitivity}/${expected.timeSensitivity} ${mark(s.timeSensitivity === expected.timeSensitivity)}  ` +
      `(ähnlich: ${s.similarTo.join(", ")})`,
  );
}

const n = TEST_SET.length - none;
const pct = (x: number) => `${Math.round((100 * x) / n)} %`;
console.log(`\n${TEST_SET.length} Testaufgaben, ${none} ohne Vorschlag (Ähnlichkeit < ${MIN_SIMILARITY})`);
console.log(`Wichtigkeit: mittlere Abweichung ${(absError / n).toFixed(2)}, höchstens ±1 daneben: ${pct(withinOne)}`);
console.log(`Aufwand richtig: ${pct(effortHits)}`);
console.log(`Zeitempfindlichkeit richtig: ${pct(sensitivityHits)}`);
