-- locked, food_swap_plan_item, food_lock_plan_item and food_plan_swap_candidates (Task 174, PT-235; F-113 Plan review
-- and meal swapping; C-FO-86..C-FO-88), migration 20261231097700. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(32);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'swap-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''

create function tap.food_of(p_sub uuid) returns uuid language sql as $$
  select (tap.call(p_sub, 'select public.food_save_personal_food(gen_random_uuid(), ''{"name": "Orez",'
    ' "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "100", "entryZone": "Europe/Bucharest"}''::jsonb)')
    #>> '{value,id}')::uuid;
$$;
create function tap.recipe_of(p_sub uuid, p_food uuid, p_name text) returns uuid language sql as $$
  select (tap.call(p_sub, format('select public.food_save_recipe(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('name', p_name, 'batchWeightGrams', '500', 'entryZone', 'Europe/Bucharest', 'ingredients',
      jsonb_build_array(jsonb_build_object('foodId', p_food, 'grams', '100'))))) #>> '{value,id}')::uuid;
$$;
create temp table f as select tap.food_of(:c3) as food, tap.food_of(:c4) as their_food;
create temp table x as select f.food, tap.recipe_of(:c3, f.food, 'Pilaf') as r1, tap.recipe_of(:c3, f.food, 'Supa') as r2,
  tap.recipe_of(:c4, f.their_food, 'Alta') as theirs,
  (tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)') #>> '{value,slots,0,id}')::uuid
    as slot
  from f;

create temp table p as select tap.call(:c3, format('select public.food_save_plan(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('weekStart', '2026-12-28', 'items', jsonb_build_array(
    jsonb_build_object('weekday', 1, 'mealSlotId', x.slot, 'recipeId', x.r1, 'portion', '250'),
    jsonb_build_object('weekday', 2, 'mealSlotId', x.slot, 'foodId', x.food, 'portion', '80'))))) as r from x;
