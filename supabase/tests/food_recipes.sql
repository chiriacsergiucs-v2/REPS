-- food_recipes, food_recipe_ingredients and food_save_recipe (Task 142; C-FO-65; F-099), migration 20261231092700.
-- Owner-only (no trainer read until an ADR). Synthetic accounts only: c3 shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(32);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'recipe-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''

create function tap.food_of(p_sub uuid, p_name text) returns uuid language sql as $$
  select (tap.call(p_sub, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('name', p_name, 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '100',
      'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid;
$$;
create function tap.recipe(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_recipe(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create temp table f as select tap.food_of(:c3, 'Orez') as a, tap.food_of(:c3, 'Lapte') as b,
  tap.food_of(:c4, 'Altul') as theirs;
create function tap.rin(p_lines jsonb, p_weight text default '500', p_name text default 'Orez cu lapte')
returns jsonb language sql as $$
  select jsonb_build_object('name', p_name, 'batchWeightGrams', p_weight, 'ingredients', p_lines);
$$;
create function tap.ln(p_food uuid, p_grams text) returns jsonb language sql as $$
  select jsonb_build_object('foodId', p_food, 'grams', p_grams);
$$;
create function tap.counts() returns text language sql as $$
  select (select count(*) from public.food_recipes) || '/' || (select count(*) from public.food_recipe_ingredients)
$$;
create temp table two as select jsonb_build_array(tap.ln((select a from f), '100.50'), tap.ln((select b from f), '400')) l;

select is(tap.as_role('anon', null, 'select public.food_save_recipe(gen_random_uuid(), ''{}''::jsonb)')->>'sqlstate',
  '42501', 'T-020 anon cannot save');
select is((select count(*) from unnest(array['food_recipes', 'food_recipe_ingredients']) t
  where tap.as_role('anon', null, format('select count(*) from public.%I', t))->>'sqlstate' = '42501'), 2::bigint,
  'T-020 anon reads neither table');
select is(tap.recipe(null, gen_random_uuid(), tap.rin((select l from two))) #>> '{error,kind}', 'unauthenticated',
  'a save without an actor is refused');
select is(tap.recipe(:nc, gen_random_uuid(), tap.rin((select l from two))) #>> '{error,kind}', 'consent_required',
  'the consent gate refuses');

-- Refusals store nothing.
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin((select l from two), w.v)) #> '{error}',
  '{"kind": "invalid", "field": "batchWeightGrams", "code": "positive"}'::jsonb, 'batch weight ' || w.v || ' is refused')
from (values ('0'), ('-1'), ('NaN')) w(v);
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin('[]')) #>> '{error,field}', 'ingredients', 'no ingredient is refused');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin((select l from two), '500', ' ')) #>> '{error,field}', 'name',
  'a blank name is refused');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin(jsonb_build_array(tap.ln((select a from f), '10'),
    tap.ln((select theirs from f), '10')))) #> '{error}', '{"kind": "not_found", "line": 2}'::jsonb,
  'another client''s food is not_found with the line');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin(jsonb_build_array(tap.ln((select a from f), '0')))) #> '{error}',
  '{"kind": "invalid", "field": "grams", "code": "positive", "line": 1}'::jsonb, 'an ingredient of 0 g is refused');
select is(tap.counts(), '0/0', 'every refusal stored nothing');

-- Create, replay.
create temp table r1 as select tap.recipe(:c3, '7e142000-0000-4000-8000-000000000001', tap.rin((select l from two))) r;
select is((select jsonb_build_object('ok', r->>'ok', 'w', r #>> '{value,batchWeightGrams}', 'rev', r #>> '{value,revision}',
    'first', r #>> '{value,ingredients,0,grams}') from r1),
  '{"ok": "true", "w": "500", "rev": "1", "first": "100.5"}'::jsonb, 'the recipe and its lines are saved');
select is(tap.counts(), '1/2', 'one recipe, two lines');
select is(tap.recipe(:c3, '7e142000-0000-4000-8000-000000000001', tap.rin((select l from two))), (select r from r1),
  'the same operation id answers the first result');
select is(tap.counts(), '1/2', 'and saves once');

-- Revise.
create function tap.rev(p_base text, p_lines jsonb) returns jsonb language sql as $$
  select tap.rin(p_lines, '600', 'Nou') || jsonb_build_object('recipeId', (select r #>> '{value,id}' from r1),
    'baseRevision', p_base);
$$;
create temp table r2 as select tap.recipe(:c3, gen_random_uuid(),
  tap.rev('1', jsonb_build_array(tap.ln((select b from f), '200')))) r;
select is((select r #>> '{value,revision}' from r2), '2', 'a revise bumps the revision');
select is(tap.counts(), '1/1', 'and replaces the lines');
create temp table stale as select tap.recipe(:c3, gen_random_uuid(), tap.rev('1', (select l from two))) r;
select is((select r #>> '{error,kind}' from stale), 'stale_revision', 'a stale base answers stale_revision');
select is((select r #>> '{error,current,name}' from stale), 'Nou', 'with the current value');
select is(tap.counts(), '1/1', 'and changes nothing');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rev('2', jsonb_build_array(tap.ln((select theirs from f), '1'))))
  #>> '{error,kind}', 'not_found', 'a revise with a foreign ingredient is refused');
select is(tap.counts(), '1/1', 'and keeps the old lines');
select is(tap.recipe(:c4, gen_random_uuid(), tap.rev('2', jsonb_build_array(tap.ln((select theirs from f), '1'))))
  #>> '{error,kind}', 'not_found', 'T-010 another account cannot revise the recipe');

-- Direct writes and reads.
select is((select count(*) from unnest(array['food_recipes', 'food_recipe_ingredients']) t
  cross join unnest(array['insert into public.%I default values', 'update public.%I set id = id',
    'delete from public.%I']) q
  where tap.as_role('authenticated', :c3, format(q, t))->>'sqlstate' = '42501'), 6::bigint,
  'T-018 direct insert, update and delete are refused on both tables');
select is(tap.call(:c3, 'select count(*) from public.food_recipes'), '1', 'the owner reads her recipe');
select is(tap.call(:c4, 'select count(*) from public.food_recipes'), '0', 'T-010 another account reads no recipe');
select is(tap.call(:t, 'select count(*) from public.food_recipes'), '0', 'the trainer with the grant reads no recipe');
select is(tap.call(:t, 'select count(*) from public.food_recipe_ingredients'), '0', 'nor a line');
select throws_ok(format($q$ insert into public.food_recipe_ingredients (recipe_id, client_id, food_id, position, grams)
    values (%L, %L, %L, 9, 1) $q$, (select r #>> '{value,id}' from r1), '7e000000-0000-4000-8000-0000000000c3',
    (select theirs from f)), '23503', null, 'the composite foreign key refuses another client''s food');

select ok(exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
  where i.indexrelid = 'public.food_recipes_client'::regclass and a.attname = 'client_id'),
  'T-199 the recipes index leads with client_id');
select ok(exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
  where i.indexrelid = 'public.food_recipe_ingredients_client'::regclass and a.attname = 'client_id'),
  'T-199 the recipe ingredients index leads with client_id');

select * from finish();
rollback;
