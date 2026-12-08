"use client";

import { useState } from "react";
import { loadPersonalExamples } from "@/lib/personal-examples";
import { evaluatePersonal, preload } from "@/modules/suggestions/model";
import type { LeaveOneOutResult } from "@/modules/suggestions/neighbors";
import type { EvaluationResult } from "@/modules/suggestions/protocol";
import { AiSwitch, useAiSuggestions } from "./AiSuggestionsProvider";

const percent = (share: number) => `${Math.round(share * 100)} %`;

/**
 * Zeigt, wie gut die Vorschläge zu den eigenen Bewertungen passen (US17): Für jede erledigte
 * Aufgabe mit Aufwand wird der Vorschlag ohne sie selbst berechnet (leave-one-out),
 * einmal mit und einmal ohne eigene Beispiele.
 */
export function SuggestionQuality() {
  const { requestEnable } = useAiSuggestions();
  const [status, setStatus] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluationResult | null>(null);

  async function run() {
    setResult(null);
    setStatus("Lade erledigte Aufgaben …");
    try {
      const personal = await loadPersonalExamples();
      if (personal.length < 2) {
        setStatus("Noch zu wenige erledigte Aufgaben mit Aufwand. Mindestens zwei werden gebraucht.");
        return;
      }
      if (!(await requestEnable())) {
        setStatus("Für die Auswertung müssen die AI-Vorschläge eingeschaltet sein.");
        return;
      }
      setStatus("Lade das AI-Modell …");
      await preload();
      setResult(await evaluatePersonal(personal));
      setStatus(null);
    } catch (error) {
      console.error(error);
      setStatus("Die Auswertung ist in diesem Browser nicht möglich.");
    }
  }

  const rows: [string, (r: LeaveOneOutResult) => string][] = [
    ["Wichtigkeit höchstens ±1 daneben", (r) => percent(r.importanceWithinOne)],
    ["Aufwand richtig", (r) => percent(r.effortCorrect)],
    ["Zeitempfindlichkeit richtig", (r) => percent(r.sensitivityCorrect)],
  ];

  return (
    <section className="max-w-md rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="text-lg font-semibold">AI-Vorschläge</h2>
      <div className="mt-2">
        <AiSwitch />
      </div>
      <h3 className="mt-4 font-semibold">Wie gut kennen dich die Vorschläge?</h3>
      <p className="mt-1 text-sm text-slate-600">
        Erledigte Aufgaben mit eingetragenem Aufwand dienen als deine eigenen Beispiele. Hier siehst du, wie gut
        die AI deine Bewertungen trifft. Alles wird nur in deinem Browser berechnet.
      </p>
      <button type="button" onClick={run} className="btn-secondary mt-3">
        Auswerten
      </button>
      {status && (
        <p role="status" className="mt-3 text-sm text-slate-600">
          {status}
        </p>
      )}
      {result && (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="font-medium" />
              <th className="font-medium">nur allgemeine Beispiele</th>
              <th className="font-medium">mit deinen Aufgaben</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-t border-slate-100">
                <td className="py-1 pr-2">{label}</td>
                <td className="tabular-nums">{value(result.examplesOnly)}</td>
                <td className="tabular-nums font-medium">{value(result.withPersonal)}</td>
              </tr>
            ))}
          </tbody>
          <caption className="caption-bottom pt-2 text-left text-xs text-slate-500">
            {result.withPersonal.count} erledigte Aufgaben geprüft, bei {result.withPersonal.fromPersonal} kam der
            Vorschlag aus einer deiner anderen Aufgaben.
          </caption>
        </table>
      )}
    </section>
  );
}
