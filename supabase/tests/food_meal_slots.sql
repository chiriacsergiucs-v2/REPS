-- food_meal_slots and food_save_meal_slots (Task 202; ADR-036; F-124 Personalisation), migration 20261231092900.
-- Owner-only. Synthetic accounts only: c3 shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(30);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'slots-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''

create function tap.slots(p_sub uuid, p_op uuid, p_in jsonb default '{}') returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_meal_slots(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create function tap.labels(p_client uuid) returns text[] language sql as $$
  select array_agg(label order by position) from public.food_meal_slots where client_id = p_client $$;
create function tap.sid(p_client uuid, p_label text) returns uuid language sql as $$
  select id from public.food_meal_slots where client_id = p_client and label = p_label $$;
create function tap.set_of(p_labels text[], p_base int) returns jsonb language sql as $$
  select jsonb_build_object('baseRevision', p_base, 'slots',
    (select jsonb_agg(jsonb_build_object('label', l) order by o) from unnest(p_labels) with ordinality x(l, o)));
$$;

select is(tap.as_role('anon', null, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')->>'sqlstate',
  '42501', 'T-020 anon cannot save');
select is(tap.as_role('anon', null, 'select count(*) from public.food_meal_slots')->>'sqlstate', '42501',
  'T-020 anon reads nothing');
select is(tap.slots(null, gen_random_uuid()) #>> '{error,kind}', 'unauthenticated', 'a save needs an actor');
select is(tap.slots(:nc, gen_random_uuid()) #>> '{error,kind}', 'consent_required', 'the consent gate refuses');

create temp table s1 as select tap.slots(:c3, '7e202000-0000-4000-8000-000000000001') r;
select is((select jsonb_path_query_array(r, '$.value.slots[*].label') from s1),
  '["Mic dejun", "Prânz", "Cină", "Gustări"]'::jsonb, 'first use seeds the four slots');
select is((select r #>> '{value,revision}' from s1), '1', 'at revision 1');
select tap.slots(:c3, gen_random_uuid());
select is(cardinality(tap.labels(:c3)), 4, 'a second first use does not seed again');
select is(tap.slots(:c3, '7e202000-0000-4000-8000-000000000001'), (select r from s1),
  'a replay by operation id answers the first result');
select is(tap.slots(:c3, '7e202000-0000-4000-8000-000000000001', '{"x": 1}') #>> '{error,kind}', 'operation_conflict',
  'the same id with another payload conflicts');

-- Rename, add, delete and reorder in one save: keep Prânz (renamed, first), Mic dejun, add Seara; drop two.
create temp table ids as select tap.sid(:c3, 'Prânz') as prz, tap.sid(:c3, 'Mic dejun') as mic;
create temp table s2 as select tap.slots(:c3, gen_random_uuid(), jsonb_build_object('baseRevision', 1, 'slots',
  jsonb_build_array(jsonb_build_object('id', (select prz from ids), 'label', '  Masa de pranz '),
    jsonb_build_object('id', (select mic from ids), 'label', 'Mic dejun'),
    jsonb_build_object('label', repeat('x', 40))))) r;
select is((select r #>> '{value,revision}' from s2), '2', 'a save bumps the revision');
select is(tap.labels(:c3), array['Masa de pranz', 'Mic dejun', repeat('x', 40)],
  'rename, reorder, add and delete; labels trimmed, 40 characters allowed');
select is(tap.sid(:c3, 'Masa de pranz'), (select prz from ids), 'a renamed slot keeps its id');

-- Refusals are typed and store nothing.
select is(tap.slots(:c3, gen_random_uuid(), tap.set_of(array['a', repeat('x', 41)], 2)) #> '{error}',
  '{"kind": "invalid", "field": "slots", "code": "too_long", "max": 40, "index": 2}'::jsonb, '41 characters are too long');
select is(tap.slots(:c3, gen_random_uuid(), tap.set_of(array['  '], 2)) #> '{error}',
  '{"kind": "invalid", "field": "slots", "code": "required", "index": 1}'::jsonb, 'a blank label is required');
select is(tap.slots(:c3, gen_random_uuid(), '{"baseRevision": 2, "slots": []}') #>> '{error,code}', 'required',
  'the set is never emptied');
select is(tap.slots(:c3, gen_random_uuid(), tap.set_of(array_fill('a'::text, array[51]), 2)) #>> '{error,code}',
  'too_many', '51 slots are too many');
select is(tap.slots(:c3, gen_random_uuid(), jsonb_build_object('baseRevision', 2, 'slots', jsonb_build_array(
    jsonb_build_object('id', (select mic from ids), 'label', 'a'),
    jsonb_build_object('id', (select mic from ids), 'label', 'b')))) #> '{error}',
  '{"kind": "invalid", "field": "slots", "code": "unknown", "index": 2}'::jsonb, 'a duplicate id is refused');
select tap.slots(:c4, gen_random_uuid());
select is(tap.slots(:c3, gen_random_uuid(), jsonb_build_object('baseRevision', 2, 'slots', jsonb_build_array(
    jsonb_build_object('id', tap.sid(:c4, 'Cină'), 'label', 'furt')))) #>> '{error,code}', 'unknown',
  'another owner''s id answers as unknown');
select is(tap.slots(:c3, gen_random_uuid(), '{"slots": [{"label": "a"}]}') #>> '{error,field}', 'baseRevision',
  'a missing base revision is invalid');
create temp table st as select tap.slots(:c3, gen_random_uuid(), tap.set_of(array['a'], 1)) r;
select is((select r #>> '{error,kind}' from st), 'stale_revision', 'an old base is stale');
select is((select r #>> '{error,currentRevision}' from st), '2', 'with the current revision');
select is(tap.labels(:c3), array['Masa de pranz', 'Mic dejun', repeat('x', 40)], 'refusals changed nothing');
select is(tap.labels(:c4), array['Mic dejun', 'Prânz', 'Cină', 'Gustări'], 'the other owner''s set is untouched');

-- Reads and direct writes.
select is(tap.call(:c3, 'select count(*) from public.food_meal_slots'), '3', 'the owner reads only her slots');
select is(tap.call(:t, 'select count(*) from public.food_meal_slots'), '0', 'T-010 the trainer reads no slot');
select is(tap.call(:t2, 'select count(*) from public.food_meal_slots'), '0', 'another account reads no slot');
select is(tap.as_role('authenticated', :c3, 'insert into public.food_meal_slots default values')->>'sqlstate', '42501',
  'T-018 direct insert refused');
select is(tap.as_role('authenticated', :c3, 'update public.food_meal_slots set label = ''z''')->>'sqlstate', '42501',
  'T-018 direct update refused');
select is(tap.as_role('authenticated', :c3, 'delete from public.food_meal_slots')->>'sqlstate', '42501',
  'T-018 direct delete refused');
select throws_ok(format($q$ insert into public.food_meal_slots (client_id, position, label, revision, last_operation_id)
    values (%L, 9, ' x', 1, gen_random_uuid()) $q$, '7e000000-0000-4000-8000-0000000000c3'), '23514', null,
  'the table refuses an untrimmed label');

select * from finish();
rollback;
