-- Weekly calorie budget (Task 211, PT-409; PF-107; C-FO-53 food_set_weekly_budget, C-FO-54 food_week_progress),
-- migration 20261225010100. Owner-only: reads by the owner, anon refused, a trainer with a nutrition grant reads nothing
-- (BR-025). One operation id stores one row; a new id for the same week replaces it and adds one revision (BR-019,
-- ADR-010). A non-Monday, a negative amount and an effective date outside the week are typed `invalid` and store
-- nothing (QG-15). The read sums the seven journal dates Monday to Sunday (BR-010) per energy unit and never converts
-- kJ (BR-003, BR-012). Synthetic accounts only (FX-01, FX-02): c3 shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(39);

create function tap.set_budget(p_sub uuid, p_op uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_set_weekly_budget(%L::uuid, %L::jsonb)', p_op, p_input));
$$;
create function tap.progress(p_sub uuid, p_week text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_week_progress(%L::date)', p_week));
$$;
create function tap.save(p_sub uuid, p_op uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_entry(%L::uuid, %L::jsonb)', p_op, p_entry));
$$;
create function tap.serving(p_kcal text, p_date text, p_unit text default 'kcal') returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Porție', 'labelEnergyValue', p_kcal, 'energyUnit', p_unit,
    'basis', 'per_serving', 'preparationState', 'not_stated', 'portionQuantity', '1', 'journalDate', p_date,
    'entryZone', 'Europe/Bucharest');
$$;
-- The subtotal of one unit in a progress answer.
create function tap.unit_of(p_progress jsonb, p_unit text) returns jsonb language sql as $$
  select e from jsonb_array_elements(p_progress #> '{value,subtotals}') e where e ->> 'energyUnit' = p_unit $$;
create function tap.rows_of(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_weekly_budgets where client_id = p_client $$;

-- The fixture holds 90 kcal and 375 kJ of c3 on Tue 8 Dec. More: 100 kcal on Sun 13 Dec (in the week), 300 kcal on
-- Sun 6 Dec and 200 kcal on Mon 14 Dec (outside it), and 50 kcal on Wed 9 Dec that is deleted.
select tap.save(:c3, '7e211000-0000-4000-8000-000000000001', tap.serving('100', '2026-12-13'));
select tap.save(:c3, '7e211000-0000-4000-8000-000000000002', tap.serving('300', '2026-12-06'));
select tap.save(:c3, '7e211000-0000-4000-8000-000000000003', tap.serving('200', '2026-12-14'));
create temp table gone as select (tap.save(:c3, '7e211000-0000-4000-8000-000000000004',
  tap.serving('50', '2026-12-09')) #>> '{value,id}')::uuid as id;
select tap.call(:c3, format('select public.food_set_entry_deleted(%L::uuid, %L::uuid, 1, true)',
  '7e211000-0000-4000-8000-000000000005', (select id from gone)));
select is(tap.call(:c3, $$ select count(*) from public.food_entries where deleted_at is null $$), '5',
  'precondition: five live entries of the owner (two fixture entries and three saved)');

-- Authorization first.
select is(tap.as_role('anon', null, $$ select public.food_set_weekly_budget(gen_random_uuid(),
  '{"weekStart":"2026-12-07","energyKcal":2000}'::jsonb) $$)->>'sqlstate', '42501', 'T-020 an anonymous set is refused');
select is(tap.as_role('anon', null, $$ select public.food_week_progress('2026-12-07') $$)->>'sqlstate', '42501',
  'T-020 an anonymous read of the progress is refused');
select is(tap.as_role('anon', null, 'select count(*) from public.food_weekly_budgets')->>'sqlstate', '42501',
  'T-020 anon reads no budget');
select is(tap.set_budget(null, '7e211000-0000-4000-8000-000000000010', '{"weekStart":"2026-12-07","energyKcal":2000}')
  #>> '{error,kind}', 'unauthenticated', 'C-FO-53 a set without a signed-in actor is refused');
select is(tap.progress(null, '2026-12-07') #>> '{error,kind}', 'unauthenticated', 'C-FO-54 a read without a signed-in actor is refused');

-- Set: the budget of a week, effective from the Monday by default.
create temp table b1 as select tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000011',
  '{"weekStart":"2026-12-07","energyKcal":2000}') as r;
select is((select r #> '{value}' from b1), '{"revision": 1, "weekStart": "2026-12-07", "energyKcal": "2000", "effectiveFrom": "2026-12-07"}'::jsonb,
  'C-FO-53 a first set stores revision 1, effective from the Monday');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-FO-53 one row is stored');
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000011', '{"weekStart":"2026-12-07","energyKcal":2000}'),
  (select r from b1), 'BR-019 a retry with the same operation id answers the first result');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'BR-019 the retry stored one row');
select is((select revision from public.food_weekly_budgets where client_id = '7e000000-0000-4000-8000-0000000000c3'), 1,
  'BR-019 the retry added no revision');
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000011', '{"weekStart":"2026-12-07","energyKcal":2500}')
  #>> '{error,kind}', 'operation_conflict', 'T-026 the same id with another amount is operation_conflict');

-- A new operation id for the same week replaces the row; an effective date inside the week; a zero budget.
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000012',
  '{"weekStart":"2026-12-07","energyKcal":2100.5,"effectiveFrom":"2026-12-09"}') #> '{value}',
  '{"revision": 2, "weekStart": "2026-12-07", "energyKcal": "2100.5", "effectiveFrom": "2026-12-09"}'::jsonb,
  'C-FO-53 a new id replaces the week''s row and adds one revision');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-FO-53 still one row for the week');
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000013',
  '{"weekStart":"2026-12-21","energyKcal":0,"effectiveFrom":null}') #>> '{value,effectiveFrom}', '2026-12-21',
  'C-FO-53 a zero budget is stored and a null effectiveFrom means the Monday');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000c3'), 2::bigint, 'C-FO-53 the second week is a second row');

-- Typed refusals store nothing and clamp nothing.
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000020', '{"weekStart":"2026-12-08","energyKcal":2000}') #> '{error}',
  '{"kind": "invalid", "field": "weekStart", "code": "not_monday"}'::jsonb, 'C-FO-53 a Tuesday is not_monday');
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000021', '{"energyKcal":2000}') #>> '{error,code}', 'required',
  'C-FO-53 a missing weekStart is invalid');
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000022', '{"weekStart":"2026-13-01","energyKcal":2000}')
  #> '{error}', '{"kind": "invalid", "field": "weekStart", "code": "invalid"}'::jsonb, 'C-FO-53 a date that does not exist is invalid');
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000023', '{"weekStart":"2026-12-28","energyKcal":-1}') #> '{error}',
  '{"kind": "invalid", "field": "energyKcal", "code": "negative"}'::jsonb, 'C-FO-53 a negative amount is invalid');
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000024', '{"weekStart":"2026-12-28","energyKcal":"2000"}')
  #>> '{error,code}', 'required', 'C-FO-53 an amount that is not a number is invalid');
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000025',
  '{"weekStart":"2026-12-28","energyKcal":2000,"effectiveFrom":"2027-01-04"}') #> '{error}',
  '{"kind": "invalid", "field": "effectiveFrom", "code": "out_of_week"}'::jsonb, 'C-FO-53 a date after the week is out_of_week');
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000026',
  '{"weekStart":"2026-12-28","energyKcal":2000,"effectiveFrom":"2026-12-27"}') #>> '{error,code}', 'out_of_week',
  'C-FO-53 a date before the week is out_of_week');
