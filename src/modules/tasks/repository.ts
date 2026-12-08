// Datenzugriff auf die Tabelle tasks. Jede Abfrage filtert zusätzlich zur RLS-Regel
// nach user_id: Ein Fehler an einer der beiden Stellen allein reicht nicht für ein Datenleck.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Effort, TimeSensitivity } from "@/modules/prioritization/prioritize";
import type { CreateTaskInput, UpdateTaskInput } from "./schemas";

const COLUMNS = "id, title, due_date, importance, effort, progress, time_sensitivity, completed_at, created_at";

interface TaskRow {
  id: string;
  title: string;
  due_date: string | null;
  importance: number;
  effort: Effort | null;
  progress: number;
  time_sensitivity: TimeSensitivity;
  completed_at: string | null;
  created_at: string;
}

/** Aufgabe im API-Format (camelCase, Zeitpunkte als ISO 8601 in UTC mit Z). */
export interface Task {
  id: string;
  title: string;
  dueDate: string | null;
  importance: number;
  effort: Effort | null;
  progress: number;
  timeSensitivity: TimeSensitivity;
  completedAt: string | null;
  createdAt: string;
}

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    dueDate: row.due_date,
    importance: row.importance,
    effort: row.effort,
    progress: row.progress,
    timeSensitivity: row.time_sensitivity,
    completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function listOpenTasks(supabase: SupabaseClient, userId: string): Promise<Task[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select(COLUMNS)
    .eq("user_id", userId)
    .is("completed_at", null);
  if (error) throw error;
  return data.map(toTask);
}

/** Erledigte Aufgaben, zuletzt erledigte zuerst. */
export async function listDoneTasks(supabase: SupabaseClient, userId: string): Promise<Task[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select(COLUMNS)
    .eq("user_id", userId)
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: false });
  if (error) throw error;
  return data.map(toTask);
}

export async function createTask(supabase: SupabaseClient, userId: string, input: CreateTaskInput): Promise<Task> {
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      user_id: userId,
      title: input.title,
      due_date: input.dueDate ?? null,
      importance: input.importance ?? 5,
      effort: input.effort ?? null,
      progress: input.progress ?? 0,
      time_sensitivity: input.timeSensitivity ?? "normal",
    })
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return toTask(data);
}

/** Gibt null zurück, wenn die Aufgabe nicht existiert oder einem anderen Nutzer gehört. */
export async function updateTask(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  input: UpdateTaskInput,
): Promise<Task | null> {
  const changes: Partial<Omit<TaskRow, "id" | "created_at">> = {};
  if (input.title !== undefined) changes.title = input.title;
  if (input.dueDate !== undefined) changes.due_date = input.dueDate;
  if (input.importance !== undefined) changes.importance = input.importance;
  if (input.effort !== undefined) changes.effort = input.effort;
  if (input.progress !== undefined) changes.progress = input.progress;
  if (input.timeSensitivity !== undefined) changes.time_sensitivity = input.timeSensitivity;
  if (input.completed !== undefined) changes.completed_at = input.completed ? new Date().toISOString() : null;

  // Unter RLS liefert ein UPDATE auf fremde Zeilen keinen Fehler, sondern 0 Zeilen:
  // deshalb die Zeile zurückfragen und bei null mit 404 antworten (api.md).
  const { data, error } = await supabase
    .from("tasks")
    .update(changes)
    .eq("id", id)
    .eq("user_id", userId)
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw error;
  return data ? toTask(data) : null;
}

/** Gibt false zurück, wenn die Aufgabe nicht existiert oder einem anderen Nutzer gehört. */
export async function deleteTask(supabase: SupabaseClient, userId: string, id: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}
