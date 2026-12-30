-- C-ST-53 (F-096), migration 20261231420000: strength_recent_records answers the heaviest counted set of the most
-- recently trained exercises, own rows only. Synthetic accounts only (FX-01, FX-02, FX-04).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(13);

-- Exercises of c2 beside the fixture's "Ramat cu haltera" (heaviest 32.5 kg, last trained 8 Dec):
-- A: 100 lb (45.36 kg) on 1 Nov beats 45 kg on 3 Nov; an excluded 300 kg and a deleted 200 kg do not count.
-- B: 50 kg on 1 Nov and again on 3 Nov, a tie. C: only a load of 0, trained last. D: trained 9 Dec.
insert into public.strength_exercises (id, client_id, name, name_key)
select ('42000000-0000-4000-8000-0000000000' || k || '1')::uuid, '7e000000-0000-4000-8000-0000000000c2',
  'Exercitiu ' || k, 'exercitiu ' || k
from unnest(array['a', 'b', 'c', 'd']) k;
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, revision, created_operation_id, deleted_at)
select ('42000000-0000-4000-8000-0000000000' || k)::uuid, '7e000000-0000-4000-8000-0000000000c2', d::date,
  'Europe/Bucharest', 'logged', 1, gen_random_uuid(), case when k = '05' then now() end
from (values ('01', '2026-11-01'), ('03', '2026-11-03'), ('05', '2026-11-05'), ('09', '2026-12-09')) v(k, d);
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps, excluded_from_comparison)
select ('42000000-0000-4000-8000-00000000' || v.id)::uuid, ('42000000-0000-4000-8000-0000000000' || v.s)::uuid,
  '7e000000-0000-4000-8000-0000000000c2', ('42000000-0000-4000-8000-0000000000' || v.e || '1')::uuid, v.p,
  v.load, v.unit, 5, v.excluded
from (values
  ('0001', '01', 'a', 1, 100::numeric, 'lb', false), ('0002', '01', 'b', 2, 50, 'kg', false),
  ('0003', '03', 'a', 1, 45, 'kg', false), ('0004', '03', 'a', 2, 300, 'kg', true),
  ('0005', '03', 'b', 3, 50, 'kg', false), ('0006', '05', 'a', 1, 200, 'kg', false),
  ('0007', '09', 'c', 1, 0, 'kg', false), ('0008', '09', 'd', 2, 10, 'kg', false)
) v(id, s, e, p, load, unit, excluded);

create function tap.rec(p_sub uuid, p_count text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_recent_records(%s)', p_count)) $$;
create function tap.row_of(p jsonb, p_key text) returns jsonb language sql as $$
  select e from jsonb_array_elements(p) e where e ->> 'exerciseId' = '42000000-0000-4000-8000-0000000000' || p_key || '1' $$;
create temp table all_rows as select tap.rec(:c2, '10') as r;
grant select on all_rows to authenticated;

select is(tap.as_role('anon', null, 'select public.strength_recent_records(3)') ->> 'sqlstate', '42501',
  'T-020 anon cannot run the records read');
select is((select jsonb_agg(e ->> 'exerciseId' order by o) from all_rows, jsonb_array_elements(r) with ordinality x(e, o)),
  '["42000000-0000-4000-8000-0000000000d1", "7e0e0000-0000-4000-8000-0000000000c2", "42000000-0000-4000-8000-0000000000a1", "42000000-0000-4000-8000-0000000000b1"]'::jsonb,
  'most recently trained first; an exercise with only a load of 0 is left out');
select is((select tap.row_of(r, 'a') from all_rows),
  jsonb_build_object('exerciseId', '42000000-0000-4000-8000-0000000000a1', 'sessionId',
    '42000000-0000-4000-8000-000000000001', 'sessionDate', '2026-11-01', 'setId',
    '42000000-0000-4000-8000-000000000001', 'loadValue', '100', 'loadUnit', 'lb'),
  'lb is compared in kg; excluded and deleted sets do not count');
select is((select tap.row_of(r, 'b') ->> 'sessionDate' from all_rows), '2026-11-01', 'a tie keeps the earlier set');
select is((select r #>> '{1,loadValue}' from all_rows)::numeric, 32.5, 'the fixture exercise answers its heaviest set');
select is(tap.rec(:c2, '2'), (select jsonb_build_array(r -> 0, r -> 1) from all_rows), 'the count bounds the answer');
select is(tap.rec(:c2, '0'), '[]'::jsonb, 'count 0 answers []');
select is(tap.rec(:c2, '-1'), '{"ok": false, "error": {"kind": "invalid", "field": "count", "code": "negative"}}'::jsonb,
  'a negative count answers typed invalid');
select is(tap.rec(:t, '10'), '[]'::jsonb, 'BR-025 a trainer with a grant reads nothing of a client here');
select is(tap.rec(:t2, '10'), '[]'::jsonb, 'an unconnected trainer reads nothing');
select is(jsonb_array_length(tap.rec(:c3, '10')), 1, 'another athlete gets only their own exercise');
select is(tap.rec(:c3, '10') #>> '{0,exerciseId}', '7e0e0000-0000-4000-8000-0000000000c3', 'and it is theirs');
select is(tap.rec(null, '10'), '[]'::jsonb, 'a call without a subject answers nothing');

select * from finish();
rollback;
