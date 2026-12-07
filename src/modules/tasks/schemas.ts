import { z } from "zod";
import { isValidDate } from "@/modules/prioritization/dates";

const date = z
  .string("Bitte ein Datum im Format JJJJ-MM-TT angeben.")
  .refine(isValidDate, "Bitte ein gültiges Datum im Format JJJJ-MM-TT angeben.");

const title = z
  .string("Der Titel muss ein Text sein.")
  .trim()
  .min(1, "Titel darf nicht leer sein.")
  .max(200, "Der Titel darf höchstens 200 Zeichen lang sein.");

const importance = z
  .int("Die Wichtigkeit muss eine ganze Zahl sein.")
  .min(1, "Die Wichtigkeit muss zwischen 1 und 10 liegen.")
  .max(10, "Die Wichtigkeit muss zwischen 1 und 10 liegen.");

/** POST /api/tasks: nur der Titel ist Pflicht (US2), Wichtigkeit Standard 5 (US4). */
export const createTaskSchema = z.strictObject({
  title,
  dueDate: date.nullable().optional(),
  importance: importance.optional(),
});

/** PATCH /api/tasks/{id}: nur übergebene Felder ändern sich; nur dueDate darf null sein. */
export const updateTaskSchema = z
  .strictObject({
    title,
    dueDate: date.nullable(),
    importance,
    completed: z.boolean("completed muss true oder false sein."),
  })
  .partial()
  .refine((fields) => Object.keys(fields).length > 0, "Mindestens ein Feld angeben.");

/**
 * GET /api/tasks: status ist standardmäßig open; dann ist today Pflicht (ADR-003).
 * Als Union, damit TypeScript bei status=open weiß, dass today vorhanden ist.
 */
export const listTasksQuerySchema = z.preprocess(
  (params) => ({ status: "open", ...(params as object) }),
  z.discriminatedUnion(
    "status",
    [
      z.object({ status: z.literal("open"), today: date }),
      z.object({ status: z.literal("done") }),
    ],
    "status muss open oder done sein.",
  ),
);

export const taskIdSchema = z.uuid();

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
