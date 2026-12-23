-- Weekly strength summary (PT-418; PF-052 over F-008 and F-045): the server half of the weekly strength summary.
-- Synthetic accounts only. Authorization first: the view is owner-only, a trainer with an active workouts grant reads
-- no row. Weeks start on Monday (D-334) and follow the session date; excluded sets stay excluded (BR-016).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(8);

select tap.new_account('f9700000-0000-4000-8000-0000000000a1', 'sweek-owner@example.test');
select tap.new_account('f9700000-0000-4000-8000-0000000000a2', 'sweek-other@example.test');
\set n  '''f9700000-0000-4000-8000-0000000000a1'''
\set o  '''f9700000-0000-4000-8000-0000000000a2'''

insert into public.strength_exercises (id, client_id, name, name_key)
values ('f9700000-0000-4000-8000-0000000000e1', :n, 'Genuflexiuni', 'genuflexiuni');
-- Sessions: Sun 6 Dec (week of 30 Nov), Mon 7 Dec and Sun 13 Dec (week of 7 Dec, the last one deleted), Tue 8 Dec of
-- the other account.
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id, deleted_at)
values
  ('f9700000-0000-4000-8000-000000000001', :n, '2026-12-06', 'Europe/Bucharest', 'logged', gen_random_uuid(), null),
  ('f9700000-0000-4000-8000-000000000002', :n, '2026-12-07', 'Europe/Bucharest', 'logged', gen_random_uuid(), null),
  ('f9700000-0000-4000-8000-000000000003', :n, '2026-12-13', 'Europe/Bucharest', 'logged', gen_random_uuid(), now());
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps,
  excluded_from_comparison)
values
  (gen_random_uuid(), 'f9700000-0000-4000-8000-000000000001', :n, 'f9700000-0000-4000-8000-0000000000e1', 1, 60, 'kg', 5, false),
  (gen_random_uuid(), 'f9700000-0000-4000-8000-000000000002', :n, 'f9700000-0000-4000-8000-0000000000e1', 1, 60, 'kg', 8, false),
  (gen_random_uuid(), 'f9700000-0000-4000-8000-000000000002', :n, 'f9700000-0000-4000-8000-0000000000e1', 2, 135, 'lb', 6, false),
  (gen_random_uuid(), 'f9700000-0000-4000-8000-000000000002', :n, 'f9700000-0000-4000-8000-0000000000e1', 3, 20, 'kg', 12, true),
  (gen_random_uuid(), 'f9700000-0000-4000-8000-000000000003', :n, 'f9700000-0000-4000-8000-0000000000e1', 1, 60, 'kg', 9, false);

create function tap.week(p_sub uuid, p_week date) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format($q$ select jsonb_build_object('sessions', session_count,
    'sets', set_count, 'reps', rep_count) from public.strength_week_summary where week_start = %L::date $q$,
    p_week))->'value';
$$;

-- AC (1): the Sunday session belongs to the week of 30 Nov, the Monday session to the week of 7 Dec.
select is(tap.week(:n, '2026-11-30'), '{"sessions":1,"sets":1,"reps":5}'::jsonb, 'the week of 30 Nov holds the Sunday session');
-- AC (2), BR-016: the excluded set (12 reps) is not counted; kg and lb sets are counted, not converted or combined.
select is(tap.week(:n, '2026-12-07'), '{"sessions":1,"sets":2,"reps":14}'::jsonb,
  'the week of 7 Dec counts the two sets that are not excluded, and not the deleted session');
select is(tap.as_role('authenticated', :n, $$ select count(*) from public.strength_week_summary $$)->'value', '2'::jsonb,
  'a week whose only session is deleted has no row');
-- A session whose sets are all excluded still counts as a session.
update public.strength_sets set excluded_from_comparison = true where session_id = 'f9700000-0000-4000-8000-000000000001';
select is(tap.week(:n, '2026-11-30'), '{"sessions":1,"sets":0,"reps":0}'::jsonb,
  'a session with every set excluded counts as a session with no sets');
-- AC (1), QG-13, D-409: another account and a trainer with a workouts grant read no row.
select is(tap.as_role('authenticated', :o, $$ select count(*) from public.strength_week_summary $$)->'value', '0'::jsonb,
  'another account reads no weekly strength row');
select is(tap.as_role('authenticated', :t, $$ select count(*) from public.strength_week_summary $$)->'value', '0'::jsonb,
  'a trainer reads no weekly strength row');
select is(tap.as_role('anon', null, $$ select count(*) from public.strength_week_summary $$)#>> '{sqlstate}', '42501',
  'the signed-out role cannot read the view');

-- The reps of a week are a bigint (migration 20261231095500): three sets of 999,999,999 reps pass the integer maximum.
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps)
select gen_random_uuid(), 'f9700000-0000-4000-8000-000000000002', :n, 'f9700000-0000-4000-8000-0000000000e1', i, 1, 'kg',
       999999999 from generate_series(4, 6) i;
select is(tap.week(:n, '2026-12-07'), '{"sessions":1,"sets":5,"reps":3000000011}'::jsonb,
  'a week total above the integer maximum is read, not raised');

select * from finish();
rollback;
