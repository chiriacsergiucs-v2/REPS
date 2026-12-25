-- Bounded strength session reads (Task 782, Task 875): strength_list_sessions(from, to, limit),
-- strength_list_exercise_sessions, strength_list_client_sessions(client, from, to, limit) and
-- strength_client_previous_sessions; migrations 20261231090100, 090300, 090400, 090500 and 093200. Synthetic accounts only
-- (FX-01, FX-02, FX-04): c2 and c4 share workouts with trainer T, c3 does not.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(40);

-- Sessions of c2 before the fixture's 7 and 8 December ones: 1 Dec (A included), 3 Dec (A excluded, B included),
-- 5 Dec (A, deleted). The viewed session (8 Dec) gets sets of A and B beside the fixture exercise.
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('78200000-0000-4000-8000-0000000000a1', '7e000000-0000-4000-8000-0000000000c2', 'Exercitiu A', 'exercitiu a'),
  ('78200000-0000-4000-8000-0000000000b1', '7e000000-0000-4000-8000-0000000000c2', 'Exercitiu B', 'exercitiu b');
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, revision, created_operation_id, deleted_at)
values
  ('78200000-0000-4000-8000-000000000001', '7e000000-0000-4000-8000-0000000000c2', '2026-12-01', 'Europe/Bucharest', 'logged', 1, gen_random_uuid(), null),
  ('78200000-0000-4000-8000-000000000003', '7e000000-0000-4000-8000-0000000000c2', '2026-12-03', 'Europe/Bucharest', 'logged', 1, gen_random_uuid(), null),
  ('78200000-0000-4000-8000-000000000005', '7e000000-0000-4000-8000-0000000000c2', '2026-12-05', 'Europe/Bucharest', 'logged', 1, gen_random_uuid(), now());
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps, excluded_from_comparison)
select gen_random_uuid(), s::uuid, '7e000000-0000-4000-8000-0000000000c2'::uuid, e::uuid, p, 20, 'kg', 5, x
from (values
  ('78200000-0000-4000-8000-000000000001', '78200000-0000-4000-8000-0000000000a1', 1, false),
  ('78200000-0000-4000-8000-000000000003', '78200000-0000-4000-8000-0000000000a1', 1, true),
  ('78200000-0000-4000-8000-000000000003', '78200000-0000-4000-8000-0000000000b1', 2, false),
  ('78200000-0000-4000-8000-000000000005', '78200000-0000-4000-8000-0000000000a1', 1, false),
  ('7e580000-0000-4000-8000-0000000000c2', '78200000-0000-4000-8000-0000000000a1', 3, false),
  ('7e580000-0000-4000-8000-0000000000c2', '78200000-0000-4000-8000-0000000000b1', 4, false)) v(s, e, p, x);

