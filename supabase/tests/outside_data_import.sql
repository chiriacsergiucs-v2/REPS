-- Server-side loads of outside data: food_library_upsert and strength_exercise_catalog_upsert (migrations
-- 20261231163100 and 163200). Synthetic rows and accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(9);

select tap.new_account('e1620000-0000-4000-8000-0000000000a1', 'import-reader@example.test');
\set a '''e1620000-0000-4000-8000-0000000000a1'''

create function tap.recipe(p_energy integer) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('source', 'ro_army_l12', 'sourceCode', 'ZZ TEST', 'title', 'ZZ TEST',
    'portions', 10, 'energyPerPortion', p_energy, 'steps', jsonb_build_array('Unu.', 'Doi.'),
    'ingredients', jsonb_build_array(jsonb_build_object('foodName', 'ou', 'quantity', 2, 'measure', 'piece'))));
$$;
create function tap.exercise(p_name text) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('source', 'open_exercise_atlas', 'sourceCode', 'zz-test', 'name', p_name,
    'nameSource', 'Zz', 'equipment', jsonb_build_array('barbell', 'bench')));
$$;

select is(private.food_library_upsert(tap.recipe(100)), 1, 'a recipe is written');
select is(private.food_library_upsert(tap.recipe(200)), 1, 'and written again');
select is((select energy_per_portion from public.food_library_recipes where source_code = 'ZZ TEST'), 200::numeric,
  'the rerun updates the one row');
select is((select count(*) from public.food_library_recipe_steps s join public.food_library_recipes r
  on r.id = s.recipe_id where r.source_code = 'ZZ TEST'), 2::bigint, 'the rerun does not double the steps');
select is(private.strength_exercise_catalog_upsert(tap.exercise('Unu')), 1, 'an exercise is written');
select is(private.strength_exercise_catalog_upsert(tap.exercise('Doi')), 1, 'and written again');
select is(tap.as_role('authenticated', :a,
  'select to_jsonb(name) from public.strength_exercise_catalog where source_code = ''zz-test''')->'value', '"Doi"'::jsonb,
  'a signed-in user reads the updated name');
select is(tap.as_role('authenticated', :a, 'delete from public.strength_exercise_catalog')->>'sqlstate', '42501',
  'no client write');
select is(tap.as_role('anon', null, 'select count(*) from public.strength_exercise_catalog')->>'sqlstate', '42501',
  'anon reads nothing');

select * from finish();
rollback;
