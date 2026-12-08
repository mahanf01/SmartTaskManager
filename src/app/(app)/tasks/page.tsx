"use client";

// Client Component, weil nur der Browser das lokale Datum kennt (ADR-003).

import { TaskForm, type TaskFormValues } from "@/components/TaskForm";
import { TaskItem } from "@/components/TaskItem";
import { api } from "@/lib/api-client";
import { localToday } from "@/lib/local-date";
import type { TaskDto } from "@/lib/task-types";
import { useTasks } from "@/lib/use-tasks";

export default function OpenTasksPage() {
  const { tasks, error, change } = useTasks(() => `/api/tasks?status=open&today=${localToday()}`);

  const create = (values: TaskFormValues) => change(() => api("/api/tasks", { method: "POST", body: values }));
  const update = (id: string, values: TaskFormValues) =>
    change(() => api(`/api/tasks/${id}`, { method: "PATCH", body: values }));
  const setProgress = (id: string, progress: number) =>
    change(() => api(`/api/tasks/${id}`, { method: "PATCH", body: { progress } }));
  const complete = (id: string) => change(() => api(`/api/tasks/${id}`, { method: "PATCH", body: { completed: true } }));
  const remove = (task: TaskDto) => {
    if (window.confirm(`„${task.title}“ wirklich löschen?`)) {
      void change(() => api(`/api/tasks/${task.id}`, { method: "DELETE" }));
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h1 className="mb-3 text-lg font-semibold">Neue Aufgabe</h1>
        <TaskForm submitLabel="Anlegen" onSubmit={create} />
      </section>

      {error && (
        <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Womit du anfangen solltest</h2>
        {tasks === null ? (
          !error && <p className="text-slate-500">Lade Aufgaben …</p>
        ) : tasks.length === 0 ? (
          <p className="text-slate-500">Keine offenen Aufgaben. Lege oben deine erste Aufgabe an.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {tasks.map((task, index) => (
              <TaskItem
                key={task.id}
                task={task}
                rank={index + 1}
                onComplete={() => complete(task.id)}
                onUpdate={(values) => update(task.id, values)}
                onProgress={(progress) => void setProgress(task.id, progress)}
                onDelete={() => remove(task)}
              />
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
