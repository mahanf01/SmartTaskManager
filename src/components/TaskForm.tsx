"use client";

import { useState } from "react";
import { EFFORT_LABELS, SENSITIVITY_LABELS } from "@/lib/labels";
import { localToday } from "@/lib/local-date";
import { loadPersonalExamples } from "@/lib/personal-examples";
import {
  EFFORT_LEVELS,
  TIME_SENSITIVITIES,
  type Effort,
  type TimeSensitivity,
} from "@/modules/prioritization/prioritize";
import { parseDueDate } from "@/modules/suggestions/parse-due-date";

export interface TaskFormValues {
  title: string;
  dueDate: string | null;
  importance: number;
  effort: Effort | null;
  timeSensitivity: TimeSensitivity;
}

const EMPTY: TaskFormValues = { title: "", dueDate: null, importance: 5, effort: null, timeSensitivity: "normal" };
const IMPORTANCE_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);

/** Formular zum Anlegen und Bearbeiten. Leeres Datumsfeld bedeutet: keine Frist. */
export function TaskForm({
  initial = EMPTY,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: TaskFormValues;
  submitLabel: string;
  onSubmit: (values: TaskFormValues) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [dueDate, setDueDate] = useState(initial.dueDate ?? "");
  const [importance, setImportance] = useState(initial.importance);
  const [effort, setEffort] = useState<Effort | "">(initial.effort ?? "");
  const [timeSensitivity, setTimeSensitivity] = useState(initial.timeSensitivity);
  const [busy, setBusy] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  function reset() {
    setTitle("");
    setDueDate("");
    setImportance(5);
    setEffort("");
    setTimeSensitivity("normal");
    setHint(null);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const saved = await onSubmit({
      title,
      dueDate: dueDate === "" ? null : dueDate,
      importance,
      effort: effort === "" ? null : effort,
      timeSensitivity,
    });
    setBusy(false);
    // Anlegen: Formular für die nächste Aufgabe leeren (NF1)
    if (saved && !onCancel) reset();
  }

  /**
   * Vorschlag: Die Frist liest der Code aus dem Titel (Regeln), Wichtigkeit, Aufwand und
   * Zeitempfindlichkeit schätzt das Modell im Browser aus dem restlichen Text (ADR-005).
   */
  async function suggest() {
    setSuggesting(true);
    const parsed = parseDueDate(title, localToday());
    if (parsed.dueDate) {
      setDueDate(parsed.dueDate);
      setTitle(parsed.title);
    }
    try {
      setHint("Lade das AI-Modell (einmalig ca. 150 MB) …");
      const { suggest: suggestWithModel } = await import("@/modules/suggestions/model");
      // Eigene erledigte Aufgaben als Beispiele (US17); ohne sie geht es mit den allgemeinen weiter
      const personal = await loadPersonalExamples().catch(() => []);
      const suggestion = await suggestWithModel(parsed.title, personal, (percent) =>
        setHint(`Lade das AI-Modell (einmalig ca. 150 MB) … ${percent} %`),
      );
      if (suggestion) {
        setImportance(suggestion.importance);
        setEffort(suggestion.effort);
        setTimeSensitivity(suggestion.timeSensitivity);
        const similar = `„${suggestion.similarTo.join("“ und „")}“`;
        setHint(
          suggestion.source === "personal"
            ? `Vorschlag aus deiner erledigten Aufgabe ${similar}. Bitte prüfen.`
            : `Vorschlag übernommen, ähnlich wie ${similar}. Bitte prüfen.`,
        );
      } else {
        setHint(
          parsed.dueDate
            ? "Frist erkannt. Für den Rest ist die Aufgabe keinem Beispiel ähnlich genug."
            : "Keine sichere Einschätzung möglich. Bitte selbst ausfüllen.",
        );
      }
    } catch (error) {
      console.error(error);
      setHint(
        parsed.dueDate
          ? "Frist erkannt. Das AI-Modell ist in diesem Browser nicht verfügbar."
          : "Das AI-Modell ist in diesem Browser nicht verfügbar.",
      );
    } finally {
      setSuggesting(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm font-medium">
          Aufgabe
          <input
            type="text"
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="z. B. Steuererklärung bis Freitag"
            className="input"
          />
        </label>
        <button
          type="button"
          onClick={suggest}
          disabled={suggesting || title.trim() === ""}
          title="Frist aus dem Text erkennen und Wichtigkeit, Aufwand und Zeitempfindlichkeit vorschlagen"
          className="btn-secondary py-2"
        >
          {suggesting ? "Denke nach …" : "✨ Vorschlag"}
        </button>
      </div>

      {hint && (
        <p role="status" className="text-sm text-slate-600">
          {hint}
        </p>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Frist
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Wichtigkeit
          <select value={importance} onChange={(e) => setImportance(Number(e.target.value))} className="input">
            {IMPORTANCE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Aufwand
          <select value={effort} onChange={(e) => setEffort(e.target.value as Effort | "")} className="input">
            <option value="">unbekannt</option>
            {EFFORT_LEVELS.map((value) => (
              <option key={value} value={value}>
                {EFFORT_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Zeitempfindlichkeit
          <select
            value={timeSensitivity}
            onChange={(e) => setTimeSensitivity(e.target.value as TimeSensitivity)}
            className="input"
          >
            {TIME_SENSITIVITIES.map((value) => (
              <option key={value} value={value}>
                {SENSITIVITY_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className="btn-primary">
            {submitLabel}
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn-secondary">
              Abbrechen
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
