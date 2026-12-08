# ADR-005: Lokales AI-Modell im Browser für Vorschläge

- **Status:** angenommen; Zeitpunkt des Ladens ersetzt durch [ADR-006](006-ai-vorschlaege-per-schalter.md)
- **Datum:** 07.12.2026

## Kontext

Beim Anlegen sollen Wichtigkeit, Aufwand und Zeitempfindlichkeit vorgeschlagen werden (US15). Dafür muss die Bedeutung des Aufgabentitels verstanden werden: „Abwasch machen“ ist ähnlich wie „Geschirr abwaschen“, auch ohne gemeinsames Wort. Rahmenbedingungen: kostenlos (Semesterprojekt), Daten in der EU und sparsam (NF5), kein zusätzlicher Server, Sortierung nachvollziehbar und testbar (Phase 4).

## Entscheidung

- **Vorschläge im Browser mit Transformers.js** und dem mehrsprachigen Embedding-Modell `paraphrase-multilingual-MiniLM-L12-v2` (quantisiert, ca. 118 MB).
- Das Modell wandelt Titel in Bedeutungs-Vektoren um. Der Vorschlag kommt von den fünf ähnlichsten von rund 50 bewerteten Beispielaufgaben (`src/modules/suggestions/examples.ts`), gewichtet nach Ähnlichkeit (k-nächste Nachbarn).
- **Die Frist erkennt kein Modell**, sondern feste Regeln im Code (`parse-due-date.ts`). Datumsrechnung muss stimmen und testbar sein.
- **Das Modell entscheidet nicht über die Reihenfolge.** Es füllt nur Formularfelder vor, die der Nutzer prüft. Sortiert wird weiter mit der festen Formel (requirements.md Kapitel 7.2).
- Geladen wird das Modell erst beim ersten Klick auf „Vorschlag“; danach liegt es im Browser-Cache. Das Modell kommt vom Hugging-Face-CDN, die Laufzeit (ONNX Runtime als WebAssembly) von jsDelivr; übertragen werden dabei nur Dateien, keine Aufgabentitel.

## Betrachtete Alternativen

- **Cloud-API (z. B. Claude, OpenAI):** beste Qualität, aber Aufgabentitel gingen an einen Anbieter außerhalb der EU (NF5), laufende Kosten, API-Schlüssel nötig. Verworfen.
- **Eingebaute Browser-AI (Chrome Prompt API):** kostenlos und lokal, aber nur in Chrome ab Version 148 und mit hohen Hardware-Anforderungen. Firefox-Nutzer (auch im Team) hätten keine Vorschläge. Verworfen.
- **Kleines generatives Sprachmodell (z. B. Qwen2.5-0.5B mit WebLLM oder Transformers.js):** versteht freie Fragen, aber ca. 500 MB Download, braucht für WebLLM WebGPU (Firefox unter Linux: noch nicht), Antworten schwanken und müssen aus Text herausgelesen werden. Verworfen zugunsten des kleineren, deterministischen Embedding-Modells.
- **Nur feste Regeln (Schlüsselwörter):** kein Download, aber erkennt nur Wörter, die jemand vorher eingetragen hat. Verworfen für die Bewertung; für Fristen genutzt.

## Konsequenzen

- Kosten 0 €, keine Aufgabentitel auf fremden Servern, kein zusätzlicher Server.
- Gleicher Titel ergibt immer denselben Vorschlag (deterministisch). Die Qualität ist mit `npm run evaluate:ai` an Aufgaben außerhalb der Beispiele messbar (Ergebnisse in ai-usage.md).
- Einmalig ca. 150 MB Download pro Browser (Modell und Laufzeit); auf langsamen Geräten dauert der erste Vorschlag einige Sekunden.
- Neue Abhängigkeit `@huggingface/transformers` (nur im Browser geladen). Sie bringt für Node große Laufzeit-Pakete mit, die nur beim Installieren Platz brauchen, nicht in der ausgelieferten App.
- Die Vorschläge sind nur so gut wie die Beispiele. Fehlt eine Art von Aufgabe, liegt der Vorschlag daneben; der Nutzer korrigiert ihn. Neue Beispiele lassen sich ohne Codeänderung ergänzen, verbessern die Vorschläge aber nicht automatisch und müssen gemessen werden (ai-usage.md).
