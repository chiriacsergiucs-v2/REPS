-- food_grocery_lists, food_grocery_items and their commands (Tasks 164, 165, 173; F-118). Owner-only. Synthetic
-- accounts only: c3 shares nutrition with trainer T, T2 has no connection.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(36);

select tap.new_account_without_consent('7f000000-0000-4000-8000-0000000000d1', 'grocery-noconsent@example.test');
\set nc '''7f000000-0000-4000-8000-0000000000d1'''

create function tap.save(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_grocery_list(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create function tap.chk(p_sub uuid, p_op uuid, p_item uuid, p_on boolean) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_check_grocery_item(%L::uuid, %L::jsonb)', p_op,
    jsonb_build_object('itemId', p_item, 'checked', p_on)));
$$;
create function tap.food_of(p_sub uuid, p_name text) returns uuid language sql as $$
  select (tap.call(p_sub, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('name', p_name, 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '100',
      'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid;
$$;
create function tap.recipe_of(p_sub uuid, p_food uuid) returns uuid language sql as $$
  select (tap.call(p_sub, format('select public.food_save_recipe(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('name', 'Pilaf', 'batchWeightGrams', '500', 'entryZone', 'Europe/Bucharest', 'ingredients',
      jsonb_build_array(jsonb_build_object('foodId', p_food, 'grams', '100'))))) #>> '{value,id}')::uuid;
$$;
create function tap.line(p_label text, p_qty text, p_unit text, p_recipe uuid default null) returns jsonb
language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('label', p_label, 'quantity', p_qty, 'unit', p_unit,
    'recipeId', p_recipe));
$$;
create function tap.add(p_line jsonb) returns jsonb language sql as $$
  select jsonb_build_object('add', jsonb_build_array(p_line));
$$;
create temp table x as select tap.recipe_of(:c4, tap.food_of(:c4, 'Altul')) as their_recipe;

select is((select count(*) from unnest(array['public.food_save_grocery_list(gen_random_uuid(), ''{}''::jsonb)',
    'public.food_check_grocery_item(gen_random_uuid(), ''{}''::jsonb)']) c
  where tap.as_role('anon', null, 'select ' || c)->>'sqlstate' = '42501'), 2::bigint, 'T-020 anon calls neither');
select is((select count(*) from unnest(array['food_grocery_lists', 'food_grocery_items']) t
  where tap.as_role('anon', null, format('select count(*) from public.%I', t))->>'sqlstate' = '42501'), 2::bigint,
  'T-020 anon reads neither table');
select is(tap.save(null, gen_random_uuid(), tap.add(tap.line('Orez', '1', 'g'))) #>> '{error,kind}',
  'unauthenticated', 'a save needs an actor');
select is(tap.save(:nc, gen_random_uuid(), tap.add(tap.line('Orez', '1', 'g'))) #>> '{error,kind}',
  'consent_required', 'the consent gate refuses');

select is(tap.save(:c3, gen_random_uuid(), tap.add(tap.line('Orez', q.v, 'g'))) #> '{error}',
  '{"kind": "invalid", "field": "quantity", "code": "positive", "line": 1}'::jsonb, 'quantity ' || q.v || ' is refused')
  from (values ('0'), ('-1'), ('NaN')) q(v);
select is(tap.save(:c3, gen_random_uuid(), tap.add(tap.line('Orez', '1', 'cup'))) #>> '{error,field}', 'unit',
  'an unknown unit is refused');
select is(tap.save(:c3, gen_random_uuid(), tap.add(tap.line('Orez', '1', 'g', (select their_recipe from x))))
  #>> '{error,kind}', 'not_found', 'another client''s recipe is not a source');
select is(tap.save(:c3, gen_random_uuid(), jsonb_build_object('removeIds', jsonb_build_array(gen_random_uuid())))
  #>> '{error,kind}', 'not_found', 'removing from a missing list is typed');
select is((select count(*) from public.food_grocery_lists where client_id in (:c3, :nc)), 0::bigint,
  'refusals store nothing');

\set op1 '''7f000000-0000-4000-8000-000000000001'''
create temp table s1 as select tap.save(:c3, :op1, jsonb_build_object('add',
  jsonb_build_array(tap.line('Orez', '200.0', 'g'), tap.line('Lapte', '1', 'l')))) r;
select is((select r #>> '{value,items,0,quantity}' from s1), '200', 'a save stores canonical quantities');
select is(tap.save(:c3, :op1, jsonb_build_object('add',
  jsonb_build_array(tap.line('Orez', '200.0', 'g'), tap.line('Lapte', '1', 'l')))), (select r from s1),
  'the same operation id returns the first result');
select is((select count(*) from public.food_grocery_items where client_id = :c3), 2::bigint, 'and writes once');
select is(jsonb_array_length(tap.save(:c3, gen_random_uuid(), tap.add(tap.line('Orez', '200', 'g')))
  #> '{value,items}'), 3, 'an added line is never merged into one not sent, nor drops one');

create temp table i as select (select r #>> '{value,items,0,id}' from s1)::uuid as item;
\set op2 '''7f000000-0000-4000-8000-000000000002'''
create temp table c1 as select tap.chk(:c3, :op2, (select item from i), true) r;
select is(tap.chk(:c3, :op2, (select item from i), true), (select r from c1), 'a repeated check answers the first');
select is((select revision from public.food_grocery_lists where client_id = :c3), 4, 'and changes the list once');
select is(tap.chk(a.who, gen_random_uuid(), (select item from i), false) #>> '{error,kind}', 'not_found',
  'another account cannot check the item') from (values (:c4::uuid), (:t::uuid), (:t2::uuid)) a(who);
select is(tap.save(:c4, gen_random_uuid(), jsonb_build_object('add', jsonb_build_array(tap.line('Unt', '1', 'g')),
  'removeIds', jsonb_build_array((select item from i)))) #>> '{ok}', 'true', 'another account names the id');
select is((select checked::text || '/' || (select count(*) from public.food_grocery_items where client_id = :c3)
  from public.food_grocery_items where id = (select item from i)), 'true/3', 'and nothing of the owner changed');
select is(tap.as_role('authenticated', a.who, format('select count(*) from public.%I where client_id = %L',
    t.name, :c3::uuid))->>'value', '0', t.name || ': another account reads nothing')
  from unnest(array['food_grocery_lists', 'food_grocery_items']) t(name), (values (:t::uuid)) a(who);
select is(tap.as_role('authenticated', :c3, 'update public.food_grocery_items set checked = false')->>'sqlstate',
  '42501', 'no direct write');

-- Task 165: the build. c3 has one food in two recipes, a per-100-mL food and two diary entries without a food id.
create function tap.build(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_build_grocery_list(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create function tap.lines(p_result jsonb) returns text language sql as $$
  select coalesce(string_agg(concat_ws(' ', i->>'label', i->>'quantity', i->>'unit'), ', ' order by concat_ws(' ', i->>'quantity', i->>'unit')), '')
    from jsonb_array_elements(p_result #> '{value,items}') i;
$$;
create temp table mine as select tap.food_of(:c3, 'Ovaz') as food;
create temp table r2 as select tap.recipe_of(:c3, food) as a, tap.recipe_of(:c3, food) as b from mine;
insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
  preparation_state, portion_quantity, portion_measure, energy_value, journal_date, entry_zone, created_operation_id)
select :c3, 'manual', 'Ovaz', 60, 'kcal', v.basis, 'as_sold', v.q, v.m, 60 * v.q * 0.01, '2026-11-02',
  'Europe/Bucharest', gen_random_uuid()
  from (values ('per_100_g', 'g', 40), ('per_100_ml', 'mL', 100)) v(basis, m, q);
delete from public.food_grocery_items where client_id = :c3;

select is(tap.build(null, gen_random_uuid(), '{}') #>> '{error,kind}', 'unauthenticated', 'a build needs an actor');
select is(tap.build(:c3, gen_random_uuid(), '{}') #> '{value,items}', '[]'::jsonb, 'no source is an empty list');
select is(tap.build(:c3, gen_random_uuid(), jsonb_build_object('recipeIds',
  jsonb_build_array((select their_recipe from x)))) #>> '{error,kind}', 'not_found', 'another client''s recipe');
select is(tap.build(:c3, gen_random_uuid(), '{"from":"2026-12-09","to":"2026-12-08"}') #>> '{error,code}',
  'before_from', 'a reversed range is refused');
\set op3 '''7f000000-0000-4000-8000-000000000003'''
create temp table both_in as select jsonb_build_object('recipeIds', jsonb_build_array(a, b), 'from', '2026-11-02',
  'to', '2026-11-02') j from r2;
create temp table built as select tap.build(:c3, :op3, (select j from both_in)) r;
select is(tap.lines((select r from built)), 'Ovaz 100 ml, Ovaz 200 g, Ovaz 40 g',
  'recipes sum by food id; other units and foodless entries stay apart');
select is(tap.build(:c3, :op3, (select j from both_in)), (select r from built), 'a repeated build answers the first');
select is(tap.build(:c3, gen_random_uuid(), (select j from both_in)) #>> '{error,code}', 'not_empty',
  'a build never touches a filled list');

-- Task 173: the plan source. A recipe on two days (250 of a 500 g batch with 100 g of the food) and the food itself.
delete from public.food_grocery_items where client_id = :c3;
create temp table slot as select (tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')
  #>> '{value,slots,0,id}')::uuid as id;
create temp table pl as select (tap.call(:c3, format('select public.food_save_plan(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('weekStart', '2026-12-07', 'items', jsonb_build_array(
    jsonb_build_object('weekday', 1, 'mealSlotId', slot.id, 'recipeId', r2.a, 'portion', '250'),
    jsonb_build_object('weekday', 2, 'mealSlotId', slot.id, 'recipeId', r2.a, 'portion', '250'),
    jsonb_build_object('weekday', 3, 'mealSlotId', slot.id, 'foodId', mine.food, 'portion', '30')))))
  #>> '{value,id}')::uuid as id
  from r2, mine, slot;
select is((select status from public.food_meal_plans where id = (select id from pl)), 'draft', 'a draft plan');
select is(tap.build(a.who, gen_random_uuid(), jsonb_build_object('planId', (select id from pl))) #>> '{error,kind}',
  'not_found', 'another account''s plan is not a source') from (values (:c4::uuid), (:t::uuid)) a(who);
select is(tap.lines(tap.build(:c3, gen_random_uuid(), jsonb_build_object('planId', (select id from pl)))),
  'Ovaz 130 g', 'the plan sums each day');

select * from finish();
rollback;
