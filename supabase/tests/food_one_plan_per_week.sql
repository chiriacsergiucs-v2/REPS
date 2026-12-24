-- One meal plan per client and week (ADR-048; food_save_plan). Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(10);

create temp table x as select
  (tap.call(:c3, 'select public.food_save_personal_food(gen_random_uuid(), ''{"name": "Orez", "basis": "per_100_g",'
    ' "energyUnit": "kcal", "energyValue": "100", "entryZone": "Europe/Bucharest"}''::jsonb)') #>> '{value,id}')::uuid
    as food,
  (tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)') #>> '{value,slots,0,id}')::uuid
    as slot;
create function tap.pl(p_week text, p_more jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('weekStart', p_week, 'items', jsonb_build_array(jsonb_build_object('weekday', 1,
    'mealSlotId', (select slot from x), 'foodId', (select food from x), 'portion', '80'))) || p_more;
$$;
create function tap.save(p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3',
    format('select public.food_save_plan(%L::uuid, %L::jsonb)', p_op, p_in));
$$;

\set op1 '''7e480000-0000-4000-8000-000000000001'''
create temp table p1 as select tap.save(:op1, tap.pl('2026-12-28')) r;
create temp table p2 as select tap.save(gen_random_uuid(), tap.pl('2027-01-04')) r;
select is(tap.save(gen_random_uuid(), tap.pl('2026-12-28')) #>> '{error,kind}', 'stale_revision',
  'a second create of a week is refused');
select is(tap.save(gen_random_uuid(), tap.pl('2026-12-28')) #>> '{error,current,id}', (select r #>> '{value,id}' from p1),
  'with the plan of the week');
select is(tap.save(:op1, tap.pl('2026-12-28')), (select r from p1), 'a replay of the first create answers as before');
create temp table moved as select tap.save(gen_random_uuid(), tap.pl('2026-12-28',
  jsonb_build_object('planId', (select r #>> '{value,id}' from p2), 'baseRevision', 1))) r;
select is((select r #>> '{error,kind}' from moved), 'stale_revision', 'a replace onto a taken week is refused');
select is((select r #>> '{error,current,id}' from moved), (select r #>> '{value,id}' from p1), 'with that week''s plan');
select is((select count(*) from public.food_meal_plan_items where plan_id = (select (r #>> '{value,id}')::uuid from p2)),
  1::bigint, 'and keeps its items');
select is((select week_start::text || ' ' || revision from public.food_meal_plans
  where id = (select (r #>> '{value,id}')::uuid from p2)), '2027-01-04 1', 'and its week and revision');
select is((select count(*) from public.food_meal_plans where client_id = :c3), 2::bigint, 'two weeks, two plans');
select is(tap.save(gen_random_uuid(), tap.pl('2027-01-11',
  jsonb_build_object('planId', (select r #>> '{value,id}' from p2), 'baseRevision', 1))) #>> '{ok}', 'true',
  'a replace onto a free week moves it');
select throws_ok(format('insert into public.food_meal_plans (client_id, week_start, created_operation_id) values (%L, '
  '''2026-12-28'', gen_random_uuid())', :c3::uuid), '23505', null, 'the database refuses a second plan of a week');

select * from finish();
rollback;
