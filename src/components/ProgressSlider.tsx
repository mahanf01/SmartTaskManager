"use client";

import { useState } from "react";

/**
 * Fortschritt 0–100 % in Zehnerschritten (US13). Gespeichert wird erst beim Loslassen
 * bzw. nach der Tastatureingabe, nicht bei jedem Zwischenschritt.
 */
export function ProgressSlider({
  title,
  value,
  onCommit,
}: {
  title: string;
  value: number;
  /** speichert; false, wenn das nicht geklappt hat */
  onCommit: (progress: number) => Promise<boolean>;
}) {
  const [current, setCurrent] = useState(value);
  /** zuletzt gesendeter Wert, bis die Liste neu geladen ist: Loslassen und Blur speichern sonst doppelt (Review R12) */
  const [sent, setSent] = useState<number | null>(null);

  // Neuer Wert vom Server: übernehmen, ohne das Element neu zu erzeugen (sonst geht der Tastaturfokus verloren, Review R11)
  const [known, setKnown] = useState(value);
  if (value !== known) {
    setKnown(value);
    setCurrent(value);
    setSent(null);
  }

  async function commit() {
    if (current === (sent ?? value)) return;
    setSent(current);
    if ((await onCommit(current)) === false) {
      setSent(null);
      setCurrent(value);
    }
  }

  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <span className="w-28">Fortschritt {current} %</span>
      <input
        type="range"
        min={0}
        max={100}
        step={10}
        value={current}
        aria-label={`Fortschritt von „${title}“`}
        onChange={(e) => setCurrent(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="w-40 accent-indigo-700"
      />
    </label>
  );
}
