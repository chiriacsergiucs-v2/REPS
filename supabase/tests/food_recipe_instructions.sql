-- Recipe instructions and ingredient text lines (Task 440; PF-058), migration 20261231104400. Save, keep, remove,
-- refusals, replay, trainer read through the nutrition grant (ADR-043). Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(17);

create temp table f as select (tap.call(:c3, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
  '{"name": "Orez", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "100", "entryZone": "Europe/Bucharest"}'))
  #>> '{value,id}')::uuid as id;
create function tap.save(p_op uuid, p_extra jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3', format('select public.food_save_recipe(%L::uuid, %L::jsonb)', p_op,
    jsonb_build_object('name', 'Orez fiert', 'batchWeightGrams', '500', 'entryZone', 'Europe/Bucharest',
      'ingredients', jsonb_build_array(jsonb_build_object('foodId', (select id from f), 'grams', '100'))) || p_extra)) $$;

create temp table r1 as select tap.save('e4400000-0000-4000-8000-000000000001',
  '{"instructions": "Fierbe.", "ingredientLines": ["100 g orez", "apă"]}') r;
select is((select r #>> '{value,instructions}' from r1), 'Fierbe.', 'instructions are saved');
select is((select r #> '{value,ingredientLines}' from r1), '["100 g orez", "apă"]'::jsonb, 'the lines keep their order');
select is(tap.save('e4400000-0000-4000-8000-000000000001', '{"instructions": "Fierbe.", "ingredientLines": ["100 g orez", "apă"]}'),
  (select r from r1), 'a replay answers the first result');
select is((select count(*) from public.food_recipes where client_id = :c3), 1::bigint, 'and stores one recipe');

create function tap.rev(p_base int, p_extra jsonb) returns jsonb language sql as $$
  select tap.save(gen_random_uuid(), jsonb_build_object('recipeId', (select r #>> '{value,id}' from r1),
    'baseRevision', p_base::text) || p_extra) $$;
select is(tap.rev(1, '{}') #>> '{value,instructions}', 'Fierbe.', 'an absent key keeps the instructions');
select is((select cardinality(ingredient_lines) from public.food_recipes where client_id = :c3), 2, 'and the lines');
select is(tap.rev(2, '{"instructions": "  "}') #> '{error}', '{"kind": "invalid", "field": "instructions", "code": "invalid"}'::jsonb,
  'blank instructions are refused');
select is(tap.rev(2, jsonb_build_object('instructions', repeat('a', 2001))) #>> '{error,code}', 'too_long', '2001 characters are refused');
select is(tap.rev(2, '{"ingredientLines": "unu"}') #>> '{error,code}', 'invalid', 'lines must be an array');
select is(tap.rev(2, jsonb_build_object('ingredientLines', to_jsonb(array_fill('x'::text, array[101])))) #>> '{error,code}',
  'too_many', '101 lines are refused');
select is(tap.rev(2, '{"ingredientLines": ["a", " "]}') #> '{error}',
  '{"kind": "invalid", "field": "ingredientLines", "code": "invalid", "line": 2}'::jsonb, 'a blank line names its number');
select is((select revision from public.food_recipes where client_id = :c3), 2, 'the refusals stored nothing');
select is(tap.call(:t, 'select to_jsonb(instructions) from public.food_recipes'), '"Fierbe."'::jsonb,
  'ADR-043 the trainer with the nutrition grant reads it');
select is(tap.call(:c4, 'select to_jsonb(count(*)) from public.food_recipes'), '0'::jsonb, 'another account reads nothing');
create temp table gone as select tap.rev(2, '{"instructions": null, "ingredientLines": null}') r;
select is((select r #> '{value,instructions}' from gone), 'null'::jsonb, 'null removes the instructions');
select is((select r #> '{value,ingredientLines}' from gone), 'null'::jsonb, 'and the lines');
select is(tap.save(gen_random_uuid(), '{}') #> '{value,instructions}', 'null'::jsonb, 'a recipe without them has null');

select * from finish();
rollback;
