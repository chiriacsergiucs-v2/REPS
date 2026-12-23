-- transfer_import_batch compares set ids as uuids (Task 804; migration 20261231080500). The session id case is in
-- transfer_import.sql (D-401); here a reused set id, also by another account, is a conflict and stores nothing.
begin;
\ir _helpers.psql
select plan(6);

select tap.new_account('e8040000-0000-4000-8000-0000000000a1', 'setid-a@example.test');
select tap.new_account('e8040000-0000-4000-8000-0000000000a2', 'setid-b@example.test');
\set a '''e8040000-0000-4000-8000-0000000000a1'''
\set b '''e8040000-0000-4000-8000-0000000000a2'''

create function tap.import(p_sub uuid, p_session text, p_set text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.transfer_import_batch(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('fileFingerprint', repeat('ab', 32),
      'format', jsonb_build_object('delimiter', 'comma', 'dateOrder', 'ymd', 'decimalMark', 'point'),
      'columnMapping', '{"date": 0, "exercise": 1, "load": 2, "unit": 3, "reps": 4}'::jsonb,
      'newExercises', '[{"tempId": "new:0", "name": "Ramat"}]'::jsonb,
      'sessions', jsonb_build_array(jsonb_build_object('id', p_session, 'sessionDate', '2026-12-01',
        'entryZone', 'Europe/Bucharest', 'sets', jsonb_build_array(jsonb_build_object('id', p_set, 'exerciseRef', 'new:0',
          'position', 1, 'loadValue', '20', 'loadUnit', 'kg', 'reps', 5, 'excludedFromComparison', true,
          'rowNumber', 1)))),
      'rows', jsonb_build_array(jsonb_build_object('rowNumber', 1, 'fingerprint', p_session, 'outcome', 'imported',
        'sourceCells', jsonb_build_array('c')))))) -> 'value';
$$;

select is(tap.import(:a, 'e8040000-0000-4000-8000-000000000001', 'e8040000-0000-4000-8000-0000000000fa') #>> '{ok}',
  'true', 'precondition: the set is imported');
select is(tap.import(:a, 'e8040000-0000-4000-8000-000000000002', 'e8040000-0000-4000-8000-0000000000fa')
  #>> '{error,kind}', 'operation_conflict', 'a reused set id answers operation_conflict');
select is(tap.import(:b, 'e8040000-0000-4000-8000-000000000003', 'e8040000-0000-4000-8000-0000000000fa')
  #>> '{error,kind}', 'operation_conflict', 'also for another account (set ids are global, D-401)');
select is((select count(*) from public.strength_sessions where client_id in (:a, :b)), 1::bigint,
  'the refused imports stored no session');
select is((select count(*) from public.strength_exercises where client_id = :b), 0::bigint, 'and no exercise');

-- The predicate the command runs is answered by the primary key.
create function tap.plan_of(p_sql text) returns text language plpgsql as $$
declare v_line text; v_plan text := '';
begin
  set local enable_seqscan = off;
  for v_line in execute 'explain ' || p_sql loop v_plan := v_plan || v_line || E'\n'; end loop;
  reset enable_seqscan;
  return v_plan;
end $$;
select matches(tap.plan_of($q$ select 1 from public.strength_sets
    where id = any (array['e8040000-0000-4000-8000-0000000000fa']::text[]::uuid[]) $q$),
  'strength_sets_pkey', 'id = any (uuid[]) uses the primary key');

select * from finish();
rollback;
