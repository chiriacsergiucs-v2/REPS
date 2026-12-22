-- food_meal_targets and food_set_meal_target (Task 208; F-106 Meal-level calorie and macro targets), migration
-- 20261231093400. Owner-only. Synthetic accounts only: c3 shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(33);

select tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)');
select tap.call(:c4, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)');
create temp table s as select
  (select id from public.food_meal_slots where client_id = :c3 and label = 'Mic dejun') as mine,
  (select id from public.food_meal_slots where client_id = :c3 and label = 'Prânz') as other_mine,
  (select id from public.food_meal_slots where client_id = :c4 and label = 'Mic dejun') as theirs;

create function tap.target(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_set_meal_target(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create function tap.input(p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('mealSlotId', (select mine from s), 'energyKcal', '500', 'effectiveFrom', '2026-12-08')
    || p_extra;
$$;
create function tap.refused(p_extra jsonb) returns jsonb language sql as $$
  select tap.target('7e000000-0000-4000-8000-0000000000c3', gen_random_uuid(), tap.input(p_extra)) #> '{error}';
$$;
create function tap.stored() returns bigint language sql as $$ select count(*) from public.food_meal_targets $$;

select is(tap.as_role('anon', null, 'select public.food_set_meal_target(gen_random_uuid(), ''{}''::jsonb)')->>'sqlstate',
  '42501', 'T-020 anon cannot save a target');
select is(tap.as_role('anon', null, 'select count(*) from public.food_meal_targets')->>'sqlstate', '42501',
  'T-020 anon reads nothing');
select is(tap.target(null, gen_random_uuid(), tap.input()) #>> '{error,kind}', 'unauthenticated', 'a save needs an actor');

-- Refusals are typed and store nothing.
select is(tap.refused(jsonb_build_object('mealSlotId', (select theirs from s))),
  '{"kind": "invalid", "field": "mealSlotId", "code": "unknown"}'::jsonb, 'another owner''s slot is unknown');
select is(tap.refused(jsonb_build_object('mealSlotId', gen_random_uuid())) ->> 'code', 'unknown', 'a random slot is unknown');
select is(tap.refused('{"mealSlotId": "abc"}') ->> 'code', 'unknown', 'a non-uuid slot is unknown');
select is(tap.refused(jsonb_build_object('energyKcal', v.x)),
  '{"kind": "invalid", "field": "energyKcal", "code": "required_positive"}'::jsonb, 'energyKcal ' || coalesce(v.x, 'null') || ' is refused')
from (values ('0'), ('-1'), ('abc'), (null)) v(x);
select is(tap.refused('{"energyKcal": "100000.1"}'),
  '{"kind": "invalid", "field": "energyKcal", "code": "too_large"}'::jsonb, 'energyKcal above 100000 is too large');
select is(tap.refused(jsonb_build_object(f.k, '-1')),
  jsonb_build_object('kind', 'invalid', 'field', f.k, 'code', 'non_negative'), 'negative ' || f.k || ' is refused')
from (values ('proteinG'), ('fatG'), ('carbohydrateG')) f(k);
select is(tap.refused(jsonb_build_object(f.k, '100001')),
  jsonb_build_object('kind', 'invalid', 'field', f.k, 'code', 'too_large'), f.k || ' above 100000 is too large')
from (values ('proteinG'), ('fatG'), ('carbohydrateG')) f(k);
select is(tap.refused(jsonb_build_object('effectiveFrom', d.x)) ->> 'field', 'effectiveFrom',
  'effectiveFrom ' || coalesce(d.x, 'null') || ' is refused')
from (values ('2026-02-30'), ('12/08/2026'), (null)) d(x);
select is(tap.stored(), 0::bigint, 'no refusal stored a row');

-- Save, boundaries and replay.
create temp table r1 as select tap.target(:c3, '7e208000-0000-4000-8000-000000000001',
  tap.input('{"energyKcal": "100000", "proteinG": "0", "fatG": "12.50"}')) r;
select is((select r #> '{value}' from r1) - 'id',
  jsonb_build_object('clientId', :c3, 'mealSlotId', (select mine from s), 'energyKcal', '100000', 'proteinG', '0',
    'fatG', '12.5', 'carbohydrateG', null, 'effectiveFrom', '2026-12-08', 'revision', 1),
  'the bounds are accepted; decimals are text and trimmed; an absent macro stays null');
select is(tap.target(:c3, '7e208000-0000-4000-8000-000000000001',
  tap.input('{"energyKcal": "100000", "proteinG": "0", "fatG": "12.50"}')), (select r from r1),
  'a replay answers the first result');
select is(tap.stored(), 1::bigint, 'and stores one row');
select is(tap.target(:c3, '7e208000-0000-4000-8000-000000000001', tap.input()) #>> '{error,kind}', 'operation_conflict',
  'the same id with another payload conflicts');

-- Reads and direct writes.
select is(tap.call(:c3, 'select count(*) from public.food_meal_targets'), '1', 'the owner reads her target');
select is(tap.call(:t, 'select count(*) from public.food_meal_targets'), '0', 'T-010 a trainer with a grant reads none');
select is(tap.call(:c4, 'select count(*) from public.food_meal_targets'), '0', 'another account reads none');
select is((select count(*) from unnest(array['insert into public.food_meal_targets default values',
    'update public.food_meal_targets set energy_kcal = 1', 'delete from public.food_meal_targets']) q
  where tap.as_role('authenticated', :c3, q)->>'sqlstate' = '42501'), 3::bigint, 'T-018 direct writes are refused');
select throws_ok(format($q$ insert into public.food_meal_targets (client_id, meal_slot_id, energy_kcal, effective_from,
    created_operation_id) values (%L, %L, 1, '2026-12-08', gen_random_uuid()) $q$,
  '7e000000-0000-4000-8000-0000000000c3', (select theirs from s)), '23503', null,
  'the foreign key refuses another owner''s slot');
select throws_ok(format($q$ insert into public.food_meal_targets (client_id, meal_slot_id, energy_kcal, effective_from,
    created_operation_id) values (%L, %L, 0, '2026-12-08', gen_random_uuid()) $q$,
  '7e000000-0000-4000-8000-0000000000c3', (select mine from s)), '23514', null, 'the table refuses zero energy');

-- A deleted slot removes its targets and no other.
select tap.target(:c3, gen_random_uuid(), tap.input(jsonb_build_object('mealSlotId', (select other_mine from s))));
select is(tap.call(:c3, format('select public.food_save_meal_slots(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('baseRevision', 1, 'slots',
    jsonb_build_array(jsonb_build_object('id', (select other_mine from s), 'label', 'Prânz'))))) #>> '{ok}', 'true',
  'precondition: the first slot is deleted');
select is((select array_agg(meal_slot_id) from public.food_meal_targets), array[(select other_mine from s)],
  'the deleted slot''s target is gone, the kept slot''s target stays');

select * from finish();
rollback;
