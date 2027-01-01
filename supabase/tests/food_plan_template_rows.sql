-- Starter meal plan rows (goal setup-wizard-2027-01-01, task W3; migration 20270101120000): every goal and meal count
-- is there with its values, and a template applies. Synthetic account only (FX-01).
begin;
\ir _helpers.psql
select plan(9);

select tap.new_account('20270101-0000-4000-8000-0000000000a1', 'tpl-rows@example.test');
\set a '''20270101-0000-4000-8000-0000000000a1'''

insert into public.food_meal_slots (client_id, position, label, revision, last_operation_id)
select :a::uuid, n, 'Masa ' || n, 1, gen_random_uuid() from generate_series(1, 5) n;

select results_eq(
  $q$ select t.goal, max((i->>'meal')::integer) from public.food_plan_templates t,
        jsonb_array_elements(t.body->'items') i where t.goal in ('lose', 'maintain', 'gain')
        group by t.id, t.goal order by 1, 2 $q$,
  $q$ values ('gain', 3), ('gain', 4), ('gain', 5), ('lose', 3), ('lose', 4), ('lose', 5),
             ('maintain', 3), ('maintain', 4), ('maintain', 5) $q$,
  'one template per goal and meal count');
select is((select count(*) from public.food_plan_templates t, jsonb_array_elements(t.body->'items') i
    where not (i->'food' ?& array['name', 'energyValue', 'proteinPerBasis', 'fatPerBasis', 'carbohydratePerBasis'])
      or coalesce((i->'food'->>'energyValue')::numeric, 0) <= 0), 0::bigint, 'every line carries its values');
select is((select count(*) from public.food_plan_templates t
    where (select count(distinct i->>'weekday') from jsonb_array_elements(t.body->'items') i) <> 7),
  0::bigint, 'every template covers the week');

create temp table applied as select tap.as_role('authenticated', :a::uuid,
  format('select public.food_apply_plan_template(gen_random_uuid(), %L)', jsonb_build_object('templateId',
    (select id from public.food_plan_templates where goal = 'lose'
       and name like '%, 5 mese pe zi'), 'weekStart', '2027-01-04', 'entryZone', 'Europe/Bucharest'))) -> 'value' r;

select is((select r ->> 'ok' from applied), 'true', 'a template applies');
select is((select count(*) from public.food_meal_plan_items where client_id = :a::uuid), 98::bigint,
  'with every line of the week');
select is((select count(*) from public.food_personal_foods where client_id = :a::uuid), 14::bigint,
  'and each food is created once');
select is((select energy_value from public.food_personal_foods where client_id = :a::uuid
    and name = 'Fulgi de ovăz, uscați'), 379::numeric, 'with the USDA energy value');

select is(tap.as_role('authenticated', :a::uuid, format('select public.food_apply_plan_template(gen_random_uuid(), %L)',
    jsonb_build_object('templateId', (select id from public.food_plan_templates where goal = 'lose'
      and name like '%, 3 mese pe zi'), 'weekStart', '2027-01-11', 'entryZone', 'Europe/Bucharest',
      'targetKcal', '2350'))) #>> '{value,ok}', 'true', 'a template applies to a calorie target');
select ok((select min(day) >= 2350 and max(day) < 2353 from (
    select i.weekday, sum(i.portion * f.energy_value / 100) as day from public.food_meal_plan_items i
      join public.food_meal_plans p on p.id = i.plan_id join public.food_personal_foods f on f.id = i.food_id
     where p.client_id = :a::uuid and p.week_start = '2027-01-11' group by i.weekday) d),
  'every day meets the target and is not below it');

select * from finish();
rollback;