create function tap.own(p_sub uuid, p_limit text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_list_sessions(null, null, %s)', p_limit)) $$;
create function tap.ex(p_sub uuid, p_ex uuid, p_limit text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_list_exercise_sessions(%L::uuid, %s)', p_ex, p_limit)) $$;
create function tap.cl(p_sub uuid, p_client uuid, p_limit text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_list_client_sessions(%L::uuid, null, null, %s)', p_client, p_limit)) $$;
create function tap.prev(p_sub uuid, p_session uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_client_previous_sessions(%L::uuid)', p_session)) $$;
create function tap.dates(p jsonb) returns jsonb language sql as $$
  select coalesce(jsonb_agg(e ->> 'sessionDate' order by o), '[]') from jsonb_array_elements(p) with ordinality x(e, o) $$;
\set a '''78200000-0000-4000-8000-0000000000a1'''
\set neg '{"ok": false, "error": {"kind": "invalid", "field": "limit", "code": "negative"}}'

-- anon (T-020).
select is(tap.as_role('anon', null, 'select public.strength_list_sessions(null, null, 1)') ->> 'sqlstate', '42501',
  'T-020 anon cannot run the bounded own read');
select is(tap.as_role('anon', null, 'select public.strength_list_exercise_sessions(gen_random_uuid(), 1)') ->> 'sqlstate', '42501',
  'T-020 anon cannot run the per-exercise read');
select is(tap.as_role('anon', null, 'select public.strength_list_client_sessions(gen_random_uuid(), null, null, 1)') ->> 'sqlstate',
  '42501', 'T-020 anon cannot run the bounded trainer read');
select is(tap.as_role('anon', null, 'select public.strength_client_previous_sessions(gen_random_uuid())') ->> 'sqlstate', '42501',
  'T-020 anon cannot run the previous-sessions read');

-- Own bounded read: newest N, own rows only, null = all, 0 = [].
select is(tap.dates(tap.own(:c2, '2')), '["2026-12-08", "2026-12-07"]'::jsonb, 'Task 782 limit 2 answers the newest two');
select is(tap.dates(tap.own(:c2, 'null')), '["2026-12-08", "2026-12-07", "2026-12-03", "2026-12-01"]'::jsonb,
  'Task 782 a null limit answers all live sessions, the deleted one left out');
select is(tap.own(:c2, '0'), '[]'::jsonb, 'Task 875 limit 0 answers []');
select is((select count(*) from jsonb_array_elements(tap.own(:c2, 'null')) e where e ->> 'clientId' <> :c2), 0::bigint,
  'Task 782 only the caller''s own rows are answered');
select is(tap.own(:t, 'null'), '[]'::jsonb, 'BR-025 the trainer''s own bounded read holds nothing of a client');
select is(tap.own(:c2, '-1'), :'neg'::jsonb, 'Task 875 a negative limit answers typed invalid, no SQLSTATE');

-- Per exercise.
select is(tap.dates(tap.ex(:c2, :a, 'null')), '["2026-12-08", "2026-12-03", "2026-12-01"]'::jsonb,
  'Task 782 the exercise read lists its live sessions only, newest first');
select is((select count(*) from jsonb_array_elements(tap.ex(:c2, :a, 'null')) s, jsonb_array_elements(s -> 'sets') t
  where t ->> 'exerciseId' <> :a), 0::bigint, 'Task 782 each session carries only that exercise''s sets');
select is(jsonb_array_length(tap.ex(:c2, :a, 'null') #> '{0,sets}'), 1, 'Task 782 the viewed session carries its one set of A');
select is(tap.dates(tap.ex(:c2, :a, '1')), '["2026-12-08"]'::jsonb, 'Task 782 limit 1 answers the newest session');
select is(tap.ex(:c2, :a, '0'), '[]'::jsonb, 'Task 875 limit 0 answers []');
select is(tap.ex(:c2, :a, '-1'), :'neg'::jsonb, 'Task 875 a negative limit on the exercise read is typed invalid');
select is(tap.ex(:t, :a, 'null'), '[]'::jsonb, 'BR-025 the trainer with a grant reads nothing through the owner-only read');
select is(tap.ex(:c3, :a, 'null'), '[]'::jsonb, 'a foreign exercise answers []');
select is(tap.ex(:c2, gen_random_uuid(), 'null'), '[]'::jsonb, 'an unknown exercise answers []');

-- Trainer bounded read.
select is(tap.dates(tap.cl(:t, :c2, '1')), '["2026-12-08"]'::jsonb, 'Task 782 the trainer reads the newest session with limit 1');
select is(jsonb_array_length(tap.cl(:t, :c2, 'null')), 4, 'Task 782 a null limit answers all live sessions of the client');
select is(tap.cl(:t, :c2, '0'), '[]'::jsonb, 'Task 875 limit 0 answers []');
select is(tap.cl(:t, :c2, '-1'), :'neg'::jsonb, 'Task 875 a negative limit on the trainer read is typed invalid');
select is(tap.cl(:t, :c3, 'null'), '[]'::jsonb, 'T-010 workouts private: the bounded read answers []');
select is(tap.cl(:t, :c1, 'null'), '[]'::jsonb, 'T-010 a pending invitation reads nothing');
select is(tap.cl(:t2, :c2, 'null'), '[]'::jsonb, 'T-013 an unconnected trainer reads nothing');
select is(tap.cl(:c3, :c2, 'null'), '[]'::jsonb, 'T-018 another athlete reads nothing');

-- Previous comparable sessions of the viewed 8 December session: fixture exercise -> 7 Dec, B -> 3 Dec, A -> 1 Dec
-- (3 Dec holds only an excluded A set, 5 Dec is deleted).
select is(tap.dates(tap.prev(:t, tap.s('c2', 8))), '["2026-12-07", "2026-12-03", "2026-12-01"]'::jsonb,
  'Task 782 one previous session per exercise; excluded-only and deleted sessions are skipped');
select is((select jsonb_agg(jsonb_build_array(s ->> 'sessionDate', t ->> 'exerciseName') order by s ->> 'sessionDate')
  from jsonb_array_elements(tap.prev(:t, tap.s('c2', 8))) s, jsonb_array_elements(s -> 'sets') t),
  '[["2026-12-01", "Exercitiu A"], ["2026-12-03", "Exercitiu B"], ["2026-12-07", "Ramat cu haltera"]]'::jsonb,
  'Task 782 each previous session carries only the sets of the exercises it answers for, never an excluded one');
select is((select count(*) from jsonb_array_elements(tap.prev(:t, tap.s('c2', 8))) e where e ->> 'clientId' <> :c2), 0::bigint,
  'Task 782 no other client''s session is answered');
select is(tap.dates(tap.prev(:c2, tap.s('c2', 8))), '["2026-12-07", "2026-12-03", "2026-12-01"]'::jsonb,
  'the owner gets the same answer');
select is(tap.prev(:t, '78200000-0000-4000-8000-000000000005'), '[]'::jsonb, 'a deleted viewed session answers []');
select is(tap.prev(:t, tap.s('c3', 8)), '[]'::jsonb, 'T-010 workouts private: []');
select is(tap.prev(:t2, tap.s('c2', 8)), '[]'::jsonb, 'T-013 an unconnected trainer gets []');
select is(tap.prev(:c3, tap.s('c2', 8)), '[]'::jsonb, 'T-018 another athlete gets []');

select tap.revoke_workouts(:c2, :r2);
select is(tap.cl(:t, :c2, 'null'), '[]'::jsonb, 'BR-024 after revocation the bounded read is []');
select is(tap.prev(:t, tap.s('c2', 8)), '[]'::jsonb, 'BR-024 after revocation the previous read is []');
select is(jsonb_array_length(tap.own(:c2, 'null')), 4, 'the owner still reads her sessions');

-- Ledger P6-21: the day counts of c2's live sessions; the deleted 5 December session and excluded sets are not counted.
select is(tap.call(:c2, $$ select public.strength_daily_series('2026-12-01', '2026-12-05') $$),
  '[{"setCount": 1, "sessionDate": "2026-12-01", "sessionCount": 1}, {"setCount": 1, "sessionDate": "2026-12-03", "sessionCount": 1}]'::jsonb,
  'P6-21 sessions and counted sets per date');
select is(tap.call(:t, $$ select public.strength_daily_series('2026-12-01', '2026-12-08') $$), '[]'::jsonb,
  'P6-21 the series answers only the caller''s own sessions');

select * from finish();
rollback;
