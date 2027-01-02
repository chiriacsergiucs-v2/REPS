-- food_copy_library_recipe and strength_search_exercise_catalog (Tasks 283 and 932; migrations 20261231200000 and
-- 200100). Synthetic accounts and rows only (FX-01).
begin;
\ir _helpers.psql
select plan(18);

select tap.new_account('e2830000-0000-4000-8000-0000000000a1', 'copy-reader@example.test');
select tap.new_account_without_consent('e2830000-0000-4000-8000-0000000000a2', 'copy-noconsent@example.test');
\set a '''e2830000-0000-4000-8000-0000000000a1'''
\set b '''e2830000-0000-4000-8000-0000000000a2'''

insert into public.food_library_recipes (id, title, portions, energy_per_portion, energy_unit) values
  ('e2830000-0000-4000-8000-000000000001', 'Zzsupa', 4, 300, 'kcal');
insert into public.food_library_recipe_steps values
  ('e2830000-0000-4000-8000-000000000001', 1, 'Spala.'), ('e2830000-0000-4000-8000-000000000001', 2, 'Fierbe.');
insert into public.food_library_recipe_ingredients values
  ('e2830000-0000-4000-8000-000000000001', 1, 'Linte', 200.50, 'g');

create function tap.copy(p_sub uuid, p_op uuid, p_id text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_copy_library_recipe(%L, %L)', p_op,
    jsonb_build_object('libraryRecipeId', p_id, 'entryZone', 'Europe/Bucharest'))) -> 'value';
$$;

select is(tap.as_role('anon', null, 'select public.food_copy_library_recipe(gen_random_uuid(), ''{}'')')->>'sqlstate',
  '42501', 'anon cannot copy');
select is(tap.copy(:b, gen_random_uuid(), 'e2830000-0000-4000-8000-000000000001') #>> '{error,kind}',
  'consent_required', 'a copy needs the health consent');
select is(tap.copy(:a, gen_random_uuid(), 'nope') #>> '{error,field}', 'libraryRecipeId', 'a bad id is refused');
select is(tap.copy(:a, gen_random_uuid(), 'e2830000-0000-4000-8000-0000000000ff') #>> '{error,kind}', 'not_found',
  'an unknown recipe is not found');

select is(tap.copy(:a, 'e2830000-0000-4000-8000-00000000000a', 'e2830000-0000-4000-8000-000000000001') ->> 'ok',
  'true', 'a copy is made');
select is(tap.copy(:a, 'e2830000-0000-4000-8000-00000000000a', 'e2830000-0000-4000-8000-000000000001') ->> 'ok',
  'true', 'the same operation id answers again');
select is((select count(*) from public.food_recipes where client_id = :a::uuid), 1::bigint,
  'and there is one recipe');
select is((select copied_lines from public.food_recipes where client_id = :a::uuid), array['Linte: 200,5 g'],
  'the lines are kept as text');
select is((select ingredient_lines from public.food_recipes where client_id = :a::uuid), null::text[],
  'COR-3 apart from the lines the owner types');
select is((select batch_weight_grams from public.food_recipes where client_id = :a::uuid), null::numeric,
  'no weight is invented');
select is((select count(*) from public.food_recipe_steps where client_id = :a::uuid), 2::bigint, 'the steps are copied');
select is((select count(*) from public.food_library_recipes where title = 'Zzsupa'), 1::bigint,
  'the library row stays');

-- COR-3: a save with real ingredients keeps the copied text, in the answer and in the row.
insert into public.food_personal_foods (id, client_id, name, basis, energy_value, energy_unit, entry_zone, entry_date,
  created_operation_id)
values ('e2830000-0000-4000-8000-0000000000f1', :a, 'Linte', 'per_100_g', 350, 'kcal', 'Europe/Bucharest', current_date,
  gen_random_uuid());
create temp table saved as select tap.as_role('authenticated', :a, format('select public.food_save_recipe(gen_random_uuid(), %L)',
  jsonb_build_object('recipeId', (select id from public.food_recipes where client_id = :a::uuid), 'baseRevision', '1',
    'name', 'Zzsupa', 'batchWeightGrams', '900', 'entryZone', 'Europe/Bucharest', 'ingredientLines', null,
    'ingredients', jsonb_build_array(jsonb_build_object('foodId', 'e2830000-0000-4000-8000-0000000000f1', 'grams', '200')))))
  -> 'value' as r;
select is((select r #> '{value,copiedLines}' from saved), '["Linte: 200,5 g"]'::jsonb, 'a save answers the copied text');
select is((select copied_lines from public.food_recipes where client_id = :a::uuid), array['Linte: 200,5 g'],
  'and keeps it in the row');

-- Task 1075: the servings take the Romanian plural.
insert into public.food_library_recipes (id, title, portions, energy_per_portion, energy_unit) values
  ('e2830000-0000-4000-8000-000000000002', 'Zzplural', 4, 300, 'kcal');
insert into public.food_library_recipe_ingredients
  select 'e2830000-0000-4000-8000-000000000002', n.position, 'Ulei', n.quantity, 'serving'
    from unnest(array[1, 1.5, 19, 20, 20.5, 100, 101, 120]) with ordinality n(quantity, position);
select is(tap.copy(:a, gen_random_uuid(), 'e2830000-0000-4000-8000-000000000002') #> '{value,copiedLines}',
  '["Ulei: 1 porție", "Ulei: 1,5 porții", "Ulei: 19 porții", "Ulei: 20 de porții", "Ulei: 20,5 porții",
    "Ulei: 100 de porții", "Ulei: 101 porții", "Ulei: 120 de porții"]'::jsonb, 'servings take the Romanian plural');

delete from public.strength_exercise_catalog;
insert into public.strength_exercise_catalog (source, source_code, name, name_source, equipment) values
  ('open_exercise_atlas', 'zz-1', 'Genuflexiuni cu bară', 'Barbell squat', array['barbell']),
  ('open_exercise_atlas', 'zz-2', 'Împins la bancă', 'Bench press', array['barbell']);
create function tap.find(p_q text) returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e2830000-0000-4000-8000-0000000000a1',
    format('select public.strength_search_exercise_catalog(%L)', p_q)) -> 'value';
$$;
select is(tap.find('bara') #>> '{0,name}', 'Genuflexiuni cu bară', 'diacritics are ignored');
select is(tap.find('%%'), '[]'::jsonb, 'a percent sign is text, not a wildcard');
select is(tap.find('b'), '[]'::jsonb, 'one character matches nothing');

select * from finish();
rollback;
