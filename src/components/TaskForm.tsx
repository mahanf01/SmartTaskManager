"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { EFFORT_LABELS, SENSITIVITY_LABELS } from "@/lib/labels";
import { localToday } from "@/lib/local-date";
import { loadPersonalExamples } from "@/lib/personal-examples";
import {
  EFFORT_LEVELS,
  TIME_SENSITIVITIES,
  type Effort,
  type TimeSensitivity,
} from "@/modules/prioritization/prioritize";
import type { LabeledExample } from "@/modules/suggestions/examples";
import { suggest } from "@/modules/suggestions/model";
import type { Suggestion } from "@/modules/suggestions/neighbors";
import { parseDueDate } from "@/modules/suggestions/parse-due-date";
import { AiSwitch, useAiSuggestions } from "./AiSuggestionsProvider";

export interface TaskFormValues {
  title: string;
  dueDate: string | null;
  importance: number;
  effort: Effort | null;
  timeSensitivity: TimeSensitivity;
}

/** Felder, die das AI-Modell vorschlägt */
const AI_FIELDS = ["importance", "effort", "timeSensitivity"] as const;
type Field = "dueDate" | (typeof AI_FIELDS)[number];

const EMPTY: TaskFormValues = { title: "", dueDate: null, importance: 5, effort: null, timeSensitivity: "normal" };
const IMPORTANCE_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);
/** Pause nach dem letzten Tastendruck, bevor das Modell rechnet */
const TYPING_PAUSE_MS = 500;

const weekdayFormat = new Intl.DateTimeFormat("de-AT", { weekday: "short", day: "2-digit", month: "2-digit" });
const formatDueDate = (date: string) => weekdayFormat.format(new Date(`${date}T00:00:00`));

