-- food_meal_plans.planned_slots and food_save_plan (Task 319, PT-616; F-112 Selective meal-slot planning; C-FO-81),
-- migration 20261231097800. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(22);

create temp table x as select
  (tap.call(:c3, 'select public.food_save_personal_food(gen_random_uuid(), ''{"name": "Orez", "basis": "per_100_g",'
    ' "energyUnit": "kcal", "energyValue": "100", "entryZone": "Europe/Bucharest"}''::jsonb)') #>> '{value,id}')::uuid
    as food,
  tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)') #> '{value,slots}' as slots,
  (tap.call(:c4, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)') #>> '{value,slots,0,id}')::uuid
    as their_slot;
create function tap.slot(p_n int) returns uuid language sql as $$ select (slots #>> array[p_n::text, 'id'])::uuid from x $$;
create function tap.it(p_day int, p_slot uuid) returns jsonb language sql as $$
  select jsonb_build_object('weekday', p_day, 'mealSlotId', p_slot, 'foodId', (select food from x), 'portion', '80');
$$;
create function tap.pair(p_day int, p_slot uuid) returns jsonb language sql as $$
  select jsonb_build_object('weekday', p_day, 'mealSlotId', p_slot);
$$;
create function tap.pl(p_items jsonb, p_more jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('weekStart', '2026-12-28', 'items', p_items) || p_more;
$$;
create function tap.save(p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3',
    format('select public.food_save_plan(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
-- Weekday lunch on Monday and Tuesday only.
create temp table sel as select jsonb_build_array(tap.pair(1, tap.slot(1)), tap.pair(2, tap.slot(1))) s;
create temp table one as select jsonb_build_array(tap.it(1, tap.slot(1))) i;

select col_type_is('public', 'food_meal_plans', 'planned_slots', 'jsonb', 'the column is additive');
select col_is_null('public', 'food_meal_plans', 'planned_slots', 'and empty for a plan saved before');

-- Acceptance 1.
create temp table all_slots as select tap.save(gen_random_uuid(), tap.pl(jsonb_build_array(tap.it(1, tap.slot(0)),
  tap.it(7, tap.slot(2))))) r;
select is((select r #> '{value,plannedSlots}' from all_slots), 'null'::jsonb,
  'AC 1 a plan saved without slots has no selection: all slots are planned');

-- Refusals store nothing.
select is(tap.save(gen_random_uuid(), tap.pl((select i from one), jsonb_build_object('plannedSlots', v.s)))
  #>> '{error,field}', 'plannedSlots', v.what || ' is refused')
  from (values ('an empty selection', '[]'::jsonb), ('a value that is no list', '"all"'::jsonb),
    ('weekday 8', jsonb_build_array(tap.pair(8, tap.slot(1)))),
    ('a pair without a slot', '[{"weekday": 1}]'::jsonb),
    ('a repeated pair', jsonb_build_array(tap.pair(1, tap.slot(1)), tap.pair(1, tap.slot(1))))) v(what, s);
select is(tap.save(gen_random_uuid(), tap.pl((select i from one),
    jsonb_build_object('plannedSlots', jsonb_build_array(tap.pair(1, (select their_slot from x))))))
  #>> '{error,kind}', 'not_found', 'another client''s slot is not_found');
-- Acceptance 2.
select is(tap.save(gen_random_uuid(), tap.pl(jsonb_build_array(tap.it(1, tap.slot(1)), tap.it(3, tap.slot(1))),
    jsonb_build_object('plannedSlots', (select s from sel)))) #> '{error}',
  '{"kind": "invalid", "field": "mealSlotId", "code": "not_planned", "line": 2}'::jsonb,
  'AC 2 an item on a weekday that is not selected is refused');
select is(tap.save(gen_random_uuid(), tap.pl(jsonb_build_array(tap.it(1, tap.slot(2))),
    jsonb_build_object('plannedSlots', (select s from sel)))) #>> '{error,code}', 'not_planned',
  'AC 2 and one in a slot that is not selected');
select is((select count(*) from public.food_meal_plans), 1::bigint, 'the refusals stored nothing');

-- Acceptance 2 and 3. A second week: one plan per client and week (ADR-048).
create temp table p1 as select tap.save('7e319000-0000-4000-8000-000000000001',
  tap.pl((select i from one), jsonb_build_object('weekStart', '2027-01-04', 'plannedSlots', (select s from sel)))) r;
select is((select r #> '{value,plannedSlots}' from p1), (select s from sel), 'AC 2 the selected pairs are stored');
select is(tap.save('7e319000-0000-4000-8000-000000000001',
  tap.pl((select i from one), jsonb_build_object('weekStart', '2027-01-04', 'plannedSlots', (select s from sel)))),
  (select r from p1),
  'AC 3 the same operation id answers the first result');
select is((select count(*) from public.food_meal_plans), 2::bigint, 'AC 3 and saves one plan');
select is(tap.save('7e319000-0000-4000-8000-000000000001', tap.pl((select i from one))) #>> '{error,kind}',
  'operation_conflict', 'T-026 the same id with another selection conflicts');

-- A replace keeps the selection when the key is left out, and null removes it.
create function tap.rev(p_base int) returns jsonb language sql as $$
  select jsonb_build_object('planId', (select r #>> '{value,id}' from p1), 'baseRevision', p_base,
    'weekStart', '2027-01-04');
$$;
select is(tap.save(gen_random_uuid(), tap.pl((select i from one), tap.rev(1))) #> '{value,plannedSlots}',
  (select s from sel), 'a replace without the key keeps the selection');
select is(tap.save(gen_random_uuid(), tap.pl(jsonb_build_array(tap.it(5, tap.slot(2))), tap.rev(2))) #>> '{error,code}',
  'not_planned', 'and still holds the items to it');
create temp table p3 as select tap.save(gen_random_uuid(), tap.pl(jsonb_build_array(tap.it(5, tap.slot(2))),
  tap.rev(2) || '{"plannedSlots": null}')) r;
select is((select jsonb_build_array(r #> '{value,plannedSlots}', r #> '{value,revision}') from p3), '[null, 3]'::jsonb, 'null removes the selection: all slots are planned again');
select is(tap.call(:c3, 'select public.food_activate_plan(gen_random_uuid(), jsonb_build_object(''planId'', '
    || quote_literal((select r #>> '{value,id}' from p1)) || ', ''baseRevision'', 3))') #> '{value,plannedSlots}',
  'null'::jsonb, 'activation answers the selection too');
select is(tap.call(:c4, 'select to_jsonb((select count(*) from public.food_meal_plans))') #>> '{}', '0',
  'T-010 another client reads no selection');
select is((select count(*) from unnest(array['update public.food_meal_plans set planned_slots = null']) s
  where tap.as_role('authenticated', :c3, s)->>'sqlstate' = '42501'), 1::bigint, 'T-018 no direct write');

select * from finish();
rollback;
