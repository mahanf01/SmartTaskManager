import { handleErrors, json, parseJsonBody, validationError } from "@/lib/http";
import { requireUser } from "@/modules/auth/guard";
import { prioritize } from "@/modules/prioritization/prioritize";
import { createTask, listDoneTasks, listOpenTasks } from "@/modules/tasks/repository";
import { createTaskSchema, listTasksQuerySchema } from "@/modules/tasks/schemas";

// GET /api/tasks?status=open&today=YYYY-MM-DD – offene Aufgaben sortiert (US5)
// GET /api/tasks?status=done – erledigte Aufgaben, zuletzt erledigte zuerst (US6)
export function GET(request: Request) {
  return handleErrors(async () => {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const params = Object.fromEntries(new URL(request.url).searchParams);
    const query = listTasksQuerySchema.safeParse(params);
    if (!query.success) return validationError(query.error);

    if (query.data.status === "done") {
      return json({ tasks: await listDoneTasks(auth.supabase, auth.user.id) });
    }
    const open = await listOpenTasks(auth.supabase, auth.user.id);
    return json({ tasks: prioritize(open, query.data.today) });
  });
}

// POST /api/tasks – Aufgabe anlegen (US2–US4)
export function POST(request: Request) {
  return handleErrors(async () => {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody(request, createTaskSchema);
    if (!body.ok) return body.response;

    return json(await createTask(auth.supabase, auth.user.id, body.data), 201);
  });
}
