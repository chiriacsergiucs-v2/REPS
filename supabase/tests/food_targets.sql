-- Nutrient and water targets (WP-098; F-095 Nutrient and water targets; ADR-026, D-484): the server half of
-- T-280, T-281, T-282. Synthetic accounts only. Authorization first: targets are owner-only; the author trainer with a
-- nutrition grant and another account read none.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(16);

select tap.new_account('f9600000-0000-4000-8000-0000000000a1', 'target-owner@example.test');
select tap.new_account('f9600000-0000-4000-8000-0000000000a2', 'target-other@example.test');
\set g  '''f9600000-0000-4000-8000-0000000000a1'''
\set o  '''f9600000-0000-4000-8000-0000000000a2'''

create function tap.target(p_sub uuid, p_op uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_target(%L::uuid, %L::jsonb)', p_op, p_input));
$$;
create function tap.target_input(p_nutrient text, p_amount text, p_unit text, p_weekday jsonb default 'null',
  p_from text default '2026-12-01') returns jsonb language sql as $$
  select jsonb_build_object('nutrient', p_nutrient, 'amount', p_amount, 'unit', p_unit, 'weekday', p_weekday,
    'effectiveFrom', p_from);
$$;

-- T-280 (AC-F095-01, AC-F095-03): a fibre, a sodium and a water target are stored; a repeat stores one.
select is(tap.target(:g, 'f9600000-0000-4000-8000-000000000001', tap.target_input('fibre', '30', 'g'))#>> '{value,ok}',
  'true', 'T-280 the fibre target is saved');
select is(tap.target(:g, 'f9600000-0000-4000-8000-000000000002', tap.target_input('sodium', '1500', 'mg', '1'))
  #>> '{value,value,weekday}', '1', 'T-280 a Monday sodium target keeps its weekday');
select is(tap.target(:g, 'f9600000-0000-4000-8000-000000000003', tap.target_input('water', '2000', 'ml'))
  #>> '{value,value,unit}', 'ml', 'T-280 the water target is in ml');
select is(tap.as_role('authenticated', :g, 'select count(*) from public.food_nutrient_targets')->'value', '3'::jsonb,
  'T-280 the owner reads her three targets');
select tap.target(:g, 'f9600000-0000-4000-8000-000000000001', tap.target_input('fibre', '30', 'g'));
select is(tap.as_role('authenticated', :g, 'select count(*) from public.food_nutrient_targets')->'value', '3'::jsonb,
  'T-280 the same operation id stores one target');

-- T-281 (AC-F095-02): amount 0 or less, text, a unit that does not fit the nutrient and a weekday outside 1..7.
select is(tap.target(:g, 'f9600000-0000-4000-8000-000000000010', tap.target_input('fibre', '0', 'g'))#>> '{value,error,kind}',
  'invalid', 'T-281 an amount of 0 is refused');
select is(tap.target(:g, 'f9600000-0000-4000-8000-000000000011', tap.target_input('fibre', '-3', 'g'))#>> '{value,error,field}',
  'amount', 'T-281 a negative amount names its field');
select is(tap.target(:g, 'f9600000-0000-4000-8000-000000000012', tap.target_input('fibre', 'abc', 'g'))#>> '{value,error,kind}',
  'invalid', 'T-281 a non-numeric amount is refused');
select is(tap.target(:g, 'f9600000-0000-4000-8000-000000000013', tap.target_input('fibre', '30', 'mg'))#>> '{value,error,field}',
  'unit', 'T-281 mg for fibre is refused');
select is(tap.target(:g, 'f9600000-0000-4000-8000-000000000014', tap.target_input('water', '2000', 'g'))#>> '{value,error,field}',
  'unit', 'T-281 g for water is refused');
select is(tap.target(:g, 'f9600000-0000-4000-8000-000000000015', tap.target_input('fibre', '30', 'g', '8'))#>> '{value,error,field}',
  'weekday', 'T-281 weekday 8 is refused');
select is(tap.target(:g, 'f9600000-0000-4000-8000-000000000016', tap.target_input('protein', '30', 'g'))#>> '{value,error,field}',
  'nutrient', 'T-281 an unknown nutrient is refused');
select is(tap.as_role('authenticated', :g, 'select count(*) from public.food_nutrient_targets')->'value', '3'::jsonb,
  'T-281 refused saves store nothing');

-- T-282 (AC-F095-06): another account and the author trainer with a nutrition grant read no target.
select is(tap.as_role('authenticated', :o, 'select count(*) from public.food_nutrient_targets')->'value', '0'::jsonb,
  'T-282 another account reads no target');
select tap.target(:c3, 'f9600000-0000-4000-8000-000000000020', tap.target_input('fibre', '25', 'g'));
select is(tap.as_role('authenticated', :t, format($q$ select count(*) from public.food_nutrient_targets
  where client_id = %L::uuid $q$, :c3))->'value', '0'::jsonb, 'T-282 the trainer with a nutrition grant reads no target');
select is(tap.as_role('authenticated', :c3, 'select count(*) from public.food_nutrient_targets')->'value', '1'::jsonb,
  'T-282 the owner reads her target');

select * from finish();
rollback;
