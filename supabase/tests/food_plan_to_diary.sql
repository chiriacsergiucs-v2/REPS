-- food_add_plan_day_to_diary (Task 170, PT-231; F-109; C-FO-85), migration 20261231097600. Writes one entry per planned
-- item of a plan day from the values the recipe or food has now. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(26);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'diary-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''

create function tap.food_of(p_sub uuid, p_more jsonb) returns uuid language sql as $$
  select (tap.call(p_sub, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('basis', 'per_100_g', 'energyUnit', 'kcal', 'entryZone', 'Europe/Bucharest') || p_more))
    #>> '{value,id}')::uuid;
$$;
create temp table f as select
  tap.food_of(:c3, '{"name": "Orez", "energyValue": "100", "proteinPerBasis": "10"}') as rice,
  tap.food_of(:c3, '{"name": "Ulei", "energyValue": "900", "proteinPerBasis": "0", "fatPerBasis": "100"}') as oil;
-- 200 g rice and 100 g oil, 600 g cooked: 1100 kcal and 20 g protein in the batch; fat unknown (the rice has none).
create temp table x as select f.rice, f.oil,
  (tap.call(:c3, format('select public.food_save_recipe(gen_random_uuid(), %L::jsonb)', jsonb_build_object(
    'name', 'Pilaf', 'batchWeightGrams', '600', 'entryZone', 'Europe/Bucharest', 'ingredients', jsonb_build_array(
    jsonb_build_object('foodId', f.rice, 'grams', '200'), jsonb_build_object('foodId', f.oil, 'grams', '100')))))
    #>> '{value,id}')::uuid as recipe,
  (tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)') #>> '{value,slots,0,id}')::uuid
    as slot
  from f;

create function tap.it(p_day int, p_portion text, p_recipe uuid, p_food uuid) returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('weekday', p_day, 'mealSlotId', (select slot from x),
    'recipeId', p_recipe, 'foodId', p_food, 'portion', p_portion));
$$;
-- Tuesday: 300 g of the recipe and 50 g of rice. Wednesday: the oil. Week of Monday 2026-12-28.
create temp table p as select (tap.call(:c3, format('select public.food_save_plan(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('weekStart', '2026-12-28', 'items', jsonb_build_array(
    tap.it(2, '300', (select recipe from x), null), tap.it(2, '50', null, (select rice from x)),
    tap.it(3, '10', null, (select oil from x)))))) #>> '{value,id}')::uuid as id;

create function tap.input(p_day int) returns jsonb language sql as $$
  select jsonb_build_object('planId', (select id from p), 'weekday', p_day, 'entryZone', 'Europe/Bucharest');
