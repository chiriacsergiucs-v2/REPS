-- food_meal_plans, food_meal_plan_items, food_save_plan and food_activate_plan (Task 169, PT-230; F-109 User-built
-- weekly meal plan with drafts; ADR-034), migration 20261231097300. Owner-only. Synthetic accounts only: c3 shares
-- nutrition with trainer T, T2 has no connection.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(50);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'plan-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''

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
create function tap.slot_of(p_sub uuid) returns uuid language sql as $$
  select (tap.call(p_sub, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')
    #>> '{value,slots,0,id}')::uuid;
$$;
create temp table f as select tap.food_of(:c3, 'Orez') as food, tap.food_of(:c4, 'Altul') as their_food;
create temp table x as select f.food, tap.recipe_of(:c3, f.food) as recipe, tap.slot_of(:c3) as slot,
  f.their_food, tap.recipe_of(:c4, f.their_food) as their_recipe, tap.slot_of(:c4) as their_slot from f;

create function tap.save(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_plan(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create function tap.activate(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_activate_plan(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create function tap.it(p_day int, p_portion text, p_recipe uuid default null, p_food uuid default null,
  p_slot uuid default null) returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('weekday', p_day, 'mealSlotId', coalesce(p_slot, (select slot from x)),
    'recipeId', p_recipe, 'foodId', p_food, 'portion', p_portion));
$$;
create function tap.pl(p_items jsonb, p_week text default '2026-12-07') returns jsonb language sql as $$
  select jsonb_build_object('weekStart', p_week, 'items', p_items);
$$;
create function tap.counts() returns text language sql as $$
  select (select count(*) from public.food_meal_plans) || '/' || (select count(*) from public.food_meal_plan_items)
$$;
-- The same recipe on three days and one food.
create temp table week as select jsonb_build_array(
  tap.it(1, '250.50', (select recipe from x)), tap.it(2, '250', (select recipe from x)),
  tap.it(5, '250', (select recipe from x)), tap.it(1, '80', null, (select food from x))) l;

select is((select count(*) from unnest(array['public.food_save_plan(gen_random_uuid(), ''{}''::jsonb)',
    'public.food_activate_plan(gen_random_uuid(), ''{}''::jsonb)']) c
  where tap.as_role('anon', null, 'select ' || c)->>'sqlstate' = '42501'), 2::bigint, 'T-020 anon calls neither');
select is((select count(*) from unnest(array['food_meal_plans', 'food_meal_plan_items']) t
  where tap.as_role('anon', null, format('select count(*) from public.%I', t))->>'sqlstate' = '42501'), 2::bigint,
  'T-020 anon reads neither table');
select is(tap.save(null, gen_random_uuid(), tap.pl((select l from week))) #>> '{error,kind}', 'unauthenticated',
  'a save needs an actor');
select is(tap.activate(null, gen_random_uuid(), '{}') #>> '{error,kind}', 'unauthenticated', 'activation too');
select is(tap.save(:nc, gen_random_uuid(), tap.pl((select l from week))) #>> '{error,kind}', 'consent_required',
  'the consent gate refuses');

-- Refusals store nothing.
select is(tap.save(:c3, gen_random_uuid(), tap.pl((select l from week), w.v)) #>> '{error,field}', 'weekStart',
  'week start ' || w.v || ' is refused') from (values ('x'), ('2026-02-30'), ('2026-12-08')) w(v);
select is(tap.save(:c3, gen_random_uuid(), tap.pl('[]')) #>> '{error,field}', 'items', 'no item is refused');
select is(tap.save(:c3, gen_random_uuid(), tap.pl(jsonb_build_array(tap.it(d.v, '1', (select recipe from x)))))
  #> '{error}', '{"kind": "invalid", "field": "weekday", "code": "invalid", "line": 1}'::jsonb,
  'weekday ' || d.v || ' is refused') from (values (0), (8)) d(v);
select is(tap.save(:c3, gen_random_uuid(), tap.pl(jsonb_build_array(tap.it(1, p.v, (select recipe from x)))))
  #> '{error}', '{"kind": "invalid", "field": "portion", "code": "positive", "line": 1}'::jsonb,
  'portion ' || p.v || ' is refused') from (values ('0'), ('-1'), ('NaN')) p(v);
select is(tap.save(:c3, gen_random_uuid(), tap.pl(jsonb_build_array(tap.it(1, '1')))) #>> '{error,field}', 'reference',
  'an item with no reference is refused');
select is(tap.save(:c3, gen_random_uuid(), tap.pl(jsonb_build_array(
    tap.it(1, '1', (select recipe from x), (select food from x))))) #>> '{error,field}', 'reference',
  'an item with both references is refused');
select is(tap.save(:c3, gen_random_uuid(), tap.pl(jsonb_build_array(tap.it(1, '1', (select recipe from x)), v.item)))
  #> '{error}', '{"kind": "not_found", "line": 2}'::jsonb, v.what || ' of another client is not_found')
from x, lateral (values ('a recipe', tap.it(2, '1', x.their_recipe)), ('a food', tap.it(2, '1', null, x.their_food)),
  ('a meal slot', tap.it(2, '1', x.recipe, null, x.their_slot))) v(what, item);
select is(tap.save(:c3, gen_random_uuid(), tap.pl((select l from week)) || '{"source": "trainer"}') #>> '{error,field}',
  'source', 'the owner cannot write a trainer plan');
select is(tap.counts(), '0/0', 'every refusal stored nothing');

-- Create, replay (AC 2), several days (AC 3).
create temp table p1 as select tap.save(:c3, '7e169000-0000-4000-8000-000000000001', tap.pl((select l from week))) r;
select is((select jsonb_build_object('ok', r->>'ok', 'status', r #>> '{value,status}', 'source', r #>> '{value,source}',
    'week', r #>> '{value,weekStart}', 'rev', r #>> '{value,revision}', 'portion', r #>> '{value,items,0,portion}')
  from p1), '{"ok": "true", "status": "draft", "source": "self", "week": "2026-12-07", "rev": "1", "portion": "250.5"}'
  ::jsonb, 'a save makes a draft');
select is((select jsonb_path_query_array(r, '$.value.items[*] ? (@.recipeId != null).weekday') from p1),
  '[1, 2, 5]'::jsonb, 'AC 3 the same meal is placed on several days');
select is(tap.save(:c3, '7e169000-0000-4000-8000-000000000001', tap.pl((select l from week))), (select r from p1),
  'AC 2 the same operation id answers the first result');
select is(tap.counts(), '1/4', 'AC 2 and writes once');
select is(tap.save(:c3, '7e169000-0000-4000-8000-000000000001', tap.pl((select l from week), '2026-12-14'))
  #>> '{error,kind}', 'operation_conflict', 'the same id with another payload conflicts');

-- AC 1: the constraint, past the command.
select throws_ok('update public.food_meal_plans set status = ''archived''', '23514', null,
  'AC 1 status accepts only draft or active');
-- AC 5: the database itself refuses another client's recipe, food or slot.
select throws_ok(format('update public.food_meal_plan_items set %I = %L where position = %s', v.col, v.id, v.pos),
  '23503', null, 'AC 5 the foreign key refuses another client''s ' || v.col)
from x, lateral (values ('recipe_id', x.their_recipe, 1), ('food_id', x.their_food, 4),
  ('meal_slot_id', x.their_slot, 1)) v(col, id, pos);

-- Revise (T-025) and activate.
create function tap.pid() returns uuid language sql as $$ select (r #>> '{value,id}')::uuid from p1 $$;
create function tap.act(p_base int) returns jsonb language sql as $$
  select jsonb_build_object('planId', tap.pid(), 'baseRevision', p_base);
$$;
create function tap.rev(p_base int) returns jsonb language sql as $$
  select tap.pl(jsonb_build_array(tap.it(3, '100', null, (select food from x)))) || tap.act(p_base);
$$;
select is(tap.save(:c3, gen_random_uuid(), tap.rev(1)) #>> '{value,revision}', '2', 'a revise bumps the revision');
select is(tap.counts(), '1/1', 'and replaces the items');
select is(tap.save(:c3, gen_random_uuid(), tap.rev(1)) #> '{error,currentRevision}', '2'::jsonb,
  'T-025 a stale save answers stale_revision');
select is(tap.activate(:c3, gen_random_uuid(), tap.act(1)) #>> '{error,kind}', 'stale_revision',
  'T-025 a stale activation too');
select is(tap.activate(:c4, gen_random_uuid(), tap.act(2)) #>> '{error,kind}', 'not_found',
  'T-010 another account cannot activate the plan');
select is(tap.save(:c4, gen_random_uuid(), tap.pl(jsonb_build_array(
    tap.it(1, '1', (select their_recipe from x), null, (select their_slot from x)))) || tap.act(2))
  #>> '{error,kind}', 'not_found', 'T-010 another account cannot revise it');
select is((select status from public.food_meal_plans), 'draft', 'and it is still a draft');
create temp table a1 as select tap.activate(:c3, '7e169000-0000-4000-8000-000000000002', tap.act(2)) r;
select is((select jsonb_build_array(r #>> '{value,status}', r #>> '{value,revision}') from a1),
  '["active", "3"]'::jsonb, 'activation makes the plan active and bumps the revision');
select is(tap.activate(:c3, '7e169000-0000-4000-8000-000000000002', tap.act(2)), (select r from a1),
  'an activation replay answers the first result');
select is(tap.activate(:c3, gen_random_uuid(), tap.act(3)) #>> '{value,revision}', '3',
  'activating an active plan changes nothing');
select is(tap.save(:c3, gen_random_uuid(), tap.rev(3)) #>> '{value,status}', 'active', 'a revise keeps the status');

-- What a plan item depends on.
select is(tap.call(:c3, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('foodId', (select food from x), 'baseRevision', '1', 'name', 'Orez', 'basis', 'per_100_ml',
      'energyUnit', 'kcal', 'energyValue', '100'))) #> '{error}',
  '{"kind": "invalid", "field": "basis", "code": "in_use"}'::jsonb, 'a food in a plan keeps its basis');
select tap.call(:c3, format('select public.food_save_meal_slots(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('baseRevision', 1, 'slots', jsonb_build_array(jsonb_build_object('label', 'Alta')))));
select is((select count(*) || '/' || count(meal_slot_id) from public.food_meal_plan_items), '1/0',
  'deleting a meal slot keeps the item without a slot');

-- AC 4: owner-only rows.
create function tap.seen(p_sub uuid) returns text language sql as $$
  select tap.call(p_sub, 'select to_jsonb((select count(*) from public.food_meal_plans) || ''/'' || '
    '(select count(*) from public.food_meal_plan_items))') #>> '{}';
$$;
select is(tap.seen(:c3), '1/1', 'AC 4 the owner reads the plan');
select is(tap.seen(:c4), '0/0', 'AC 4 T-010 another client reads nothing');
select is(tap.seen(:t), '0/0', 'AC 4 T-010 a trainer with the nutrition grant reads nothing');
select is(tap.seen(:t2), '0/0', 'AC 4 T-010 a trainer with no connection reads nothing');
select is((select count(*) from unnest(array[
    'update public.food_meal_plans set status = ''active''', 'delete from public.food_meal_plan_items',
    'insert into public.food_meal_plans (client_id) values (auth.uid())']) s
  where tap.as_role('authenticated', :c3, s)->>'sqlstate' = '42501'), 3::bigint, 'T-018 no direct write');
update public.identity_health_consents set withdrawn_at = now() where account_id = :c3;
select is(tap.seen(:c3), '0/0', 'ADR-044 after withdrawal the owner reads nothing');

select is((select count(*) from unnest(array['food_meal_plans', 'food_meal_plan_items']) t
  where exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
    where i.indrelid = ('public.' || t)::regclass and a.attname = 'client_id')), 2::bigint,
  'T-199 both tables have an index that leads with client_id');

select * from finish();
rollback;
