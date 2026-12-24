-- food_plan_item_energy and food_recipe_per_100g (ADR-052): one source for a planned meal's energy.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(8);

create function tap.food_of(p_name text, p_kcal text) returns uuid language sql as $$
  select (tap.call('7e000000-0000-4000-8000-0000000000c3', format(
    'select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)', jsonb_build_object('name', p_name,
    'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', p_kcal, 'entryZone', 'Europe/Bucharest')))
    #>> '{value,id}')::uuid;
$$;
create temp table f as select tap.food_of('Orez', '100') rice, tap.food_of('Ulei', '900') oil;
create temp table rc as select (tap.call(:c3, format('select public.food_save_recipe(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('name', 'Pilaf', 'batchWeightGrams', '700', 'entryZone', 'Europe/Bucharest', 'ingredients',
  jsonb_build_array(jsonb_build_object('foodId', (select rice from f), 'grams', '200'),
    jsonb_build_object('foodId', (select oil from f), 'grams', '100'))))) #>> '{value,id}')::uuid id;
create temp table sl as select tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')
  #>> '{value,slots,0,id}' s;
create temp table pl as select tap.call(:c3, format('select public.food_save_plan(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('weekStart', '2027-06-07', 'items', jsonb_build_array(
    jsonb_build_object('weekday', 1, 'mealSlotId', (select s from sl), 'recipeId', (select id from rc), 'portion', '330'),
    jsonb_build_object('weekday', 1, 'mealSlotId', (select s from sl), 'foodId', (select rice from f),
      'portion', '75'))))) #>> '{value,id}' id;
create function tap.read(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select coalesce(jsonb_agg(energy_value order by energy_value), ''[]'') from public.food_plan_item_energy');
$$;
create temp table before as select tap.read(:c3) v;
create temp table day as select tap.call(:c3, format('select public.food_add_plan_day_to_diary(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('planId', (select id from pl), 'weekday', 1, 'entryZone', 'Europe/Bucharest'))) r;

select is((select v from before), (select jsonb_agg((e->>'energyValue')::numeric order by (e->>'energyValue')::numeric)
  from day, jsonb_array_elements(r #> '{value,entries}') e), 'the view gives the energy the diary entries get');
select is(jsonb_array_length((select v from before)), 2, 'one row per item');
select is(tap.read(:c4), '[]'::jsonb, 'T-010 another account reads nothing');
select is(tap.read(:t), '[]'::jsonb, 'T-010 nor a trainer with the nutrition grant');
select is(tap.call(:t, 'select to_jsonb((select count(*) from public.food_recipe_per_100g))') #>> '{}', '0',
  'T-010 the recipe values are the owner''s only');
select is(tap.as_role('anon', null, 'select count(*) from public.food_plan_item_energy')->>'sqlstate', '42501',
  'T-020 anon reads nothing');
update public.food_personal_foods set deleted_at = now() where id = (select rice from f);
select is(tap.call(:c3, 'select to_jsonb((select count(*) from public.food_plan_item_energy where energy_value is null))')
  #>> '{}', '1', 'a deleted food has no energy, never zero');
update public.identity_health_consents set withdrawn_at = now() where account_id = :c3::uuid;
select is(tap.read(:c3), '[]'::jsonb, 'after a withdrawal nothing is read');

select * from finish();
rollback;
