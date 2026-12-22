-- Import row caps (Task 850, Question 839; Task 875): transfer_import_batch refuses more than 5,000 rows or new
-- exercises and transfer_import_activities more than 5,000 activities with a typed `too_many`, before any write
-- (migrations 20261231091600 and 20261231093200). 5,000 passes the cap and reaches the next check. Synthetic account only.
begin;
\ir _helpers.psql
select plan(7);

select tap.new_account('85000000-0000-4000-8000-000000000001', 'caps@example.test');
\set c '''85000000-0000-4000-8000-000000000001'''

create function tap.batch(p_rows int, p_new int default 0, p_outcome text default 'duplicate') returns jsonb language sql as $$
  select jsonb_build_object('fileFingerprint', repeat('ab', 32),
    'format', '{"delimiter": "semicolon", "dateOrder": "dmy", "decimalMark": "comma"}'::jsonb,
    'columnMapping', '{"date": 0, "exercise": 1, "load": 2, "unit": 3, "reps": 4}'::jsonb,
    'rows', (select jsonb_agg(jsonb_build_object('rowNumber', i, 'fingerprint', 'f' || i, 'outcome', p_outcome)
                || case when p_outcome = 'imported' then '{"sourceCells": ["c"]}'::jsonb else '{}'::jsonb end)
             from generate_series(1, p_rows) i),
    'newExercises', coalesce((select jsonb_agg(jsonb_build_object('tempId', 'new:' || i, 'name', 'Exercitiu ' || i))
             from generate_series(1, p_new) i), '[]'::jsonb),
    'sessions', '[]'::jsonb) $$;
create function tap.imp(p_fn text, p_sub uuid, p_op uuid, p_payload jsonb) returns jsonb language plpgsql as $$
begin
  drop table if exists tap_payload;
  create temp table tap_payload (p jsonb);
  insert into tap_payload values (p_payload);
  grant select on tap_payload to authenticated;
  return tap.as_role('authenticated', p_sub, format('select public.%I(%L::uuid, (select p from tap_payload))', p_fn, p_op))
    #> '{value}';
end $$;
create function tap.acts(p_n int, p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('activities', (select jsonb_agg(jsonb_build_object('source', 'Sursa', 'sourceRef', 'r' || i,
    'startedAt', '2026-12-07T08:00:00Z') || p_extra) from generate_series(1, p_n) i)) $$;
create function tap.written() returns bigint language sql as $$
  select (select count(*) from public.strength_sessions where client_id = '85000000-0000-4000-8000-000000000001')
       + (select count(*) from public.strength_exercises where client_id = '85000000-0000-4000-8000-000000000001')
       + (select count(*) from public.transfer_import_batches where client_id = '85000000-0000-4000-8000-000000000001')
       + (select count(*) from public.transfer_imported_activities where client_id = '85000000-0000-4000-8000-000000000001') $$;

select is(tap.imp('transfer_import_batch', :c, gen_random_uuid(), tap.batch(5001)) #>> '{error,code}', 'too_many',
  'Question 839 5,001 rows answer too_many');
select is(tap.imp('transfer_import_batch', :c, gen_random_uuid(), tap.batch(5000)) #>> '{error,code}', 'nothing_to_import',
  'Question 839 5,000 rows pass the cap and reach the next check');
select is(tap.imp('transfer_import_batch', :c, gen_random_uuid(), tap.batch(1, 5001, 'imported')) #>> '{error,code}', 'too_many',
  'Task 875 5,001 new exercises answer too_many');
select is(tap.imp('transfer_import_batch', :c, gen_random_uuid(), tap.batch(1, 5000, 'imported')) #>> '{error,code}',
  'invalid_session', 'Task 875 5,000 new exercises pass the cap and reach the session check');
select is(tap.imp('transfer_import_activities', :c, gen_random_uuid(), tap.acts(5001)) -> 'error',
  '{"kind": "invalid", "field": "activities", "code": "too_many"}'::jsonb, 'Question 839 5,001 activities answer too_many');
select is(tap.imp('transfer_import_activities', :c, gen_random_uuid(), tap.acts(5000, '{"source": ""}')) #>> '{error,field}',
  'source', 'Question 839 5,000 activities pass the cap and reach the value check');
select is(tap.written(), 0::bigint, 'the refused calls wrote no session, exercise, batch or activity');

select * from finish();
rollback;
