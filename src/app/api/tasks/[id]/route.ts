import { errors, handleErrors, json, noContent, parseJsonBody } from "@/lib/http";
import { requireUser } from "@/modules/auth/guard";
import { deleteTask, updateTask } from "@/modules/tasks/repository";
import { taskIdSchema, updateTaskSchema } from "@/modules/tasks/schemas";

// PATCH /api/tasks/{id} – ändern, Frist entfernen, abhaken, Abhaken rückgängig (US3, US4, US6, US7)
export function PATCH(request: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  return handleErrors(async () => {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    // Keine gültige UUID: 404 wie bei fremden Aufgaben, damit nichts über IDs verraten wird
    const id = taskIdSchema.safeParse((await ctx.params).id);
    if (!id.success) return errors.notFound();

    const body = await parseJsonBody(request, updateTaskSchema);
    if (!body.ok) return body.response;

    const task = await updateTask(auth.supabase, auth.user.id, id.data, body.data);
    return task ? json(task) : errors.notFound();
  });
}

// DELETE /api/tasks/{id} – Aufgabe löschen (US7); die Bestätigung passiert in der Oberfläche
export function DELETE(_request: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  return handleErrors(async () => {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const id = taskIdSchema.safeParse((await ctx.params).id);
    if (!id.success) return errors.notFound();

    return (await deleteTask(auth.supabase, auth.user.id, id.data)) ? noContent() : errors.notFound();
  });
}
