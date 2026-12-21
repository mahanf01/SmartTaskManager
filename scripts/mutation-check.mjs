// Mutationstest (docs/testing.md, Kapitel 4): baut nacheinander typische Fehler ein und prüft,
// ob die Tests sie finden. Jede Datei wird danach wiederhergestellt.
// Start: npm run test:mutations (dauert ca. 1 Minute)

import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const MUTATIONS = [
  ["M1 Gewichtung 0,6/0,4 vertauscht", "src/modules/prioritization/prioritize.ts",
    "return 6 * importance + 4 * urgencyValue;", "return 4 * importance + 6 * urgencyValue;"],
  ["M2 Frist heute: <= zu < (äquivalent, darf grün bleiben)", "src/modules/prioritization/prioritize.ts",
    "if (daysLeft <= 0) return 10;", "if (daysLeft < 0) return 10;"],
  ["M3 Content-Type-Prüfung (CSRF) entfernt", "src/lib/http.ts",
    'if (!contentType.toLowerCase().startsWith("application/json")) {', "if (false) {"],
  ["M4 Cache-Control entfernt", "src/lib/http.ts",
    'const NO_STORE = { "Cache-Control": "private, no-store" };', "const NO_STORE = {};"],
  ["M5 Cookies nicht mehr HttpOnly", "src/modules/auth/cookies.ts", "httpOnly: true,", "httpOnly: false,"],
  ["M6 Abhaken setzt kein Datum", "src/modules/tasks/repository.ts",
    "changes.completed_at = input.completed ? new Date().toISOString() : null;", "changes.completed_at = null;"],
  ["M7 RLS in der Migration ausgeschaltet", "supabase/migrations/20261207120000_create_tasks.sql",
    "alter table public.tasks enable row level security;", "-- RLS aus"],
  ["M8 Filter user_id bei offenen Aufgaben entfernt", "src/modules/tasks/repository.ts",
    '    .eq("user_id", userId)\n    .is("completed_at", null);', '    .is("completed_at", null);'],
  ["M9 Erledigte Liste falsch herum sortiert", "src/modules/tasks/repository.ts",
    '.order("completed_at", { ascending: false })', '.order("completed_at", { ascending: true })'],
  ["M10 Passwortprüfung beim Konto löschen übersprungen", "src/app/api/account/route.ts",
    "if (!check.ok) return authErrorResponse(check.reason);", ""],
  ["M11 Constraint Wichtigkeit entfernt", "supabase/migrations/20261207120000_create_tasks.sql",
    "check (importance between 1 and 10)", ""],
  ["M12 Fix R2 rückgängig (Tageszeit nach Wochentag)", "src/modules/suggestions/parse-due-date.ts",
    "WEEKDAY}${DAYTIME}`, (m, today) =>\n    nextWeekday", "WEEKDAY}`, (m, today) =>\n    nextWeekday"],
  ["M13 Titel in der API bis 2000 statt 200 Zeichen", "src/modules/tasks/schemas.ts", ".max(200,", ".max(2000,"],
  ["M14 Fix R9 rückgängig (alte Vorschläge bleiben stehen)", "src/components/TaskForm.tsx",
    "if (active) onSuggestion(suggestion);", "if (active && suggestion) onSuggestion(suggestion);"],
  ["M15 Selbst geänderte Felder werden überschrieben", "src/components/TaskForm.tsx",
    "AI_FIELDS.filter((field) => !touched.current.has(field))", "AI_FIELDS.filter(() => true)"],
  ["M16 Fix R14 rückgängig („kann noch warten“ trotz knapper Zeit)", "src/lib/explain.ts",
    "task.dueDate && task.urgency === 1", "task.dueDate"],
];

let missed = 0;
for (const [name, file, from, to] of MUTATIONS) {
  const original = readFileSync(file, "utf8");
  if (original.split(from).length !== 2) throw new Error(`${name}: Stelle in ${file} nicht eindeutig gefunden`);
  writeFileSync(file, original.replace(from, to));
  try {
    const run = spawnSync("npx", ["vitest", "run"], { encoding: "utf8" });
    const failed = (run.stdout + run.stderr).split("\n").filter((l) => l.trim().startsWith("FAIL")).length;
    const caught = run.status !== 0;
    if (!caught && !name.startsWith("M2")) missed++;
    console.log(`${caught ? "erkannt      " : "NICHT erkannt"}  ${name}${caught ? ` (${failed} Tests rot)` : ""}`);
  } finally {
    writeFileSync(file, original);
  }
}
process.exitCode = missed > 0 ? 1 : 0;
