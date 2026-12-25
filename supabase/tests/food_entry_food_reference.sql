-- A food entry's personal food or recipe reference (Task 145; ADR-051) and the grocery merge that reads it.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(26);

create function tap.food_of(p_sub uuid, p_name text) returns uuid language sql as $$
  select (tap.call(p_sub, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('name', p_name, 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '100',
      'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid;
$$;
create temp table x as select tap.food_of(:c3, 'Iaurt') as food, tap.food_of(:c4, 'Altul') as theirs;
create function tap.line(p_date date, p_more jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Iaurt', 'labelEnergyValue', '100', 'energyUnit', 'kcal',
    'basis', 'per_100_g', 'portionQuantity', '50', 'portionMeasure', 'g', 'journalDate', p_date,
    'entryZone', 'Europe/Bucharest') || p_more;
$$;
create function tap.save(p_in jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3',
    format('select public.food_save_entry(gen_random_uuid(), %L::jsonb)', p_in));
$$;
create function tap.ref(p_id uuid) returns uuid language sql as $$
  select personal_food_id from public.food_entries where id = p_id;
$$;

create temp table e1 as select tap.save(tap.line('2027-03-01', jsonb_build_object('personalFoodId',
  (select food from x)))) r;
\set e1 '(select (r #>> ''{value,id}'')::uuid from e1)'
select is((select r #>> '{value,personalFoodId}' from e1), (select food::text from x), 'an entry names its own food');
select is(tap.save(tap.line('2027-03-01', jsonb_build_object('personalFoodId', (select theirs from x))))
  #>> '{error,field}', 'personalFoodId', 'another account''s food is refused');
select is(tap.save(tap.line('2027-03-01', '{"recipeId": "nope"}')) #>> '{error,field}', 'recipeId',
  'a bad recipe id is typed');
select is(tap.save(tap.line('2027-03-01', jsonb_build_object('personalFoodId', (select food from x),
  'recipeId', (select food from x)))) #>> '{error,code}', 'one_of', 'not both');
select ok(not (tap.save(tap.line('2027-04-01')) -> 'value') ? 'personalFoodId', 'an entry without one answers no key');

create temp table e2 as select tap.save(tap.line('2027-03-02', jsonb_build_object('route', 'copy', 'copiedFrom',
  :e1, 'portionQuantity', '70'))) r;
select is((select r #>> '{value,personalFoodId}' from e2), (select food::text from x), 'a copy keeps it');
create temp table e3 as select tap.save(tap.line('2027-03-02', jsonb_build_object('route', 'copy', 'copiedFrom',
  :e1, 'labelEnergyValue', '90'))) r;
select ok(not (select r -> 'value' from e3) ? 'personalFoodId', 'a copy with another value does not');
create temp table rep as select tap.call(:c3, format('select public.food_repeat_entry(gen_random_uuid(), %L, '
  'array[''2027-03-03'']::date[])', :e1)) r;
select is((select r #>> '{value,entries,0,personalFoodId}' from rep), (select food::text from x), 'a repeat keeps it');

-- A grocery build merges by the food: three days, one line.
create function tap.build(p_from date, p_to date) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3', format(
    'select public.food_build_grocery_list(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('from', p_from, 'to', p_to)));
$$;
select tap.call(:c3, format('select public.food_delete_grocery_list(gen_random_uuid())'));
select tap.save(tap.line('2027-05-01', jsonb_build_object('personalFoodId', (select food from x), 'foodName', 'Iaurt')));
select tap.save(tap.line('2027-05-02', jsonb_build_object('personalFoodId', (select food from x), 'foodName', 'Iaurt 2%')));
select tap.save(tap.line('2027-05-03', jsonb_build_object('personalFoodId', (select food from x))));
create temp table g as select tap.build('2027-05-01', '2027-05-03') r;
select is((select jsonb_array_length(r #> '{value,items}') from g), 1, 'the same own food on three days: one line');
select is((select r #>> '{value,items,0,quantity}' from g), '150', 'with the sum');

-- A value change drops the reference; a portion change keeps it.
create temp table rv as select tap.call(:c3, format('select public.food_revise_entry(gen_random_uuid(), %L, 1, %L::jsonb)',
  :e1, tap.line('2027-03-01', '{"portionQuantity": "60.0", "labelEnergyValue": "100.0"}'))) r;
select is((select r #>> '{value,personalFoodId}' from rv), (select food::text from x), 'a new portion keeps it');
select tap.call(:c3, format('select public.food_revise_entry(gen_random_uuid(), %L, 2, %L::jsonb)',
  :e1, tap.line('2027-03-01', '{"foodName": "Alt nume"}')));
select is(tap.ref(:e1), null, 'a new name drops it');

-- A saved meal keeps the reference and the log gives it to the entry.
create temp table sm as select tap.call(:c3, format('select public.food_save_saved_meal(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('name', 'Gustare', 'lines', jsonb_build_array(tap.line('2027-03-01',
    jsonb_build_object('personalFoodId', (select food from x))))))) r;
select is((select r #>> '{value,lines,0,personalFoodId}' from sm), (select food::text from x), 'a saved line names it');
create temp table lg as select tap.call(:c3, format('select public.food_log_saved_meal(gen_random_uuid(), %L, '
  '''2027-03-09'', ''Europe/Bucharest'')', (select r #>> '{value,id}' from sm))) r;
select is((select r #>> '{value,entries,0,personalFoodId}' from lg), (select food::text from x), 'the logged entry too');
select is(tap.call(:c3, format('select public.food_save_saved_meal(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('name', 'Gustare', 'lines', jsonb_build_array(tap.line('2027-03-01',
    jsonb_build_object('personalFoodId', (select theirs from x))))))) #>> '{error,line}', '1',
  'another account''s food is refused on a line');

-- The plan day command names the food and the recipe.
create temp table rc as select (tap.call(:c3, format('select public.food_save_recipe(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('name', 'Pilaf', 'batchWeightGrams', '500', 'entryZone', 'Europe/Bucharest', 'ingredients',
  jsonb_build_array(jsonb_build_object('foodId', (select food from x), 'grams', '100'))))) #>> '{value,id}')::uuid id;
create temp table pl as select (tap.call(:c3, format('select public.food_save_plan(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('weekStart', '2027-06-07', 'items', (select jsonb_agg(jsonb_build_object('weekday', 1,
    'mealSlotId', s, 'portion', '50') || v.r order by v.n) from (values (1, jsonb_build_object('foodId', (select food from x))),
    (2, jsonb_build_object('recipeId', (select id from rc)))) v(n, r),
    lateral (select tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')
      #>> '{value,slots,0,id}' s) m)))) #>> '{value,id}')::uuid id;
create temp table day as select tap.call(:c3, format('select public.food_add_plan_day_to_diary(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('planId', (select id from pl), 'weekday', 1, 'entryZone', 'Europe/Bucharest'))) r;
select is((select r #>> '{value,entries,0,personalFoodId}' from day), (select food::text from x), 'a planned food');
select is((select r #>> '{value,entries,1,recipeId}' from day), (select id::text from rc), 'a planned recipe');

-- Deleting the food's account rows is not the entry's end: the reference is cleared, the entry stays.
select is((select count(*) from public.food_entries where client_id = :c3 and personal_food_id is not null) > 0, true,
  'entries reference the food');
select is(tap.call(:c4, 'select to_jsonb((select count(*) from public.food_entries where personal_food_id is not null))')
  #>> '{}', '0', 'T-010 another account reads none');
select col_is_null('public', 'food_entries', 'personal_food_id', 'the column is additive and nullable');

-- A catalog entry keeps its product on a copy, a repeat and a saved meal (audit P3-06).
insert into public.food_catalog_products (id, source, source_code, name, energy_kcal_per_100g, fetched_at)
values ('c0000000-0000-4000-8000-000000000001', 'curated', 'sintetic-p306', 'Lapte sintetic', 100, now());
create temp table c1 as select tap.save(tap.line('2027-07-01',
  '{"route": "catalog", "catalogProductId": "c0000000-0000-4000-8000-000000000001"}')) r;
\set c1 '(select (r #>> ''{value,id}'')::uuid from c1)'
select is((select r #>> '{value,catalogProductId}' from c1), 'c0000000-0000-4000-8000-000000000001', 'a catalog entry');
select is(tap.save(tap.line('2027-07-02', jsonb_build_object('route', 'copy', 'copiedFrom', :c1)))
  #>> '{value,catalogProductId}', 'c0000000-0000-4000-8000-000000000001', 'a copy keeps the product');
select is(tap.call(:c3, format('select public.food_repeat_entry(gen_random_uuid(), %L, '
  'array[''2027-07-03'']::date[])', :c1)) #>> '{value,entries,0,catalogProductId}',
  'c0000000-0000-4000-8000-000000000001', 'a repeat keeps the product');
create temp table cm as select tap.call(:c3, format('select public.food_save_saved_meal(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('name', 'Mic dejun', 'lines', jsonb_build_array(tap.line('2027-07-01',
    '{"catalogProductId": "c0000000-0000-4000-8000-000000000001"}'))))) r;
select is((select r #>> '{value,lines,0,catalogProductId}' from cm), 'c0000000-0000-4000-8000-000000000001',
  'a saved line names the product');
select is(tap.call(:c3, format('select public.food_log_saved_meal(gen_random_uuid(), %L, '
  '''2027-07-04'', ''Europe/Bucharest'')', (select r #>> '{value,id}' from cm))) #>> '{value,entries,0,catalogProductId}',
  'c0000000-0000-4000-8000-000000000001', 'the logged entry too');
select tap.call(:c3, format('select public.food_delete_grocery_list(gen_random_uuid())'));
create temp table cg as select tap.build('2027-07-01', '2027-07-04') r;
select is((select jsonb_array_length(r #> '{value,items}') from cg), 1, 'one product, one grocery line');

select * from finish();
rollback;
