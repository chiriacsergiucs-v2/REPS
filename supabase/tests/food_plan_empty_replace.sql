-- A replace of a meal plan with no line (owner decision 2026-12-24, audit S32), migration 20261231098400. Synthetic
-- accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(9);

create temp table x as select
  (tap.call(:c3, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('name', 'Orez', 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '100',
      'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid as food,
  (tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')
    #>> '{value,slots,0,id}')::uuid as slot;

create function tap.it(p_day int) returns jsonb language sql as $$
  select jsonb_build_object('weekday', p_day, 'mealSlotId', slot, 'foodId', food, 'portion', '100') from x;
$$;
create function tap.save(p_sub uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_plan(gen_random_uuid(), %L::jsonb)', p_in));
$$;

select is(tap.save(:c3, '{"weekStart":"2026-12-28","items":[]}'::jsonb) -> 'error',
  '{"kind": "invalid", "field": "items", "code": "required"}'::jsonb, 'a create without a line is refused');

create temp table p as select tap.save(:c3, jsonb_build_object('weekStart', '2026-12-28',
  'items', jsonb_build_array(tap.it(1), tap.it(2)),
  'plannedSlots', jsonb_build_array(
    jsonb_build_object('weekday', 1, 'mealSlotId', x.slot), jsonb_build_object('weekday', 2, 'mealSlotId', x.slot)))) as r
  from x;
create function tap.replace(p_items jsonb) returns jsonb language sql as $$
  select jsonb_build_object('planId', (select r #>> '{value,id}' from p),
    'baseRevision', (select revision from public.food_meal_plans), 'weekStart', '2026-12-28', 'items', p_items);
$$;

select is(tap.save(:c3, tap.replace('null'::jsonb)) #>> '{error,field}', 'items', 'a replace still needs a list');

select tap.call(:c3, format('select public.food_lock_plan_item(gen_random_uuid(), %L::jsonb)', jsonb_build_object(
  'planId', r #>> '{value,id}', 'itemId', r #>> '{value,items,1,id}',
  'baseRevision', (r #>> '{value,revision}')::int))) from p;

create temp table s1 as select tap.save(:c3, tap.replace('[]'::jsonb)) as r;
select is((select jsonb_array_length(r #> '{value,items}') from s1), 1, 'the unlocked item is removed');
select is((select r #>> '{value,items,0,id}' from s1), (select r #>> '{value,items,1,id}' from p),
  'the locked item keeps its id');
select is((select r #> '{value,items,0,locked}' from s1), 'true'::jsonb, 'and stays locked');
select is((select r #> '{value,plannedSlots}' from s1), (select r #> '{value,plannedSlots}' from p),
  'the planned slots are kept');

select tap.call(:c3, format('select public.food_unlock_plan_item(gen_random_uuid(), %L::jsonb)', jsonb_build_object(
  'planId', r #>> '{value,id}', 'itemId', r #>> '{value,items,0,id}',
  'baseRevision', (r #>> '{value,revision}')::int))) from s1;

create temp table s2 as select tap.save(:c3, tap.replace('[]'::jsonb)) as r;
select is((select r #> '{value,items}' from s2), '[]'::jsonb, 'the last meal can be removed');
select is((select count(*)::int from public.food_meal_plan_items), 0, 'no row is left');
select is(tap.save(:c3, tap.replace(jsonb_build_array(tap.it(1)))) #> '{ok}', 'true'::jsonb,
  'an empty plan takes meals again');

select * from finish();
rollback;
