-- food_delete_meal_plans and food_delete_grocery_list (ADR-049), also after a consent withdrawal (ADR-028).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(14);

create function tap.plan_of(p_sub uuid) returns jsonb language plpgsql as $$
declare v_food uuid; v_slot text;
begin
  v_food := (tap.call(p_sub, 'select public.food_save_personal_food(gen_random_uuid(), ''{"name": "Orez",'
    ' "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "100", "entryZone": "Europe/Bucharest"}''::jsonb)')
    #>> '{value,id}')::uuid;
  v_slot := tap.call(p_sub, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')
    #>> '{value,slots,0,id}';
  perform tap.call(p_sub, format('select public.food_save_plan(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('weekStart', '2026-12-28', 'items', jsonb_build_array(jsonb_build_object('weekday', 1,
    'mealSlotId', v_slot, 'foodId', v_food, 'portion', '80')))));
  return tap.call(p_sub, 'select public.food_save_grocery_list(gen_random_uuid(), ''{"add": [{"label": "Orez",'
    ' "quantity": "1", "unit": "kg"}]}''::jsonb)');
end $$;
create temp table made as select tap.plan_of(:c3) as a, tap.plan_of(:c4) as b;
create function tap.del(p_sub uuid, p_cmd text, p_op uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.%I(%L::uuid)', p_cmd, p_op));
$$;

select is((select count(*) from unnest(array['food_delete_meal_plans', 'food_delete_grocery_list']) c
  where tap.as_role('anon', null, format('select public.%I(gen_random_uuid())', c))->>'sqlstate' = '42501'), 2::bigint,
  'T-020 anon calls neither');
select is(tap.del(null, 'food_delete_meal_plans', gen_random_uuid()) #>> '{error,kind}', 'unauthenticated',
  'a delete needs an actor');
update public.identity_health_consents set withdrawn_at = now() where account_id = :c3::uuid;
select is(tap.call(:c3, 'select public.food_save_grocery_list(gen_random_uuid(), ''{"add": []}''::jsonb)')
  #>> '{error,kind}', 'consent_required', 'the consent is withdrawn');

\set op1 '''7e490000-0000-4000-8000-000000000001'''
\set op2 '''7e490000-0000-4000-8000-000000000002'''
create temp table d1 as select tap.del(:c3, 'food_delete_meal_plans', :op1) r;
select is((select r from d1), '{"ok": true, "value": {"removed": 1}}'::jsonb, 'the plans are removed after withdrawal');
create temp table d2 as select tap.del(:c3, 'food_delete_grocery_list', :op2) r;
select is((select r from d2), '{"ok": true, "value": {"removed": 1}}'::jsonb, 'the grocery list too');
select is((select count(*) from public.food_meal_plans where client_id = :c3), 0::bigint, 'no plan is left');
select is((select count(*) from public.food_meal_plan_items where client_id = :c3), 0::bigint, 'nor an item');
select is((select count(*) from public.food_grocery_lists where client_id = :c3), 0::bigint, 'no list is left');
select is((select count(*) from public.food_grocery_items where client_id = :c3), 0::bigint, 'nor a line');
select is((select count(*) from public.food_meal_plans where client_id = :c4)
  + (select count(*) from public.food_grocery_lists where client_id = :c4), 2::bigint,
  'another account''s rows stay');
select is(tap.del(:c3, 'food_delete_meal_plans', :op1), (select r from d1), 'a replay answers the first result');
select is(tap.del(:c3, 'food_delete_grocery_list', :op2), (select r from d2), 'for the list too');
select is(tap.del(:c3, 'food_delete_meal_plans', gen_random_uuid()) #>> '{value,removed}', '0',
  'a second delete removes nothing');
select is(tap.del(:t, 'food_delete_grocery_list', gen_random_uuid()) #>> '{value,removed}', '0',
  'a trainer deletes only their own');

select * from finish();
rollback;
