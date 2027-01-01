-- food_delete_personal_food (F-099), migration 20270102100000. The owner soft-deletes her own food; another account and a
-- trainer with the nutrition grant get `not_found` and change nothing; anon is refused; a stale base is `stale_revision`;
-- a food a recipe names is `in_use`; one operation id deletes once; a trainer no longer reads the deleted row.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(13);

create function tap.save_food(p_sub uuid, p_op uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_personal_food(%L::uuid, %L::jsonb)', p_op,
    jsonb_build_object('name', 'Iaurt', 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '97',
      'entryZone', 'Europe/Bucharest')));
$$;
create function tap.drop_food(p_sub uuid, p_op uuid, p_food uuid, p_revision integer) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_delete_personal_food(%L::uuid, %L::jsonb)', p_op,
    jsonb_build_object('foodId', p_food, 'baseRevision', p_revision)));
$$;
create function tap.live_food(p_client uuid) returns uuid language sql as $$
  select id from public.food_personal_foods where client_id = p_client and deleted_at is null $$;
create function tap.live_foods(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_personal_foods where client_id = p_client and deleted_at is null $$;

create temporary table food1 as select (tap.save_food(:c3, gen_random_uuid()) #>> '{value,id}')::uuid as id;

select is(tap.drop_food(:c4, gen_random_uuid(), (select id from food1), 1) #>> '{error,kind}', 'not_found',
  'another account cannot delete it');
select is(tap.drop_food(:t, gen_random_uuid(), (select id from food1), 1) #>> '{error,kind}', 'not_found',
  'a trainer with the grant cannot delete it');
select is(tap.as_role('anon', null, 'select public.food_delete_personal_food(gen_random_uuid(), ''{}''::jsonb)')
  ->> 'sqlstate', '42501', 'anon is refused');
select is(tap.drop_food(:c3, gen_random_uuid(), (select id from food1), 2) #>> '{error,kind}', 'stale_revision',
  'a stale base is refused');
select is(tap.live_foods(:c3), 1::bigint, 'nothing was deleted by the refusals');

select is(tap.drop_food(:c3, '7e139000-0000-4000-8000-0000000d0001', (select id from food1), 1) #>> '{value,id}',
  (select id::text from food1), 'the owner deletes it');
select is(tap.drop_food(:c3, '7e139000-0000-4000-8000-0000000d0001', (select id from food1), 1) #>> '{value,id}',
  (select id::text from food1), 'a retry answers the first result');
select is(tap.live_foods(:c3), 0::bigint, 'the food is deleted once');
select is(tap.call(:t, format('select count(*) from public.food_personal_foods where client_id = %L::uuid', :c3)),
  '0', 'a trainer reads no deleted food');

select tap.save_food(:c3, gen_random_uuid());
select tap.call(:c3, format('select public.food_save_recipe(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('name', 'Reteta', 'batchWeightGrams', '100', 'entryZone', 'Europe/Bucharest',
    'ingredients', jsonb_build_array(jsonb_build_object('foodId', tap.live_food(:c3), 'grams', '100')))));
select is(tap.drop_food(:c3, gen_random_uuid(), tap.live_food(:c3), 1) #>> '{error,code}', 'in_use',
  'a food a recipe names is kept');

select tap.save_food(:c4, gen_random_uuid());
select tap.call(:c4, 'select public.identity_withdraw_health_consent(gen_random_uuid())');
create temporary table food4 as select id from public.food_personal_foods where client_id = :c4 and deleted_at is null;
select is(tap.drop_food(:c4, gen_random_uuid(), (select id from food4), 2) #>> '{error,current}', null,
  'a stale answer without a consent carries no food');
create temporary table gone as select tap.drop_food(:c4, gen_random_uuid(), (select id from food4), 1) as r;
select is((select r #>> '{value,id}' from gone), (select id::text from food4),
  'the owner deletes after withdrawing the health consent');
select is((select r -> 'value' ?| array['name', 'energyValue', 'basis'] from gone), false,
  'the answer carries no health data');

select * from finish();
rollback;