create function tap.pid() returns uuid language sql as $$ select (r #>> '{value,id}')::uuid from p $$;
create function tap.item(p_n int) returns uuid language sql as $$
  select (r #>> array['value', 'items', p_n::text, 'id'])::uuid from p
$$;
create function tap.ref(p_item uuid, p_base int) returns jsonb language sql as $$
  select jsonb_build_object('planId', tap.pid(), 'itemId', p_item, 'baseRevision', p_base);
$$;
create function tap.swap(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_swap_plan_item(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create function tap.lock(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_lock_plan_item(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create function tap.cands(p_sub uuid, p_item uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_plan_swap_candidates(%L::uuid, %L::uuid)', tap.pid(), p_item));
$$;
-- The stored item, apart from the recipe.
create function tap.rest(p_item uuid) returns jsonb language sql as $$
  select to_jsonb(i) - 'recipe_id' from public.food_meal_plan_items i where id = p_item
$$;

-- AC 5: the column is additive.
select col_type_is('public', 'food_meal_plan_items', 'locked', 'boolean', 'AC 5 locked is a boolean');
select col_default_is('public', 'food_meal_plan_items', 'locked', 'false', 'AC 5 an existing or new item is not locked');
select col_not_null('public', 'food_meal_plan_items', 'locked', 'AC 5 and never unknown');
select is((select jsonb_path_query_array(r, '$.value.items[*].locked') from p), '[false, false]'::jsonb,
  'AC 5 a save without the key stores unlocked items');

select is((select count(*) from unnest(array['public.food_swap_plan_item(gen_random_uuid(), ''{}''::jsonb)',
    'public.food_lock_plan_item(gen_random_uuid(), ''{}''::jsonb)',
    'public.food_plan_swap_candidates(gen_random_uuid(), gen_random_uuid())']) c
  where tap.as_role('anon', null, 'select ' || c)->>'sqlstate' = '42501'), 3::bigint, 'T-020 anon calls none');
select is(tap.swap(null, gen_random_uuid(), '{}') #>> '{error,kind}', 'unauthenticated', 'a swap needs an actor');
select is(tap.swap(:nc, gen_random_uuid(), '{}') #>> '{error,kind}', 'consent_required', 'the consent gate');

-- AC 4: candidates.
select is((select jsonb_path_query_array(tap.cands(:c3, tap.item(0)), '$.value.recipes[*].id')),
  (select jsonb_build_array(r2) from x), 'AC 4 the candidates are the caller''s other recipes');
select is(tap.cands(:c4, tap.item(0)) #>> '{error,kind}', 'not_found', 'T-010 another account gets none');
select is(tap.cands(:t, tap.item(0)) #>> '{error,kind}', 'not_found', 'T-010 nor a trainer with the grant');
select is(tap.cands(:c3, tap.item(1)) #> '{error}',
  '{"kind": "invalid", "field": "itemId", "code": "not_a_recipe"}'::jsonb, 'a food item has no replacement');
select is(tap.swap(:c3, gen_random_uuid(), tap.ref(tap.item(0), 1) || jsonb_build_object('recipeId', (select theirs from x)))
  #>> '{error,kind}', 'not_found', 'AC 4 another client''s recipe cannot be swapped in');
select is(tap.swap(:c4, gen_random_uuid(), tap.ref(tap.item(0), 1) || jsonb_build_object('recipeId', (select theirs from x)))
  #>> '{error,kind}', 'not_found', 'T-010 another account cannot swap');
select is(tap.swap(:c3, gen_random_uuid(), tap.ref(tap.item(1), 1) || jsonb_build_object('recipeId', (select r2 from x)))
  #>> '{error,code}', 'not_a_recipe', 'AC 1 a food item is not turned into a recipe item');
select is(tap.swap(:c3, gen_random_uuid(), tap.ref(gen_random_uuid(), 1) || jsonb_build_object('recipeId',
  (select r2 from x))) #>> '{error,kind}', 'not_found', 'an unknown item');

-- AC 1, AC 3: one swap.
create temp table before as select tap.rest(tap.item(0)) j;
create temp table s1 as select tap.swap(:c3, '7e174000-0000-4000-8000-000000000001',
  tap.ref(tap.item(0), 1) || jsonb_build_object('recipeId', (select r2 from x))) r;
select is((select jsonb_build_array(r #>> '{value,revision}', r #>> '{value,items,0,recipeId}') from s1),
  (select jsonb_build_array('2', r2) from x), 'AC 1 the item names the new recipe');
select is(tap.rest(tap.item(0)), (select j from before), 'AC 1 and nothing else of the item changes');
select is(tap.swap(:c3, '7e174000-0000-4000-8000-000000000001',
  tap.ref(tap.item(0), 1) || jsonb_build_object('recipeId', (select r2 from x))), (select r from s1),
  'AC 3 the same operation id answers the first result');
select is((select revision from public.food_meal_plans), 2, 'AC 3 and swaps once');
select is(tap.swap(:c3, '7e174000-0000-4000-8000-000000000001',
  tap.ref(tap.item(0), 1) || jsonb_build_object('recipeId', (select r1 from x))) #>> '{error,kind}',
  'operation_conflict', 'T-026 the same id with another recipe conflicts');
select is(tap.swap(:c3, gen_random_uuid(), tap.ref(tap.item(0), 1) || jsonb_build_object('recipeId', (select r1 from x)))
  #>> '{error,kind}', 'stale_revision', 'a stale swap');

-- AC 2: lock.
select is(tap.lock(:c4, gen_random_uuid(), tap.ref(tap.item(0), 2)) #>> '{error,kind}', 'not_found',
  'T-010 another account cannot lock');
create temp table l1 as select tap.lock(:c3, '7e174000-0000-4000-8000-000000000002', tap.ref(tap.item(0), 2)) r;
select is((select jsonb_build_array(r #>> '{value,revision}', r #> '{value,items,0,locked}') from l1),
  '["3", true]'::jsonb, 'the item is locked');
select is(tap.lock(:c3, '7e174000-0000-4000-8000-000000000002', tap.ref(tap.item(0), 2)), (select r from l1),
  'a lock replay answers the first result');
select is(tap.swap(:c3, gen_random_uuid(), tap.ref(tap.item(0), 3) || jsonb_build_object('recipeId', (select r1 from x)))
  #> '{error}', '{"kind": "locked"}'::jsonb, 'AC 2 a swap of a locked item is refused');
select is(tap.lock(:c3, gen_random_uuid(), tap.ref(tap.item(0), 3)) #> '{error}', '{"kind": "locked"}'::jsonb,
  'AC 2 and so is a second lock');
select is(tap.cands(:c3, tap.item(0)) #> '{error}', '{"kind": "locked"}'::jsonb, 'AC 2 a locked item has no candidates');
select is((select recipe_id from public.food_meal_plan_items where id = tap.item(0)), (select r2 from x),
  'AC 2 the locked item kept its recipe');
select is((select revision from public.food_meal_plans), 3, 'AC 2 refusals changed nothing');

select is((select count(*) from unnest(array['update public.food_meal_plan_items set locked = false']) s
  where tap.as_role('authenticated', :c3, s)->>'sqlstate' = '42501'), 1::bigint, 'T-018 no direct write');
update public.identity_health_consents set withdrawn_at = now() where account_id = :c3;
select is(tap.cands(:c3, tap.item(1)) #>> '{error,kind}', 'not_found', 'ADR-044 after withdrawal nothing is read');
select is(tap.lock(:c3, gen_random_uuid(), tap.ref(tap.item(1), 3)) #>> '{error,kind}', 'consent_required',
  'ADR-044 nor locked');

select * from finish();
rollback;
