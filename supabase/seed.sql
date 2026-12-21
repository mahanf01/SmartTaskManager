-- Demo-Daten nur für die lokale Datenbank (npx supabase start / db reset).
-- Wird nie in der Cloud ausgeführt. Login: demo@example.com / demo1234
-- Fristen sind relativ zum Tag, an dem der Seed läuft (erster Start oder npm run db:reset).

do $$
declare
  uid uuid := '00000000-0000-4000-8000-000000000001';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
    'demo@example.com', extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), uid, uid::text,
    jsonb_build_object('sub', uid::text, 'email', 'demo@example.com', 'email_verified', true),
    'email', now(), now(), now()
  );

  -- Offene Aufgaben: Frist und Erstellung in Tagen relativ zu heute
  insert into public.tasks (user_id, title, due_date, importance, effort, progress, time_sensitivity, created_at)
  select uid, title, current_date + due, importance, effort, progress, sensitivity, now() - make_interval(days => age)
  from (values
    ('Bachelorarbeit schreiben',          69,   10, 'multi_week', 30, 'low',    49),
    ('Klausur Mathematik lernen',          9,    9, 'multi_day',  40, 'low',    14),
    ('Präsentation PAI vorbereiten',       3,    8, 'day',        60, 'normal',  8),
    ('Miete überweisen',                   2,    9, 'small',       0, 'high',    4),
    ('Küche putzen',                       1,    4, 'small',       0, 'high',    1),
    ('Literaturrecherche Seminararbeit',  -1,    7, 'day',        70, 'normal', 11),
    ('Geburtstagsgeschenk kaufen',         2,    6, 'half_day',   50, 'normal', 18),
    ('Steuererklärung machen',            41,    7, 'half_day',   20, 'normal', 31),
    ('Rezept in der Apotheke einlösen',   null,  6, 'small',       0, 'high',    3),
    ('Dachboden entrümpeln',              null,  3, 'multi_day',  10, 'low',    67),
    ('Roman fertig lesen',                null,  2, 'multi_week', 40, 'low',    41),
    ('Fahrrad reparieren',                 6,    5, null,          0, 'normal',  2)
  ) as t(title, due, importance, effort, progress, sensitivity, age);

  -- Erledigte Aufgaben: daraus lernen die persönlichen AI-Vorschläge
  insert into public.tasks (user_id, title, due_date, importance, effort, progress, time_sensitivity, created_at, completed_at)
  select uid, title, current_date + due, importance, effort, 100, sensitivity,
         now() - make_interval(days => age), (current_date + done) + time '16:30'
  from (values
    ('Wohnung staubsaugen',                  -3,   3, 'small',     'high',    5,  -3),
    ('Bewerbung für Praktikum schreiben',    -4,   8, 'day',       'normal', 13,  -5),
    ('Arzttermin vereinbaren',               null, 6, 'small',     'normal',  8,  -7),
    ('Hausübung Statistik abgeben',          -6,   7, 'half_day',  'high',   10,  -6),
    ('Altpapier wegbringen',                 null, 2, 'small',     'high',    2,  -1),
    ('Lebenslauf aktualisieren',             null, 5, 'half_day',  'low',    24,  -9),
    ('Projektbericht Phase 2 fertigstellen', -11,  9, 'multi_day', 'normal', 21, -12)
  ) as t(title, due, importance, effort, sensitivity, age, done);
end $$;
