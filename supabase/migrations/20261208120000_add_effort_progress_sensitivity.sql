-- Aufwand, Fortschritt und Zeitempfindlichkeit (requirements.md, US12 und US13), siehe docs/data-model.md
-- Bestehende Aufgaben bekommen die neutralen Standardwerte und werden genauso sortiert wie vorher.

alter table public.tasks
  add column effort           text check (effort in ('small', 'half_day', 'day', 'multi_day')),
  add column progress         smallint not null default 0 check (progress between 0 and 100 and progress % 10 = 0),
  add column time_sensitivity text not null default 'normal' check (time_sensitivity in ('low', 'normal', 'high'));

-- Rechte und RLS gelten für die ganze Tabelle und damit auch für die neuen Spalten.