$$;
create function tap.add(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_add_plan_day_to_diary(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create function tap.entries() returns bigint language sql as $$
  select count(*) from public.food_entries where client_id = '7e000000-0000-4000-8000-0000000000c3'
    and journal_date between '2026-12-28' and '2027-01-03'
$$;

select is(tap.as_role('anon', null, 'select public.food_add_plan_day_to_diary(gen_random_uuid(), ''{}''::jsonb)')
  ->>'sqlstate', '42501', 'T-020 anon cannot call it');
select is(tap.add(null, gen_random_uuid(), tap.input(2)) #>> '{error,kind}', 'unauthenticated', 'it needs an actor');
select is(tap.add(:nc, gen_random_uuid(), tap.input(2)) #>> '{error,kind}', 'consent_required', 'the consent gate');
select is(tap.add(:c4, gen_random_uuid(), tap.input(2)) #>> '{error,kind}', 'not_found',
  'T-010 another account gets not_found');
select is(tap.add(:t, gen_random_uuid(), tap.input(2)) #>> '{error,kind}', 'not_found',
  'T-010 a trainer with the nutrition grant gets not_found');
-- A trace value in a large batch still adds: the per-100 g quotient is rounded.
create temp table trace as select (tap.call(:c3, format('select public.food_save_recipe(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('name', 'Supa', 'batchWeightGrams', '6000', 'entryZone', 'Europe/Bucharest', 'ingredients',
    jsonb_build_array(jsonb_build_object('foodId', tap.food_of(:c3, jsonb_build_object('name', 'Trace',
      'energyValue', '100', 'fatPerBasis', '0.1')), 'grams', '5'))))) #>> '{value,id}')::uuid as id;
create temp table tp as select (tap.call(:c3, format('select public.food_save_plan(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('weekStart', '2027-02-01', 'items', jsonb_build_array(jsonb_build_object('weekday', 1,
    'mealSlotId', (tap.call(:c3, 'select to_jsonb(min(id::text)) from public.food_meal_slots') #>> '{}'),
    'recipeId', (select id from trace), 'portion', '300'))))) #>> '{value,id}')::uuid as id;
select is(tap.add(:c3, gen_random_uuid(), jsonb_build_object('planId', (select id from tp), 'weekday', 1,
  'entryZone', 'Europe/Bucharest')) #>> '{ok}', 'true', 'a tiny macro quotient is not refused');

select is(tap.add(:c3, gen_random_uuid(), tap.input(d.v)) #>> '{error,field}', 'weekday', 'weekday ' || d.v || ' is refused')
  from (values (0), (8)) d(v);
select is(tap.add(:c3, gen_random_uuid(), tap.input(5)) #> '{error}',
  '{"kind": "invalid", "field": "weekday", "code": "no_items"}'::jsonb, 'a day with nothing planned is refused');
select is(tap.add(:c3, gen_random_uuid(), tap.input(2) || '{"entryZone": "Nowhere/City"}') #>> '{error,field}',
  'entryZone', 'an unknown zone is refused');
select is(tap.entries(), 0::bigint, 'the refusals wrote nothing');

create temp table a1 as select tap.add(:c3, '7e170000-0000-4000-8000-000000000001', tap.input(2)) r;
select is((select jsonb_path_query_array(r, '$.value.entries[*].journalDate') from a1),
  '["2026-12-29", "2026-12-29"]'::jsonb, 'one entry per planned item on the date of the plan day');
select is((select jsonb_build_object('name', e->>'foodName', 'basis', e->>'basis', 'quantity', e->>'portionQuantity',
    'measure', e->>'portionMeasure', 'energy', round((e->>'energyValue')::numeric, 9)::text, 'unit', e->>'energyUnit', 'route', e->>'route',
    'slot', e->>'mealSlotId' = (select slot::text from x), 'fat', e->'fatPerBasis')
  from a1, lateral (select r #> '{value,entries,0}' e) z),
  '{"name": "Pilaf", "basis": "per_100_g", "quantity": "300", "measure": "g", "energy": "550.000000000", "unit": "kcal",
    "route": "copy", "slot": true, "fat": null}'::jsonb,
  'a recipe item follows the recipe values: 300 g of 1100 kcal in 600 g is 550, the unknown fat stays unknown');
select is((select jsonb_build_array(e->>'foodName', e->>'energyValue', e->>'proteinPerBasis', e->>'portionQuantity')
  from a1, lateral (select r #> '{value,entries,1}' e) z), '["Orez", "50", "10", "50"]'::jsonb,
  'a food item copies the food values');
select is(tap.add(:c3, '7e170000-0000-4000-8000-000000000001', tap.input(2)), (select r from a1),
  'AC 1 the same operation id answers the first result');
select is(tap.entries(), 2::bigint, 'AC 1 and the entries are written once');
select is(tap.add(:c3, '7e170000-0000-4000-8000-000000000001', tap.input(3)) #>> '{error,kind}', 'operation_conflict',
  'T-026 the same id with another day conflicts');

-- AC 4: the day total, as the owner reads it.
select is(tap.call(:c3, 'select to_jsonb((select total_unrounded::numeric(12,3)::text from public.food_day_totals '
  'where journal_date = ''2026-12-29''))') #>> '{}', '600.000', 'AC 4 the day total holds 550 + 50 kcal');
select is(tap.call(:c3, 'select to_jsonb((select total_unrounded::numeric(12,3)::text from public.food_day_macro_totals '
  'where journal_date = ''2026-12-29'' and macro = ''protein''))') #>> '{}', '15.000', 'AC 4 and the protein');

-- AC 2: the values are those of the item's food at the time of the call.
update public.food_personal_foods set energy_value = 200 where id = (select rice from x);
select is(tap.add(:c3, gen_random_uuid(), tap.input(2)) #>> '{value,entries,1,energyValue}', '100',
  'AC 2 the entry follows the values stored now');
select is((select min(energy_value)::text from public.food_entries
    where food_name = 'Orez' and journal_date = '2026-12-29'), '50',
  'AC 2 an entry already written keeps its values');

-- AC 3: an item without usable values refuses the whole day.
update public.food_personal_foods set deleted_at = now() where id = (select oil from x);
select is(tap.add(:c3, gen_random_uuid(), tap.input(3)) #> '{error}',
  '{"kind": "invalid", "field": "reference", "code": "no_values", "line": 3}'::jsonb, 'AC 3 a deleted food');
update public.food_personal_foods set energy_unit = 'kJ' where id = (select oil from x);
select is(tap.add(:c3, gen_random_uuid(), tap.input(2)) #> '{error}',
  '{"kind": "invalid", "field": "reference", "code": "no_values", "line": 1}'::jsonb,
  'AC 3 a recipe whose lines have no single unit');
update public.food_personal_foods set energy_unit = 'kcal', energy_value = 100000, deleted_at = null
  where id = (select oil from x);
update public.food_meal_plan_items set portion = 200 where food_id = (select oil from x);
select is(tap.add(:c3, gen_random_uuid(), tap.input(3)) #> '{error}',
  '{"kind": "invalid", "field": "energyValue", "code": "too_large", "line": 3}'::jsonb,
  'AC 3 the existing entry rules apply');
select is(tap.entries(), 4::bigint, 'AC 3 the refusals wrote nothing');

update public.identity_health_consents set withdrawn_at = now() where account_id = :c3;
select is(tap.add(:c3, gen_random_uuid(), tap.input(2)) #>> '{error,kind}', 'consent_required',
  'ADR-044 after withdrawal nothing is added');

select * from finish();
rollback;
