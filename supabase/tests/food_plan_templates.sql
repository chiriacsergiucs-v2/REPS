-- food_plan_templates and food_apply_plan_template (Task 451 acceptance 1-3; migration 20261231400000). Synthetic
-- accounts and template only (FX-01): the food values are placeholders, not diet content.
begin;
\ir _helpers.psql
select plan(20);

select tap.new_account('45100000-0000-4000-8000-0000000000a1', 'tpl-a@example.test');
select tap.new_account('45100000-0000-4000-8000-0000000000a2', 'tpl-noslot@example.test');
\set a '''45100000-0000-4000-8000-0000000000a1'''
\set b '''45100000-0000-4000-8000-0000000000a2'''

insert into public.food_meal_slots (client_id, position, label, revision, last_operation_id)
values (:a::uuid, 1, 'Masa sintetica', 1, gen_random_uuid());
insert into public.food_plan_templates (id, name, goal, body) values ('45100000-0000-4000-8000-000000000001',
  'Sablon sintetic', 'test', '{"items":[{"weekday":1,"meal":1,"portion":"150","food":{"name":"Aliment sintetic",
  "basis":"per_100_g","energyUnit":"kcal","energyValue":"100"}}]}');

create function tap.apply(p_sub uuid, p_op uuid, p_week text, p_id text default '45100000-0000-4000-8000-000000000001')
returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_apply_plan_template(%L, %L)', p_op,
    jsonb_build_object('templateId', p_id, 'weekStart', p_week, 'entryZone', 'Europe/Bucharest'))) -> 'value';
$$;

select is(tap.as_role('authenticated', :a::uuid, 'delete from public.food_plan_templates')->>'sqlstate', '42501',
  'a client cannot write a template');
select is(tap.as_role('anon', null, 'select public.food_apply_plan_template(gen_random_uuid(), ''{}'')')->>'sqlstate',
  '42501', 'anon cannot apply');
select is(tap.apply(:a, gen_random_uuid(), '2026-12-08') #>> '{error,code}', 'not_monday', 'the week starts on Monday');
select is(tap.apply(:a, gen_random_uuid(), '2026-12-07', '45100000-0000-4000-8000-0000000000ff') #>> '{error,kind}',
  'not_found', 'an unknown template is not found');
select is(tap.apply(:b, gen_random_uuid(), '2026-12-07') #>> '{error,field}', 'mealSlots',
  'a missing meal slot is refused');
select is((select count(*) from public.food_personal_foods where client_id = :b::uuid), 0::bigint,
  'and nothing is stored');

select is(tap.apply(:a, '45100000-0000-4000-8000-00000000000a', '2026-12-07') ->> 'ok', 'true', 'the draft is made');
select is(tap.apply(:a, '45100000-0000-4000-8000-00000000000a', '2026-12-07') ->> 'ok', 'true',
  'the same operation id answers again');
select is((select count(*) from public.food_meal_plan_items where client_id = :a::uuid), 1::bigint,
  'and there is one item');
select is((select status from public.food_meal_plans where client_id = :a::uuid), 'draft',
  'the plan is a draft');
select is(tap.apply(:a, gen_random_uuid(), '2026-12-07') #>> '{error,kind}', 'stale_revision',
  'an existing plan of the week is never replaced');

update public.food_meal_plans set status = 'active' where client_id = :a::uuid;
select is(tap.apply(:a, gen_random_uuid(), '2026-12-07') #>> '{error,kind}', 'stale_revision',
  'an accepted plan is not replaced either');
select is((select status from public.food_meal_plans where client_id = :a::uuid), 'active', 'and stays accepted');

create function tap.replace_plan(p_sub uuid, p_revision integer) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_apply_plan_template(%L, %L)', gen_random_uuid(),
    jsonb_build_object('templateId', '45100000-0000-4000-8000-000000000001', 'weekStart', '2026-12-07',
      'entryZone', 'Europe/Bucharest', 'replaceRevision', p_revision))) -> 'value';
$$;
select is(tap.replace_plan(:a, 7) #>> '{error,kind}', 'stale_revision', 'another revision replaces nothing');
update public.food_meal_plans set source = 'trainer' where client_id = :a::uuid;
select is(tap.replace_plan(:a, 1) #>> '{error,kind}', 'stale_revision', 'a trainer plan is never replaced');
update public.food_meal_plans set source = 'self' where client_id = :a::uuid;
select is(tap.replace_plan(:a, 1) ->> 'ok', 'true', 'the plan seen is replaced');
select is((select status || ':' || revision from public.food_meal_plans where client_id = :a::uuid), 'draft:2',
  'it is a draft again at the next revision');
select is((select count(*) from public.food_meal_plan_items where client_id = :a::uuid), 1::bigint,
  'with the template items only');
select is((select count(*) from public.food_meal_slots where client_id = :a::uuid and label = 'Masa sintetica'),
  1::bigint, 'and the meal slot is untouched');

select tap.new_account_without_consent('45100000-0000-4000-8000-0000000000a3', 'tpl-noconsent@example.test');
select is(tap.apply('45100000-0000-4000-8000-0000000000a3', gen_random_uuid(), '2026-12-07') #>> '{error,kind}',
  'consent_required', 'the health consent gate refuses');

select * from finish();
rollback;
