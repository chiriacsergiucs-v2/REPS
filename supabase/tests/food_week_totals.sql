-- Weekly food totals (PT-417; PF-052 over F-017; ADR-025): the server half of the weekly food totals. Synthetic accounts
-- only. Authorization first: the view is owner-only, a trainer with an active nutrition grant reads no row. Weeks start
-- on Monday (D-334), follow the journal dates (BR-010) and keep kcal and kJ apart (BR-003).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(9);

select tap.new_account('f9600000-0000-4000-8000-0000000000a1', 'week-owner@example.test');
select tap.new_account('f9600000-0000-4000-8000-0000000000a2', 'week-other@example.test');
\set n  '''f9600000-0000-4000-8000-0000000000a1'''
\set o  '''f9600000-0000-4000-8000-0000000000a2'''

create function tap.save(p_sub uuid, p_op uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_entry(%L::uuid, %L::jsonb)', p_op, p_entry));
$$;
-- 100 g at the given value per 100 g: the entry's energy is the value itself.
create function tap.label(p_v text, p_date text, p_unit text default 'kcal') returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Iaurt natural', 'labelEnergyValue', p_v,
    'energyUnit', p_unit, 'basis', 'per_100_g', 'preparationState', 'not_stated', 'portionPreparationState', 'not_stated',
    'portionQuantity', '100', 'journalDate', p_date, 'entryZone', 'Europe/Bucharest');
$$;
create function tap.week(p_sub uuid, p_week date, p_unit text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format($q$ select jsonb_build_object('total', total_unrounded,
    'count', entry_count) from public.food_week_totals where week_start = %L::date and energy_unit = %L $q$,
    p_week, p_unit))->'value';
$$;

-- Sunday 6 Dec closes the week of Monday 30 Nov; Monday 7 Dec and Sunday 13 Dec are the same week.
select is(tap.save(:n, 'f9600000-0000-4000-8000-000000000001', tap.label('100', '2026-12-06'))#>> '{value,ok}', 'true',
  'the Sunday entry is saved');
select is(tap.save(:n, 'f9600000-0000-4000-8000-000000000002', tap.label('200', '2026-12-07'))#>> '{value,ok}', 'true',
  'the Monday entry is saved');
select is(tap.save(:n, 'f9600000-0000-4000-8000-000000000003', tap.label('50', '2026-12-13'))#>> '{value,ok}', 'true',
  'the next Sunday entry is saved');
select is(tap.save(:n, 'f9600000-0000-4000-8000-000000000004', tap.label('300', '2026-12-09', 'kJ'))#>> '{value,ok}',
  'true', 'the kJ entry is saved');

-- AC (2): totals follow journal dates, a Sunday belongs to the week that began the Monday before.
select is(tap.week(:n, '2026-11-30', 'kcal'), '{"total":100,"count":1}'::jsonb,
  'the week of 30 Nov holds the Sunday 6 Dec entry only');
select is(tap.week(:n, '2026-12-07', 'kcal'), '{"total":250,"count":2}'::jsonb,
  'the week of 7 Dec adds Monday and the next Sunday');
-- AC (3), BR-003: kJ is its own subtotal, never converted into kcal.
select is(tap.week(:n, '2026-12-07', 'kJ'), '{"total":300,"count":1}'::jsonb,
  'the kJ entry is a separate subtotal of the week of 7 Dec');
-- AC (1), QG-13, BR-025: another account and a trainer with a nutrition grant read no row.
select is(tap.as_role('authenticated', :o, $$ select count(*) from public.food_week_totals $$)->'value', '0'::jsonb,
  'another account reads no weekly total');
select is(tap.as_role('authenticated', :t, $$ select count(*) from public.food_week_totals $$)->'value', '0'::jsonb,
  'a trainer reads no weekly total');

select * from finish();
rollback;
