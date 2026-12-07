"use client";

import { useState } from "react";

export interface TaskFormValues {
  title: string;
  dueDate: string | null;
  importance: number;
}

const IMPORTANCE_OPTIONS = Array.from({ length: 10 }, (_, i) => i + 1);

/** Formular zum Anlegen und Bearbeiten. Leeres Datumsfeld bedeutet: keine Frist. */
export function TaskForm({
  initial = { title: "", dueDate: null, importance: 5 },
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
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const saved = await onSubmit({ title, dueDate: dueDate === "" ? null : dueDate, importance });
    setBusy(false);
    if (saved && !onCancel) {
      // Anlegen: Formular für die nächste Aufgabe leeren (NF1)
      setTitle("");
      setDueDate("");
      setImportance(5);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm font-medium">
        Aufgabe
        <input
          type="text"
          required
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="z. B. Prüfung lernen"
          className="input"
        />
      </label>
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
    </form>
  );
}
