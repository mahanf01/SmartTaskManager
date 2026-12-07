/** Aufgabe, wie die API sie liefert (api.md, Datenobjekt Task). */
export interface TaskDto {
  id: string;
  title: string;
  dueDate: string | null;
  importance: number;
  completedAt: string | null;
  createdAt: string;
  /** nur in der offenen Liste */
  urgency?: number;
  score?: number;
  overdue?: boolean;
}
