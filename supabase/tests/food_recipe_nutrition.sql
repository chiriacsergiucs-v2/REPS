-- food_recipes.portions and the view food_recipe_nutrition (Task 180, PT-241; F-115 Recipes with calories and macros
-- per portion), migration 20261231097350. Synthetic accounts only: c3 shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(22);

create function tap.food_of(p_sub uuid, p_name text, p_energy text, p_extra jsonb default '{}') returns uuid
language sql as $$
  select (tap.call(p_sub, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('name', p_name, 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', p_energy,
      'entryZone', 'Europe/Bucharest') || p_extra)) #>> '{value,id}')::uuid;
$$;
create function tap.recipe(p_sub uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_recipe(gen_random_uuid(), %L::jsonb)', p_in));
$$;
-- Rice has every macro, milk has no fat value.
create temp table f as select
  tap.food_of(:c3, 'Orez', '350', '{"proteinPerBasis": "7", "fatPerBasis": "1", "carbohydratePerBasis": "78"}') as rice,
  tap.food_of(:c3, 'Lapte', '60', '{"proteinPerBasis": "3", "carbohydratePerBasis": "5"}') as milk;
create function tap.rin(p_name text, p_foods uuid[], p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('name', p_name, 'batchWeightGrams', '600', 'entryZone', 'Europe/Bucharest',
    'ingredients', (select jsonb_agg(jsonb_build_object('foodId', i, 'grams', '200') order by o)
      from unnest(p_foods) with ordinality x(i, o))) || p_extra;
$$;
create temp table full_r as select tap.recipe(:c3, tap.rin('Orez fiert', array[(select rice from f)],
  '{"portions": 3}')) r;
create temp table part_r as select tap.recipe(:c3, tap.rin('Orez cu lapte', array[(select rice from f),
  (select milk from f)], '{"portions": 4}')) r;
create temp table none_r as select tap.recipe(:c3, tap.rin('Fara portii', array[(select rice from f)])) r;
create function tap.row_of(p_sub uuid, p_name text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select to_jsonb(n) - ''{recipe_id,client_id}''::text[] from public.food_recipe_nutrition n '
    'join public.food_recipes r on r.id = n.recipe_id where r.name = %L', p_name));
$$;
create function tap.seen(p_sub uuid) returns text language sql as $$
  select tap.call(p_sub, 'select to_jsonb(count(*)) from public.food_recipe_nutrition') #>> '{}';
$$;

select is((select r #>> '{value,portions}' from full_r), '3', 'the command stores the portions');
select is((select r #> '{value,portions}' from none_r), 'null'::jsonb, 'and leaves them empty when not sent');
-- 200 g of rice: 700 kcal, 14 g protein, 2 g fat, 156 g carbohydrate, over 3 portions.
select is((tap.row_of(:c3, 'Orez fiert') ->> 'energy_per_portion')::numeric, 700::numeric / 3,
  'AC 1 the view divides the energy by the portions');
select is((tap.row_of(:c3, 'Orez fiert') ->> 'protein_g_per_portion')::numeric, 14::numeric / 3, 'protein');
select is((tap.row_of(:c3, 'Orez fiert') ->> 'fat_g_per_portion')::numeric, 2::numeric / 3, 'fat');
select is((tap.row_of(:c3, 'Orez fiert') ->> 'carbohydrate_g_per_portion')::numeric, 52::numeric, 'carbohydrate');
select is(tap.row_of(:c3, 'Orez fiert') ->> 'energy_unit', 'kcal', 'in the foods'' energy unit');
select is(tap.row_of(:c3, 'Orez cu lapte') -> 'fat_g_per_portion', 'null'::jsonb,
  'AC 2 a macro one ingredient lacks stays unknown');
select is((tap.row_of(:c3, 'Orez cu lapte') ->> 'protein_g_per_portion')::numeric, 5::numeric,
  'AC 2 a macro every ingredient has is known');
select is((tap.row_of(:c3, 'Orez cu lapte') ->> 'energy_per_portion')::numeric, 205::numeric, 'energy of two lines');
select is(tap.row_of(:c3, 'Fara portii') - 'energy_unit', '{"portions": null, "energy_per_portion": null,
  "protein_g_per_portion": null, "fat_g_per_portion": null, "carbohydrate_g_per_portion": null}'::jsonb,
  'a recipe with no portions has no per-portion value');

-- AC 4.
select is(tap.recipe(:c3, tap.rin('Zero', array[(select rice from f)], jsonb_build_object('portions', p.v)))
  #> '{error}', '{"kind": "invalid", "field": "portions", "code": "positive"}'::jsonb,
  'AC 4 the command refuses portions ' || p.v::text)
from (values ('0'::jsonb), ('-1'), ('1.5'), ('"x"')) p(v);
select throws_ok('update public.food_recipes set portions = 0', '23514', null,
  'AC 4 zero portions is refused by a constraint');

-- A revise keeps the portions when the field is left out and removes them on null.
create function tap.c() returns uuid language sql as $$ select '7e000000-0000-4000-8000-0000000000c3'::uuid $$;
create function tap.rev(p_extra jsonb) returns jsonb language sql as $$
  select tap.recipe(tap.c(), tap.rin('Orez fiert', array[(select rice from f)], p_extra || jsonb_build_object(
    'recipeId', r.id, 'baseRevision', r.revision::text))) from public.food_recipes r where r.name = 'Orez fiert';
$$;
select is(tap.rev('{}') #>> '{value,portions}', '3', 'a revise without portions keeps them');
select is(tap.rev('{"portions": null}') #> '{value,portions}', 'null'::jsonb, 'null removes them');

-- AC 3: owner rows only, although ADR-043 lets the trainer read the recipes themselves.
select is(tap.seen(:c3), '3', 'AC 3 the owner reads the rows');
select is(tap.seen(:c4), '0', 'AC 3 T-010 another client reads none');
select is(tap.seen(:t), '0', 'AC 3 a trainer with the nutrition grant reads none from the view');
select is(tap.as_role('anon', null, 'select count(*) from public.food_recipe_nutrition') ->> 'sqlstate', '42501',
  'T-020 anon reads nothing');

select * from finish();
rollback;
