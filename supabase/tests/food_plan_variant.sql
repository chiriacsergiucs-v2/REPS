-- Plan variant and medication flag (Task 434; PF-046), migration 20261231104340. The flag is owner-only and never in the
-- result or the receipt; an absent key keeps, null clears; bad values are typed `invalid`. T-017, T-018. FX-01.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(19);

create function tap.setp(p_op uuid, p_extra jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c4', format('select public.food_set_plan_settings(%L::uuid, %L::jsonb)',
    p_op, '{"hardDaysPerWeek": 3, "targetSource": "manual"}'::jsonb || p_extra)) $$;
create function tap.row_of() returns text language sql as $$
  select plan_variant || '/' || coalesce(medication_flag::text, 'null') from public.food_plan_settings
  where client_id = '7e000000-0000-4000-8000-0000000000c4' $$;

create temp table first as select tap.setp('e4340000-0000-4000-8000-000000000001', '{}') r;
select is((select r #>> '{value,planVariant}' from first), 'default', 'the variant defaults to default');
select is(tap.row_of(), 'default/null', 'the flag is not stated');
select is(tap.setp('e4340000-0000-4000-8000-000000000002', '{"planVariant": "three_meals", "medicationFlag": true}')
  #>> '{value,planVariant}', 'three_meals', 'both are set');
select is(tap.row_of(), 'three_meals/true', 'and stored');
select ok(not (tap.setp('e4340000-0000-4000-8000-000000000003', '{}') #> '{value}' ? 'medicationFlag'),
  'the result never holds the flag');
select is(tap.row_of(), 'three_meals/true', 'absent keys keep both values');
select ok(not exists (select 1 from public.platform_operations o where o.actor_id = :c4
  and (o.result::text ilike '%medication%')), 'QG-05 no receipt holds the flag');
select is(tap.setp('e4340000-0000-4000-8000-000000000004', '{"medicationFlag": null}') #>> '{ok}', 'true', 'null is accepted');
select is(tap.row_of(), 'three_meals/null', 'and clears the flag');
select is(tap.setp('e4340000-0000-4000-8000-000000000005', '{"planVariant": "two_meals"}') #> '{error}',
  '{"kind": "invalid", "field": "planVariant", "code": "invalid"}'::jsonb, 'an unknown variant is invalid');
select is(tap.setp('e4340000-0000-4000-8000-000000000006', '{"planVariant": null}') #>> '{error,field}', 'planVariant',
  'a null variant is invalid');
select is(tap.setp('e4340000-0000-4000-8000-000000000007', '{"medicationFlag": "yes"}') #> '{error}',
  '{"kind": "invalid", "field": "medicationFlag", "code": "invalid"}'::jsonb, 'a string flag is invalid');
select is(tap.row_of(), 'three_meals/null', 'the refusals stored nothing');
select is(tap.setp('e4340000-0000-4000-8000-000000000008', '{"medicationFlag": false}') #>> '{ok}', 'true', 'false is accepted');
select is(tap.call(:c4, 'select to_jsonb(medication_flag) from public.food_plan_settings'), 'false'::jsonb, 'the owner reads the flag');
select is(tap.call(:t, 'select to_jsonb(count(medication_flag)) from public.food_plan_settings'), '0'::jsonb,
  'T-017 the trainer reads nothing');
select is(tap.call(:c3, 'select to_jsonb(count(medication_flag)) from public.food_plan_settings'), '0'::jsonb,
  'T-018 another account reads nothing');
select is(tap.setp('e4340000-0000-4000-8000-000000000001', '{}'), (select r from first), 'a replay answers the first result');

select ok(pg_get_functiondef('public.food_set_plan_settings(uuid,jsonb)'::regprocedure) !~* '\mraise\M',
  'QG-05 the command writes nothing to the database log');

select * from finish();
rollback;
