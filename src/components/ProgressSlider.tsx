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
  onCommit: (progress: number) => void;
}) {
  const [current, setCurrent] = useState(value);

  function commit() {
    if (current !== value) onCommit(current);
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
