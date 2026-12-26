-- Recipe steps and the prep session read (Task 177; F-114), migration 20261231104900. Owner-only, unique position, no
-- cross-client step, ingredients merged and scaled by the cooked batch weight. T-010, T-017, T-018. FX-01.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(13);

\set plan  '''e1770000-0000-4000-8000-000000000001'''
\set r1    '''e1770000-0000-4000-8000-0000000000b1'''
\set r2    '''e1770000-0000-4000-8000-0000000000b2'''
\set rice  '''e1770000-0000-4000-8000-0000000000f1'''
\set milk  '''e1770000-0000-4000-8000-0000000000f2'''
insert into public.food_personal_foods (id, client_id, name, basis, energy_unit, energy_value, entry_zone, entry_date,
  created_operation_id)
select f::uuid, :c3, n, 'per_100_g', 'kcal', 100, 'Europe/Bucharest', '2026-12-08', gen_random_uuid()
from (values (:rice, 'Orez'), (:milk, 'Lapte')) v(f, n);
insert into public.food_recipes (id, client_id, name, batch_weight_grams, entry_zone, entry_date, created_operation_id)
select i::uuid, :c3, n, w, 'Europe/Bucharest', '2026-12-08', gen_random_uuid()
from (values (:r1, 'Alfa', 800), (:r2, 'Beta', 300)) v(i, n, w);
insert into public.food_recipe_ingredients (recipe_id, client_id, food_id, position, grams)
values (:r1, :c3, :rice, 1, 200), (:r2, :c3, :rice, 1, 100), (:r2, :c3, :milk, 2, 200);
insert into public.food_recipe_steps (recipe_id, client_id, position, text, minutes)
values (:r1, :c3, 2, 'Fierbe.', null), (:r1, :c3, 1, 'Spala.', 5);
insert into public.food_meal_plans (id, client_id, week_start, created_operation_id)
values (:plan, :c3, '2026-12-07', gen_random_uuid());
insert into public.food_meal_plan_items (plan_id, client_id, position, weekday, recipe_id, portion)
values (:plan, :c3, 1, 1, :r1, 300), (:plan, :c3, 2, 2, :r1, 300), (:plan, :c3, 3, 3, :r2, 100);

select throws_ok(format('insert into public.food_recipe_steps (recipe_id, client_id, position, text) values (%L, %L, 1, ''x'')',
  :r1, :c3), '23505', null, 'a position is unique within a recipe');
select throws_ok(format('insert into public.food_recipe_steps (recipe_id, client_id, position, text) values (%L, %L, 9, ''x'')',
  :r1, :c4), '23503', null, 'a step on another client''s recipe is refused');

create temp table s as select tap.call(:c3, format('select public.food_prep_session(%L)', :plan)) r;
select is((select r #>> '{value,recipes,0,batchGrams}' from s), '600', 'a recipe on two days counts twice');
select is((select r #>> '{value,recipes,0,batchWeightGrams}' from s), '800', 'the cooked batch weight');
select is((select r #> '{value,recipes,0,steps}' from s),
  '[{"position": 1, "text": "Spala.", "minutes": 5}, {"position": 2, "text": "Fierbe.", "minutes": null}]'::jsonb,
  'steps in position order; unknown minutes stay null');
-- rice: 200*600/800 + 100*100/300 = 183.33; milk: 200*100/300 = 66.67
select is((select jsonb_agg(jsonb_build_array(x ->> 'name', x ->> 'grams')) from s, jsonb_array_elements(r #> '{value,ingredients}') x),
  '[["Lapte", "67"], ["Orez", "183"]]'::jsonb, 'ingredients are merged by food and rounded after the sum');
select is(tap.call(:c4, format('select public.food_prep_session(%L)', :plan)) #>> '{error,kind}', 'not_found',
  'T-018 another account: not_found');
select is(tap.call(:t, format('select public.food_prep_session(%L)', :plan)) #>> '{error,kind}', 'not_found',
  'the trainer with a nutrition grant: not_found');
select is(tap.call(:t, 'select to_jsonb(count(*)) from public.food_recipe_steps'), '0'::jsonb, 'T-017 the trainer reads no step');
select is(tap.call(:c3, 'select to_jsonb(count(*)) from public.food_recipe_steps'), '2'::jsonb, 'the owner reads both steps');
select is(tap.as_role('anon', null, format('select public.food_prep_session(%L)', :plan)) ->> 'sqlstate', '42501', 'T-020 anon');
update public.identity_health_consents set withdrawn_at = now() where account_id = :c3 and withdrawn_at is null;
select is(tap.call(:c3, 'select to_jsonb(count(*)) from public.food_recipe_steps'), '0'::jsonb,
  'without a current health consent the owner reads no step');
select isnt(tap.call(:c3, format('select public.food_prep_session(%L)', :plan)) #>> '{ok}', 'true',
  'and the prep session is refused');

select * from finish();
rollback;
