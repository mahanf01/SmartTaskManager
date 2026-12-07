"use client";

import { useState } from "react";
import { formatDate } from "@/lib/local-date";
import type { TaskDto } from "@/lib/task-types";
import { TaskForm, type TaskFormValues } from "./TaskForm";

/** Eine offene Aufgabe: abhaken, bearbeiten, löschen. */
export function TaskItem({
  task,
  rank,
  onComplete,
  onUpdate,
  onDelete,
}: {
  task: TaskDto;
  rank: number;
  onComplete: () => void;
  onUpdate: (values: TaskFormValues) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="rounded-lg border border-indigo-200 bg-white p-4">
        <TaskForm
          initial={{ title: task.title, dueDate: task.dueDate, importance: task.importance }}
          submitLabel="Speichern"
          onSubmit={async (values) => {
            const saved = await onUpdate(values);
            if (saved) setEditing(false);
            return saved;
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-white p-4 ${
        task.overdue ? "border-red-300 bg-red-50/40" : "border-slate-200"
      }`}
    >
      <input
        type="checkbox"
        aria-label={`„${task.title}“ als erledigt markieren`}
        onChange={onComplete}
        className="size-5 accent-indigo-700"
      />
      <span className="w-6 text-right text-sm tabular-nums text-slate-400">{rank}.</span>
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words">{task.title}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-slate-600">
          <span className={task.overdue ? "font-medium text-red-700" : undefined}>
            {task.dueDate ? `Frist ${formatDate(task.dueDate)}` : "Keine Frist"}
            {task.overdue && " · überfällig"}
          </span>
          <span>Wichtigkeit {task.importance}</span>
        </p>
      </div>
      <span
        title="Score = 0,6 × Wichtigkeit + 0,4 × Dringlichkeit"
        className="rounded-md bg-slate-100 px-2 py-1 text-sm tabular-nums text-slate-700"
      >
        Score {task.score?.toFixed(1).replace(".", ",")}
      </span>
      <div className="flex gap-1">
        <button type="button" onClick={() => setEditing(true)} className="btn-secondary">
          Bearbeiten
        </button>
        <button type="button" onClick={onDelete} className="btn-danger">
          Löschen
        </button>
      </div>
    </li>
  );
}
