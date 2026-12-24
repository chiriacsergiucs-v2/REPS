-- A re-save keeps locked plan items, and food_unlock_plan_item (F-113 Plan review and meal swapping; Question 859, owner
-- decision 2026-12-24), migration 20261231097900. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(30);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000e1', 'keep-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000e1'''

create function tap.food_of(p_sub uuid, p_name text) returns uuid language sql as $$
  select (tap.call(p_sub, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('name', p_name, 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '100',
      'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid;
$$;
create temp table x as select tap.food_of(:c3, 'Orez') as a, tap.food_of(:c3, 'Paine') as b,
  (tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)') #>> '{value,slots,0,id}')::uuid
    as slot;

create function tap.it(p_day int, p_food uuid, p_portion text) returns jsonb language sql as $$
  select jsonb_build_object('weekday', p_day, 'mealSlotId', (select slot from x), 'foodId', p_food, 'portion', p_portion);
$$;
create function tap.save(p_sub uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_plan(gen_random_uuid(), %L::jsonb)', p_in));
$$;
create temp table p as select tap.save(:c3, jsonb_build_object('weekStart', '2026-12-28', 'items', jsonb_build_array(
  tap.it(1, x.a, '100'), tap.it(2, x.a, '80'), tap.it(3, x.b, '50')))) as r from x;
create function tap.pid() returns uuid language sql as $$ select (r #>> '{value,id}')::uuid from p $$;
create function tap.item(p_n int) returns uuid language sql as $$
  select (r #>> array['value', 'items', p_n::text, 'id'])::uuid from p
$$;
create function tap.rev() returns int language sql as $$ select revision from public.food_meal_plans $$;
create function tap.ref(p_item uuid) returns jsonb language sql as $$
  select jsonb_build_object('planId', tap.pid(), 'itemId', p_item, 'baseRevision', tap.rev());
$$;
create function tap.cmd(p_fn text, p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.%I(%L::uuid, %L::jsonb)', p_fn, p_op, p_in));
$$;
create function tap.replace(p_items jsonb, p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('planId', tap.pid(), 'baseRevision', tap.rev(), 'weekStart', '2026-12-28',
    'items', p_items) || p_extra;
$$;
-- The stored item apart from its position, which follows the order of a save.
create function tap.stored(p_item uuid) returns jsonb language sql as $$
  select to_jsonb(i) - 'position' from public.food_meal_plan_items i where id = p_item
$$;
create function tap.shape(p_r jsonb) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_array(v->'weekday', v->'portion', v->'locked') order by n)
    from jsonb_array_elements(p_r #> '{value,items}') with ordinality as t(v, n);
$$;

select tap.cmd('food_lock_plan_item', :c3, gen_random_uuid(), tap.ref(tap.item(1)));
create temp table before as select tap.stored(tap.item(1)) j;

-- A sent line equal to the locked item is a further serving.
create temp table s1 as select tap.save(:c3, tap.replace(jsonb_build_array(
  tap.it(1, x.a, '120'), tap.it(2, x.a, '80.0'), tap.it(3, x.b, '50')))) as r from x;
select is((select tap.shape(r) from s1), '[[1, "120", false], [2, "80", true], [2, "80", false], [3, "50", false]]'::jsonb,
  'a line equal to a locked item is added, not merged into it');
select is((select r #>> '{value,items,1,id}' from s1), tap.item(1)::text, 'the locked item keeps its id');
select is(tap.stored(tap.item(1)), (select j from before), 'and everything else of it');

select is(tap.cmd('food_swap_plan_item', :c3, gen_random_uuid(),
  tap.ref(tap.item(1)) || jsonb_build_object('recipeId', gen_random_uuid())) #> '{error}', '{"kind": "locked"}'::jsonb,
  'the kept item still refuses a swap');
select is(jsonb_array_length(tap.cmd('food_add_plan_day_to_diary', :c3, gen_random_uuid(), jsonb_build_object(
  'planId', tap.pid(), 'weekday', 2, 'entryZone', 'Europe/Bucharest')) #> '{value,entries}'), 2,
  'its day adds both servings to the diary');

-- An input that omits it keeps it, in its place.
create temp table s2 as select tap.save(:c3, tap.replace(jsonb_build_array(
  tap.it(1, x.a, '130'), tap.it(4, x.b, '60')))) as r from x;
select is((select tap.shape(r) from s2), '[[1, "130", false], [2, "80", true], [4, "60", false]]'::jsonb,
  'an omitted locked item is kept');
select is(tap.stored(tap.item(1)), (select j from before), 'unchanged');

-- The same meal added again keeps both; the locked one keeps its place.
create temp table s3 as select tap.save(:c3, tap.replace(jsonb_build_array(tap.it(2, x.a, '80')))) as r from x;
select is((select tap.shape(r) from s3), '[[2, "80", false], [2, "80", true]]'::jsonb,
  'the same meal added again is a new item');
select is((select r #>> '{value,items,1,id}' from s3), tap.item(1)::text, 'and the locked one is still there');

-- A locked item whose food was deleted or whose meal is gone stays when it is not sent.
update public.food_personal_foods set deleted_at = now() where id = (select a from x);
create temp table s4 as select tap.save(:c3, tap.replace(jsonb_build_array(tap.it(5, x.b, '10')))) as r from x;
select is((select tap.shape(r) from s4), '[[5, "10", false], [2, "80", true]]'::jsonb,
  'a locked item of a deleted food stays');
select is(tap.save(:c3, tap.replace((select jsonb_build_array(tap.it(2, x.a, '80')) from x))) #>> '{error,kind}',
  'not_found', 'a sent copy is checked like any line');
update public.food_personal_foods set deleted_at = null where id = (select a from x);

-- The selection cannot leave a locked item outside the plan.
select is(tap.save(:c3, tap.replace((select jsonb_build_array(tap.it(5, x.b, '10')) from x),
    (select jsonb_build_object('plannedSlots', jsonb_build_array(jsonb_build_object('weekday', 5, 'mealSlotId', slot)))
       from x))) #> '{error}',
  '{"kind": "invalid", "field": "mealSlotId", "code": "not_planned"}'::jsonb,
  'a selection without the locked item''s slot is refused');
select is((select count(*) from public.food_meal_plan_items where plan_id = tap.pid()), 2::bigint,
  'and stores nothing');

update public.food_meal_plan_items set meal_slot_id = null where id = tap.item(1);
create temp table s5 as select tap.save(:c3, tap.replace(jsonb_build_array(tap.it(5, x.b, '11')))) as r from x;
select is((select tap.shape(r) from s5), '[[5, "11", false], [2, "80", true]]'::jsonb,
  'a locked item without a meal stays');

-- Replay.
create temp table in6 as select tap.replace(jsonb_build_array(tap.it(6, x.b, '12'))) as j from x;
create temp table s6 as select tap.cmd('food_save_plan', :c3, '7e859000-0000-4000-8000-000000000001', j) r from in6;
select is(tap.cmd('food_save_plan', :c3, '7e859000-0000-4000-8000-000000000001', (select j from in6)),
  (select r from s6), 'a replayed save answers the first result');

-- unlockPlanItem.
select is(tap.as_role('anon', null, 'select public.food_unlock_plan_item(gen_random_uuid(), ''{}''::jsonb)')
  ->>'sqlstate', '42501', 'anon cannot unlock');
select is(tap.cmd('food_unlock_plan_item', null, gen_random_uuid(), '{}') #>> '{error,kind}', 'unauthenticated',
  'an unlock needs an actor');
select is(tap.cmd('food_unlock_plan_item', :nc, gen_random_uuid(), '{}') #>> '{error,kind}', 'consent_required',
  'the consent gate');
select is(tap.cmd('food_unlock_plan_item', :c4, gen_random_uuid(), tap.ref(tap.item(1))) #>> '{error,kind}',
  'not_found', 'another account cannot unlock');
select is(tap.cmd('food_unlock_plan_item', :t, gen_random_uuid(), tap.ref(tap.item(1))) #>> '{error,kind}',
  'not_found', 'nor a trainer with the grant');
create temp table u as select tap.ref(tap.item(1)) as j, tap.rev() as rev;
create temp table u1 as select tap.cmd('food_unlock_plan_item', :c3, '7e859000-0000-4000-8000-000000000002', j) r from u;
select is((select (r #>> '{value,revision}')::int from u1), (select rev + 1 from u), 'an unlock raises the revision');
select is((select locked from public.food_meal_plan_items where id = tap.item(1)), false, 'the item is unlocked');
select is(tap.cmd('food_unlock_plan_item', :c3, '7e859000-0000-4000-8000-000000000002', (select j from u)),
  (select r from u1), 'an unlock replay answers the first result');
select is(tap.cmd('food_unlock_plan_item', :c3, '7e859000-0000-4000-8000-000000000002', tap.ref(tap.item(1)))
  #>> '{error,kind}', 'operation_conflict', 'the same id with another input conflicts');
select is(tap.cmd('food_unlock_plan_item', :c3, gen_random_uuid(), (select j from u)) #>> '{error,kind}',
  'stale_revision', 'a stale unlock');
select is(tap.cmd('food_unlock_plan_item', :c3, gen_random_uuid(), tap.ref(tap.item(1))) #> '{error}',
  '{"kind": "invalid", "field": "itemId", "code": "not_locked"}'::jsonb, 'an unlocked item is refused');
select is(tap.cmd('food_unlock_plan_item', :c3, gen_random_uuid(), tap.ref(gen_random_uuid())) #>> '{error,kind}',
  'not_found', 'an unknown item');

-- Once unlocked, a save replaces it like any other.
create temp table s7 as select tap.save(:c3, tap.replace(jsonb_build_array(tap.it(7, x.b, '13')))) as r from x;
select is((select tap.shape(r) from s7), '[[7, "13", false]]'::jsonb, 'an unlocked item is replaced');

-- Two locked items ahead of an unlocked one stay ahead of it.
create temp table o as select tap.save(:c3, tap.replace(jsonb_build_array(
  tap.it(1, x.b, '1'), tap.it(2, x.b, '2'), tap.it(3, x.b, '3')))) as r from x;
select tap.cmd('food_lock_plan_item', :c3, gen_random_uuid(),
  tap.ref((select (r #>> '{value,items,0,id}')::uuid from o)));
select tap.cmd('food_lock_plan_item', :c3, gen_random_uuid(),
  tap.ref((select (r #>> '{value,items,1,id}')::uuid from o)));
create temp table o2 as select tap.save(:c3, tap.replace(jsonb_build_array(tap.it(3, x.b, '3')))) as r from x;
select is((select tap.shape(r) from o2), '[[1, "1", true], [2, "2", true], [3, "3", false]]'::jsonb,
  'locked items keep their places');

update public.identity_health_consents set withdrawn_at = now() where account_id = :c3;
select is(tap.cmd('food_unlock_plan_item', :c3, gen_random_uuid(), tap.ref(tap.item(1))) #>> '{error,kind}',
  'consent_required', 'ADR-044 after withdrawal nothing is unlocked');

select * from finish();
rollback;
