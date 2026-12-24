-- At most 100 weekly plan items, planned slots, recipe lines and grocery list lines (audit N52, owner decision
-- 2026-12-24), migration 20261231098500. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(18);

create function tap.food_of(p_name text) returns uuid language sql as $$
  select (tap.call('7e000000-0000-4000-8000-0000000000c3', format(
    'select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)', jsonb_build_object('name', p_name,
    'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '100', 'entryZone', 'Europe/Bucharest')))
    #>> '{value,id}')::uuid;
$$;
create temp table f as select n, tap.food_of('Aliment ' || n) as id from generate_series(1, 101) n;
create temp table s as select (tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')
  #>> '{value,slots,0,id}')::uuid as slot;

-- Recipes
create function tap.recipe(p_from int, p_to int) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3', format(
    'select public.food_save_recipe(gen_random_uuid(), %L::jsonb)', jsonb_build_object('name', 'Pilaf',
    'batchWeightGrams', '500', 'entryZone', 'Europe/Bucharest', 'ingredients',
    (select jsonb_agg(jsonb_build_object('foodId', id, 'grams', '1') order by n) from f where n between p_from and p_to))));
$$;
select is(tap.recipe(1, 101) -> 'error', '{"kind": "invalid", "field": "ingredients", "code": "too_many"}'::jsonb,
  'a recipe of 101 lines is refused');
select is((select count(*) from public.food_recipes), 0::bigint, 'and stores nothing');
select is(tap.recipe(1, 100) -> 'ok', 'true'::jsonb, '100 lines are saved');

-- Grocery list
create function tap.save(p_in jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3', format(
    'select public.food_save_grocery_list(gen_random_uuid(), %L::jsonb)', p_in));
$$;
create function tap.lines(p_n int) returns jsonb language sql as $$
  select jsonb_build_object('add', jsonb_agg(jsonb_build_object('label', 'Orez', 'quantity', '1', 'unit', 'g')))
    from generate_series(1, p_n);
$$;
select is(tap.save(tap.lines(101)) -> 'error', '{"kind": "invalid", "field": "add", "code": "too_many"}'::jsonb,
  'adding 101 lines is refused');
select is((select count(*) from public.food_grocery_lists), 0::bigint, 'and creates no list');
select is(tap.save(tap.lines(100)) -> 'ok', 'true'::jsonb, '100 lines are saved');
select is(tap.save(tap.lines(1)) #>> '{error,code}', 'too_many', 'the 101st line is refused');
select is(tap.save(tap.lines(1) || jsonb_build_object('removeIds', jsonb_build_array(
  (select id from public.food_grocery_items order by position limit 1)))) -> 'ok', 'true'::jsonb,
  'one line may replace another at the bound');

-- A list saved before the bound loses lines, never gains.
insert into public.food_grocery_items (list_id, client_id, position, label, quantity, unit)
select id, client_id, 1000 + n, 'Vechi', 1, 'g' from public.food_grocery_lists, generate_series(1, 2) n;
select is(tap.save(jsonb_build_object('removeIds', jsonb_build_array(
  (select id from public.food_grocery_items order by position limit 1)))) -> 'ok', 'true'::jsonb,
  'a longer stored list still loses a line');
select is((select count(*) from public.food_grocery_items), 101::bigint, 'and nothing else is cut');

-- Build: 100 lines of the recipe above fit, 101 do not.
delete from public.food_grocery_lists;
create function tap.build() returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3', format(
    'select public.food_build_grocery_list(gen_random_uuid(), %L::jsonb)', jsonb_build_object('recipeIds',
    (select jsonb_agg(id order by id) from public.food_recipes))));
$$;
select is(tap.recipe(101, 101) -> 'ok', 'true'::jsonb, 'a second recipe');
select is(tap.build() -> 'error', '{"kind": "invalid", "field": "items", "code": "too_many"}'::jsonb,
  'a build of 101 lines is refused');
select is((select count(*) from public.food_grocery_lists), 0::bigint, 'and stores nothing');

-- Plans
create function tap.items(p_n int) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('weekday', 1, 'mealSlotId', s.slot, 'foodId', f.id, 'portion', '100'))
    from generate_series(1, p_n), s, f where f.n = 1;
$$;
create function tap.plan(p_in jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3', format(
    'select public.food_save_plan(gen_random_uuid(), %L::jsonb)', '{"weekStart":"2026-12-28"}'::jsonb || p_in));
$$;
select is(tap.plan(jsonb_build_object('items', tap.items(101))) #>> '{error,code}', 'too_many',
  'a plan of 101 items is refused');
select is(tap.plan(jsonb_build_object('items', tap.items(1), 'plannedSlots',
  (select jsonb_agg('{}'::jsonb) from generate_series(1, 101)))) -> 'error',
  '{"kind": "invalid", "field": "plannedSlots", "code": "too_many"}'::jsonb, '101 planned slots are refused');
create temp table p as select tap.plan(jsonb_build_object('items', tap.items(100))) as r;
select is((select r -> 'ok' from p), 'true'::jsonb, '100 items are saved');

-- A locked item counts with the sent lines.
create function tap.replace(p_n int) returns jsonb language sql as $$
  select tap.plan(jsonb_build_object('planId', (select id from public.food_meal_plans),
    'baseRevision', (select revision from public.food_meal_plans), 'items', tap.items(p_n)));
$$;
select tap.call(:c3, format('select public.food_lock_plan_item(gen_random_uuid(), %L::jsonb)', jsonb_build_object(
  'planId', r #>> '{value,id}', 'itemId', r #>> '{value,items,0,id}',
  'baseRevision', (r #>> '{value,revision}')::int))) from p;
select is(tap.replace(100) #>> '{error,code}', 'too_many', '100 lines beside a locked item are refused');
select is(tap.replace(99) -> 'ok', 'true'::jsonb, '99 are saved');

select * from finish();
rollback;
