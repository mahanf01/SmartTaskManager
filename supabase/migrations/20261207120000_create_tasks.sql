-- Tabelle tasks mit Zugriffsregeln, siehe docs/data-model.md

create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  title        text not null check (title = btrim(title) and char_length(title) between 1 and 200),
  due_date     date,
  importance   smallint not null default 5 check (importance between 1 and 10),
  completed_at timestamptz,
  created_at   timestamptz not null default now()
);

-- Offene bzw. erledigte Aufgaben eines Nutzers schnell finden (NF2)
create index tasks_user_completed_idx on public.tasks (user_id, completed_at);

-- Rechte: nur angemeldete Nutzer, anonymer Zugriff ausgeschlossen
revoke all on public.tasks from anon;
grant select, insert, update, delete on public.tasks to authenticated;

-- Zugriffsregeln (zweite Schutzschicht, siehe architecture.md)
alter table public.tasks enable row level security;

create policy "Nutzer sieht eigene Aufgaben"
  on public.tasks for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Nutzer legt eigene Aufgaben an"
  on public.tasks for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Nutzer ändert eigene Aufgaben"
  on public.tasks for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Nutzer löscht eigene Aufgaben"
  on public.tasks for delete to authenticated
  using (user_id = (select auth.uid()));
