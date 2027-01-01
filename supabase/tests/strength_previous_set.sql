-- Previous set of an exercise (Task 200; strength_previous_set, strength_sessions.routine_id), migration 20261231093100.
-- Owner only, matching routine wins, fallback marked fromOtherRoutine, null routine unmarked, deleted session skipped,
-- unresolved import row never returned, additive column, index leads with client_id. T-010, T-199, T-203, T-204.
-- Synthetic accounts only (FX-01, FX-04): c2 shares workouts with trainer T; its fixture exercise has 7 and 8 December sets.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(16);

\set ex '''7e0e0000-0000-4000-8000-0000000000c2'''
\set r1 '''20000000-0000-4000-8000-000000000001'''
\set r9 '''20000000-0000-4000-8000-000000000009'''

create function tap.prev(p_sub uuid, p_ex uuid, p_routine uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_previous_set(%L::uuid, %L::uuid)', p_ex, p_routine)) $$;

select is(tap.as_role('anon', null, 'select public.strength_previous_set(gen_random_uuid(), null)') ->> 'sqlstate', '42501',
  'T-204 anon cannot run the read');
select is(tap.prev(:c2, :ex, null) - 'sessionId',
  '{"sessionDate": "2026-12-08", "loadValue": "32.5", "loadUnit": "kg", "reps": 8, "fromOtherRoutine": false}'::jsonb,
  'a null routine answers the latest session''s highest-position set, unmarked');
select is(tap.prev(:c2, :ex, :r1) ->> 'fromOtherRoutine', 'true', 'a session with no routine counts as another routine');

-- The two routines the sessions follow: routine_id references the owner's routines.
insert into public.strength_routines (id, client_id, set_by, name) values
  (:r1, :c2, :c2, 'Rutina A'), ('20000000-0000-4000-8000-000000000002', :c2, :c2, 'Rutina B');
update public.strength_sessions set routine_id = '20000000-0000-4000-8000-000000000001' where id = tap.s('c2', 7);
update public.strength_sessions set routine_id = '20000000-0000-4000-8000-000000000002' where id = tap.s('c2', 8);
select is(tap.prev(:c2, :ex, :r1) - 'sessionId',
  '{"sessionDate": "2026-12-07", "loadValue": "30", "loadUnit": "kg", "reps": 8, "fromOtherRoutine": false}'::jsonb,
  'the matching routine wins over a newer other one');
select is(tap.prev(:c2, :ex, :r9) - 'sessionId' - 'loadUnit' - 'loadValue' - 'reps',
  '{"sessionDate": "2026-12-08", "fromOtherRoutine": true}'::jsonb, 'with no match the latest set is marked fromOtherRoutine');

update public.strength_sessions set deleted_at = now() where id = tap.s('c2', 7);
select is(tap.prev(:c2, :ex, :r1) ->> 'sessionDate', '2026-12-08', 'a deleted session is skipped');

select is(tap.prev(:t, :ex, null), 'null'::jsonb, 'T-010 the trainer with a workouts grant gets null');
select is(tap.prev(:c3, :ex, null), 'null'::jsonb, 'a second account gets null');
select is(tap.prev(:c2, gen_random_uuid(), null), 'null'::jsonb, 'an exercise with no set gets null');

-- An import row left unresolved never became a set.
select tap.call(:c2, format('select public.transfer_import_batch(gen_random_uuid(), %L::jsonb)', jsonb_build_object(
  'fileFingerprint', repeat('ab', 32), 'format', '{"delimiter": "comma", "dateOrder": "ymd", "decimalMark": "point"}'::jsonb,
  'columnMapping', '{"date": 0, "exercise": 1, "load": 2, "unit": 3, "reps": 4}'::jsonb, 'newExercises', '[]'::jsonb,
  'sessions', jsonb_build_array(jsonb_build_object('id', '20000000-0000-4000-8000-0000000000a1', 'sessionDate', '2026-12-09',
    'entryZone', 'Europe/Bucharest', 'sets', jsonb_build_array(jsonb_build_object('id', '20000000-0000-4000-8000-0000000000a2',
    'exerciseRef', :ex, 'position', 1, 'loadValue', '40', 'loadUnit', 'kg', 'reps', 5, 'excludedFromComparison', true,
    'rowNumber', 1)))),
  'rows', '[{"rowNumber": 1, "fingerprint": "p1", "outcome": "imported", "sourceCells": ["a"]},
    {"rowNumber": 2, "fingerprint": "p2", "outcome": "unresolved_exercise", "unresolvedLabel": "Necunoscut"}]'::jsonb)));
select is((select count(*) from public.transfer_import_rows where client_id = :c2 and unresolved_label = 'Necunoscut'), 1::bigint,
  'control: the import kept the unresolved row');
select is(tap.prev(:c2, :ex, null) ->> 'loadValue', '40', 'control: the imported set of the linked row is returned');
select tap.call(:c2, 'select public.strength_create_exercise(gen_random_uuid(), ''Necunoscut'')');
select is(tap.prev(:c2, (select id from public.strength_exercises where client_id = :c2 and name = 'Necunoscut'), null), 'null'::jsonb,
  'the unresolved import row is never returned');

select col_is_null('public', 'strength_sessions', 'routine_id', 'the column is additive: nullable');
select col_hasnt_default('public', 'strength_sessions', 'routine_id', 'with no default, so existing rows stay null');
select ok(exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
  where i.indexrelid = 'public.strength_sessions_client_routine'::regclass and a.attname = 'client_id'),
  'T-199 the routine index leads with client_id');
select ok((select not prosecdef and 'search_path=""' = any (proconfig) from pg_proc
  where oid = 'public.strength_previous_set(uuid,uuid)'::regprocedure), 'T-203 an invoker read with a fixed search path');

select * from finish();
rollback;