select is(tap.set_budget(:c3, '7e211000-0000-4000-8000-000000000027',
  '{"weekStart":"2026-12-28","energyKcal":2000,"effectiveFrom":"soon"}') #>> '{error,code}', 'invalid',
  'C-FO-53 an effectiveFrom that is not a date is invalid');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000c3'), 2::bigint, 'C-FO-53 the refusals stored nothing');
select is((select energy_kcal from public.food_weekly_budgets where client_id = '7e000000-0000-4000-8000-0000000000c3'
           and week_start = '2026-12-07'), 2100.5, 'C-FO-53 the refusals changed no stored amount');

-- C-FO-54: the budget and the seven-date sums per unit, kJ never converted.
select is(tap.progress(:c3, '2026-12-07') #> '{value,budget}', '{"revision": 2, "energyKcal": "2100.5", "effectiveFrom": "2026-12-09"}'::jsonb,
  'C-FO-54 the read returns the week''s budget');
select is(tap.unit_of(tap.progress(:c3, '2026-12-07'), 'kcal'), '{"total": "190", "energyUnit": "kcal", "entryCount": 2}'::jsonb,
  'C-FO-54 BR-010 kcal sums 8 and 13 Dec: 90 + 100; 6 and 14 Dec and the deleted entry are outside');
select is(tap.unit_of(tap.progress(:c3, '2026-12-07'), 'kJ'), '{"total": "375", "energyUnit": "kJ", "entryCount": 1}'::jsonb,
  'C-FO-54 BR-003 the kJ entry is a subtotal of its own, never converted');
select is(tap.progress(:c3, '2026-12-14') #> '{value,budget}', 'null'::jsonb, 'C-FO-54 a week with no budget reads budget null');
select is(tap.unit_of(tap.progress(:c3, '2026-12-14'), 'kcal'), '{"total": "200", "energyUnit": "kcal", "entryCount": 1}'::jsonb,
  'C-FO-54 the next Monday starts a new week of its own: 200 kcal, nothing carried over');
select is(tap.progress(:c3, '2026-12-21') #> '{value,subtotals}', '[]'::jsonb, 'C-FO-54 a week without entries has no subtotal');
select is(tap.progress(:c3, '2026-12-08') #> '{error}', '{"kind": "invalid", "field": "weekStart", "code": "not_monday"}'::jsonb,
  'C-FO-54 a start that is not a Monday is invalid');
select is(tap.progress(:c3, null) #>> '{error,code}', 'required', 'C-FO-54 a missing start is invalid');

-- Owner-only (BR-025): the trainer with a grant and another account read nothing of the owner's.
select is(tap.call(:c3, 'select count(*) from public.food_weekly_budgets'), '2', 'the owner reads her two rows');
select is(tap.call(:t, 'select count(*) from public.food_weekly_budgets'), '0',
  'T-010 BR-025 a trainer with a nutrition grant reads no budget row');
select is(tap.progress(:t, '2026-12-07') #> '{value}', '{"budget": null, "weekStart": "2026-12-07", "subtotals": []}'::jsonb,
  'T-010 BR-025 the trainer''s read of the week holds nothing of the client''s budget or entries');
select is(tap.call(:c4, 'select count(*) from public.food_weekly_budgets'), '0', 'T-010 another account reads no budget row');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', $$ insert into public.food_weekly_budgets
  (client_id, week_start, energy_kcal, effective_from, last_operation_id) values
  ('7e000000-0000-4000-8000-0000000000c3', '2027-01-04', 1, '2027-01-04', gen_random_uuid()) $$)->>'sqlstate', '42501',
  'T-018 a direct insert of a budget is refused');

select * from finish();
rollback;
