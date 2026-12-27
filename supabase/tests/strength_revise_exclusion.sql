-- Undo of a deleted set of a confirmed session keeps its `excludedFromComparison` flag (D-342, audit P5-03; migration
-- 20261231130300): the flag is taken when strength_revise_session inserts a set and never changes an existing one.
-- Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(8);

select tap.new_account('5e000000-0000-4000-8000-000000000001', 'excl@example.test');
\set c '''5e000000-0000-4000-8000-000000000001'''
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('5e0e0000-0000-4000-8000-000000000001', :c, 'Ramat sintetic', 'ramat sintetic');

create function tap.st(p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', '5e000000-0000-4000-8000-000000000001', p_sql) -> 'value' $$;
create function tap.set(p_n int, p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('id', ('5e5e0000-0000-4000-8000-00000000000' || p_n)::uuid,
    'exerciseId', '5e0e0000-0000-4000-8000-000000000001', 'position', p_n, 'loadValue', '30', 'loadUnit', 'kg',
    'reps', 8) || p_extra $$;
create function tap.revise(p_base int, p_sets jsonb) returns jsonb language sql as $$
  select tap.st(format('select public.strength_revise_session(gen_random_uuid(), %L::uuid, %L::int, %L::jsonb)',
    '5e500000-0000-4000-8000-000000000001', p_base,
    jsonb_build_object('sessionDate', '2026-12-08', 'sets', p_sets))) $$;
create function tap.excluded(p_n int) returns boolean language sql as $$
  select excluded_from_comparison from public.strength_sets
   where id = ('5e5e0000-0000-4000-8000-00000000000' || p_n)::uuid $$;

select is(tap.st(format('select public.strength_finish_session(gen_random_uuid(), %L::jsonb)', jsonb_build_object(
  'id', '5e500000-0000-4000-8000-000000000001', 'sessionDate', '2026-12-08', 'entryZone', 'Europe/Bucharest',
  'sets', jsonb_build_array(tap.set(1), tap.set(2))))) ->> 'ok', 'true', 'a session of two sets is confirmed');
update public.strength_sets set excluded_from_comparison = true where id = '5e5e0000-0000-4000-8000-000000000002';

select is(tap.revise(1, jsonb_build_array(tap.set(1))) ->> 'ok', 'true', 'the excluded set is deleted');
select is(tap.revise(2, jsonb_build_array(tap.set(1), tap.set(2, '{"excludedFromComparison": true}'))) ->> 'ok', 'true',
  'P5-03 Undo inserts it again');
select is(tap.excluded(2), true, 'P5-03 still excluded');
select is(tap.revise(3, jsonb_build_array(tap.set(1, '{"excludedFromComparison": true}'),
  tap.set(2, '{"excludedFromComparison": false}'), tap.set(3))) ->> 'ok', 'true', 'a revision with flags and a new set');
select is(jsonb_build_array(tap.excluded(1), tap.excluded(2), tap.excluded(3)), '[false, true, false]'::jsonb,
  'an existing set keeps its stored flag; a new set without the field is counted');
select is(tap.revise(4, jsonb_build_array(tap.set(1), tap.set(4, '{"excludedFromComparison": "yes"}')))
  -> 'error', '{"kind": "invalid", "field": "sets", "code": "invalid_set", "position": 2}'::jsonb,
  'a flag that is not a boolean is refused with its position');
select is((select count(*) from public.strength_sets where session_id = '5e500000-0000-4000-8000-000000000001'),
  3::bigint, 'and nothing changes');

select * from finish();
rollback;
