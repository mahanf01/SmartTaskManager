"use client";

import { api } from "@/lib/api-client";
import { useTasks } from "@/lib/use-tasks";

const completedFormat = new Intl.DateTimeFormat("de-AT", { dateStyle: "medium", timeStyle: "short" });

export default function DoneTasksPage() {
  const { tasks, error, change } = useTasks(() => "/api/tasks?status=done");

  return (
    <section>
      <h1 className="mb-3 text-lg font-semibold">Erledigt</h1>
      {error && (
        <p role="alert" className="mb-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {tasks === null ? (
        !error && <p className="text-slate-500">Lade Aufgaben …</p>
      ) : tasks.length === 0 ? (
        <p className="text-slate-500">Noch keine erledigten Aufgaben.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tasks.map((task) => (
            <li key={task.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium break-words text-slate-500 line-through">{task.title}</p>
                {task.completedAt && (
                  <p className="text-sm text-slate-500">Erledigt am {completedFormat.format(new Date(task.completedAt))}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => change(() => api(`/api/tasks/${task.id}`, { method: "PATCH", body: { completed: false } }))}
                className="btn-secondary"
              >
                Rückgängig
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`„${task.title}“ wirklich löschen?`)) {
                    void change(() => api(`/api/tasks/${task.id}`, { method: "DELETE" }));
                  }
                }}
                className="btn-danger"
              >
                Löschen
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