/**
 * Formular zum Anlegen und Bearbeiten. Leeres Datumsfeld bedeutet: keine Frist.
 * Beim Anlegen erkennt es Fristen im Titel (Regeln) und füllt bei eingeschalteten AI-Vorschlägen
 * Wichtigkeit, Aufwand und Zeitempfindlichkeit während des Tippens aus (US15, US18).
 * Felder, die der Nutzer selbst geändert hat, werden nicht mehr überschrieben.
 */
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
  // Bearbeiten (mit „Abbrechen“): keine automatischen Vorschläge, gespeicherte Werte bleiben
  const creating = !onCancel;
  const { consent, model } = useAiSuggestions();
  const aiReady = creating && consent === "on" && model.state === "ready";

  const [title, setTitle] = useState(initial.title);
  const [dueDate, setDueDate] = useState(initial.dueDate ?? "");
  const [importance, setImportance] = useState(initial.importance);
  const [effort, setEffort] = useState<Effort | "">(initial.effort ?? "");
  const [timeSensitivity, setTimeSensitivity] = useState(initial.timeSensitivity);
  const [busy, setBusy] = useState(false);
  /** Felder, die Regeln oder AI ausgefüllt haben (Markierung ✨) */
  const [suggested, setSuggested] = useState<ReadonlySet<Field>>(new Set());
  const [aiHint, setAiHint] = useState<string | null>(null);
  /** Felder, die der Nutzer selbst geändert hat; werden nicht überschrieben */
  const touched = useRef(new Set<Field>());
  const personal = useRef<Promise<LabeledExample[]> | null>(null);

  const parsed = creating ? parseDueDate(title, localToday()) : null;
  const dateFromTitle = parsed?.dueDate && parsed.dueDate === dueDate ? parsed.dueDate : null;

  function markSuggested(fields: Field[], on: boolean) {
    setSuggested((current) => {
      const next = new Set(current);
      fields.forEach((field) => (on ? next.add(field) : next.delete(field)));
      return next;
    });
  }

  function manual(field: Field) {
    touched.current.add(field);
    markSuggested([field], false);
  }

  /**
   * Füllt alle Felder aus, die der Nutzer nicht selbst geändert hat. Ohne Vorschlag gelten wieder
   * die Standardwerte, sonst blieben die Werte zum vorigen Titel stehen (docs/testing.md, Review R9).
   */
  function applySuggestion(suggestion: Suggestion | null) {
    const values = suggestion ?? EMPTY;
    const free = AI_FIELDS.filter((field) => !touched.current.has(field));
    if (free.includes("importance")) setImportance(values.importance);
    if (free.includes("effort")) setEffort(values.effort ?? "");
    if (free.includes("timeSensitivity")) setTimeSensitivity(values.timeSensitivity);
    markSuggested([...free], suggestion !== null);

    if (!suggestion) return setAiHint(null);
    const similar = `„${suggestion.similarTo.join("“ und „")}“`;
    setAiHint(
      suggestion.source === "personal" ? `✨ aus deiner erledigten Aufgabe ${similar}` : `✨ ähnlich wie ${similar}`,
    );
  }

  function changeTitle(value: string) {
    setTitle(value);
    if (!creating) return;
    if (value.trim().length < 3) applySuggestion(null);
    if (touched.current.has("dueDate")) return;
    const found = parseDueDate(value, localToday()).dueDate;
    if (found) {
      setDueDate(found);
      markSuggested(["dueDate"], true);
    } else if (suggested.has("dueDate")) {
      setDueDate("");
      markSuggested(["dueDate"], false);
    }
  }

  const onSuggestion = useEffectEvent(applySuggestion);

  // Während des Tippens: nach einer kurzen Pause Vorschlag vom Modell (läuft im Web Worker)
  useEffect(() => {
    if (!aiReady) return;
    const text = parseDueDate(title, localToday()).title.trim();
    if (text.length < 3) return;

    let active = true;
    const timer = setTimeout(async () => {
      try {
        // eigene erledigte Aufgaben als Beispiele (US17); ohne sie geht es mit den allgemeinen weiter
        personal.current ??= loadPersonalExamples().catch(() => []);
        const suggestion = await suggest(text, await personal.current);
        if (active) onSuggestion(suggestion);
      } catch (error) {
        console.error(error);
      }
    }, TYPING_PAUSE_MS);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [title, aiReady]);

  function reset() {
    setTitle("");
    setDueDate("");
    touched.current = new Set();
    applySuggestion(null);
    setSuggested(new Set());
    personal.current = null;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const saved = await onSubmit({
      // „bis Freitag“ erst beim Anlegen aus dem Titel entfernen, nicht unter dem Cursor
      title: dateFromTitle && parsed ? parsed.title : title,
      dueDate: dueDate === "" ? null : dueDate,
      importance,
      effort: effort === "" ? null : effort,
      timeSensitivity,
    });
    setBusy(false);
    // Anlegen: Formular für die nächste Aufgabe leeren (NF1)
    if (saved && creating) reset();
  }

  const mark = (field: Field) =>
    suggested.has(field) ? (
      <span title="vorgeschlagen" aria-label="vorgeschlagen" className="ml-1">
        ✨
      </span>
    ) : null;

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {creating && (
        <div className="flex justify-end">
          <AiSwitch />
        </div>
      )}

      <label className="flex flex-col gap-1 text-sm font-medium">
        Aufgabe
        <input
          type="text"
          required
          maxLength={200}
          value={title}
          onChange={(e) => changeTitle(e.target.value)}
          placeholder="z. B. Steuererklärung bis Freitag"
          className="input"
        />
      </label>

      {creating && (dateFromTitle || aiHint) && (
        <p role="status" className="flex flex-wrap gap-x-4 text-sm text-slate-600">
          {dateFromTitle && (
            <span>
              Frist erkannt: {formatDueDate(dateFromTitle)} – wird beim Anlegen aus dem Titel entfernt.
            </span>
          )}
          {aiHint && <span>{aiHint}</span>}
        </p>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          <span>Frist{mark("dueDate")}</span>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => {
              manual("dueDate");
              setDueDate(e.target.value);
            }}
            className="input"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          <span>Wichtigkeit{mark("importance")}</span>
          <select
            value={importance}
            onChange={(e) => {
              manual("importance");
              setImportance(Number(e.target.value));
            }}
            className="input"
          >
            {IMPORTANCE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          <span>Aufwand{mark("effort")}</span>
          <select
            value={effort}
            onChange={(e) => {
              manual("effort");
              setEffort(e.target.value as Effort | "");
            }}
            className="input"
          >
            <option value="">unbekannt</option>
            {EFFORT_LEVELS.map((value) => (
              <option key={value} value={value}>
                {EFFORT_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          <span>Zeitempfindlichkeit{mark("timeSensitivity")}</span>
          <select
            value={timeSensitivity}
            onChange={(e) => {
              manual("timeSensitivity");
              setTimeSensitivity(e.target.value as TimeSensitivity);
            }}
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
