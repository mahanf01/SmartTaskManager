-- Neue Aufwandsstufe „mehrere Wochen“ (14 Tage) für große Projekte wie die Bachelorarbeit,
-- siehe requirements.md Kapitel 7.2 und #21.

alter table public.tasks drop constraint tasks_effort_check;
alter table public.tasks
  add constraint tasks_effort_check check (effort in ('small', 'half_day', 'day', 'multi_day', 'multi_week'));
