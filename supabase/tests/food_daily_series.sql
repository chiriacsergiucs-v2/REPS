-- Daily series (Task 131, PT-101; PF-024 over F-017; C-FO-35 food_daily_series(from, to)), migration 20261222020100.
-- One row per civil journal date that has live entries (BR-010, never the save time); kcal and kJ stay apart (BR-003);
-- a macro nobody entered is null, never 0 (AC-F094-02); the read is owner-only: another account and a trainer with a
-- nutrition grant read no row (BR-025, AC-F003-04), anon is refused; a missing bound or from after to is invalid and is
-- never clamped (QG-15). The index of the range read is checked in query_plans.sql (T-199). Synthetic accounts only
-- (FX-01, FX-02); a log-marker value sits in a food name so the CI scan sees any leak (T-181).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(18);

select tap.new_account('f1310000-0000-4000-8000-0000000000a1', 'series-owner@example.test');
select tap.new_account('f1310000-0000-4000-8000-0000000000a2', 'series-other@example.test');
\set n '''f1310000-0000-4000-8000-0000000000a1'''
\set o '''f1310000-0000-4000-8000-0000000000a2'''

create function tap.save(p_sub uuid, p_op uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_entry(%L::uuid, %L::jsonb)', p_op, p_entry));
$$;
create function tap.label(p_v text, p_unit text, p_basis text, p_p text, p_date text,
  p_extra jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', tap.marker(131), 'labelEnergyValue', p_v,
    'energyUnit', p_unit, 'basis', p_basis, 'preparationState', 'not_stated', 'portionPreparationState', 'not_stated',
    'portionQuantity', p_p, 'journalDate', p_date, 'entryZone', 'Europe/Bucharest') || p_extra;
$$;
create function tap.series(p_sub uuid, p_from text, p_to text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_daily_series(%L::date, %L::date)', p_from, p_to));
$$;
create function tap.dates(p_sub uuid, p_from text, p_to text) returns jsonb language sql as $$
  select coalesce(jsonb_agg(d ->> 'journalDate' order by d ->> 'journalDate'), '[]')
  from jsonb_array_elements(tap.series(p_sub, p_from, p_to) #> '{value,days}') d;
$$;

-- 7 Dec: yogurt 150 g at 10 g protein and 2 g fat per 100 g (90 kcal), a 100 g entry of 40 kcal without macros, and
-- 375 kJ energy-only. 5 Dec: one serving of 100 kcal. 8 Dec: 60 kcal without macros. 10 Dec: an entry that is deleted.
-- The other account saves 500 kcal on 7 Dec.
select tap.save(:n, 'f1310000-0000-4000-8000-000000000001', tap.label('60', 'kcal', 'per_100_g', '150', '2026-12-07',
  '{"proteinPerBasis":"10","fatPerBasis":"2"}'));
select tap.save(:n, 'f1310000-0000-4000-8000-000000000002', tap.label('40', 'kcal', 'per_100_g', '100', '2026-12-07'));
select tap.save(:n, 'f1310000-0000-4000-8000-000000000003', jsonb_build_object('route', 'energy_only', 'foodName', 'Gustare',
  'labelEnergyValue', '375', 'energyUnit', 'kJ', 'basis', 'whole_portion', 'wholePortionConfirmed', true,
  'journalDate', '2026-12-07', 'entryZone', 'Europe/Bucharest'));
select tap.save(:n, 'f1310000-0000-4000-8000-000000000004', tap.label('100', 'kcal', 'per_serving', '1', '2026-12-05'));
select tap.save(:n, 'f1310000-0000-4000-8000-000000000005', tap.label('60', 'kcal', 'per_100_g', '100', '2026-12-08'));
create temp table gone as select (tap.save(:n, 'f1310000-0000-4000-8000-000000000006',
  tap.label('200', 'kcal', 'per_serving', '1', '2026-12-10')) #>> '{value,value,id}')::uuid as id;
select tap.as_role('authenticated', :n, format('select public.food_set_entry_deleted(%L::uuid, %L::uuid, 1, true)',
  'f1310000-0000-4000-8000-000000000007', (select id from gone)));
select tap.save(:o, 'f1310000-0000-4000-8000-000000000008', tap.label('500', 'kcal', 'per_serving', '1', '2026-12-07'));
select is((select count(*) from public.food_entries where client_id = :n), 6::bigint, 'precondition: six entries of the owner');

-- Authorization (BR-025).
select is(tap.as_role('anon', null, $$ select public.food_daily_series('2026-12-01', '2026-12-31') $$)->>'sqlstate', '42501',
  'T-020 an anonymous call of food_daily_series is refused');
select is(tap.series(null, '2026-12-01', '2026-12-31') #>> '{error,kind}', 'unauthenticated',
  'C-FO-35 a call without a signed-in actor is unauthenticated');
select is(tap.series(:o, '2026-12-01', '2026-12-31') #> '{value,days}' -> 0 -> 'energy' -> 0 ->> 'totalUnrounded', '500',
  'BR-025 another account reads only its own 500 kcal');
select is(tap.dates(:o, '2026-12-01', '2026-12-31'), '["2026-12-07"]'::jsonb, 'BR-025 another account reads only its own date');
select is(tap.dates(:t, '2026-12-01', '2026-12-31'), '[]'::jsonb,
  'T-010 AC-F003-04 a trainer with nutrition grants reads no row of any client');
select is(tap.dates(:c3, '2026-12-01', '2026-12-31'), '["2026-12-08"]'::jsonb,
  'AC-F003-04 the client of a granted pair reads her own date');

-- One row per civil journal date with live entries; the deleted entry's date has no row; the save time is not used.
select is(tap.dates(:n, '2026-12-01', '2026-12-31'), '["2026-12-05", "2026-12-07", "2026-12-08"]'::jsonb,
  'BR-010 one row per journal date with live entries (a deleted entry''s date has none)');
select is(tap.dates(:n, '2026-12-07', '2026-12-07'), '["2026-12-07"]'::jsonb, 'BR-010 the range is inclusive on both ends');
select is(tap.dates(:n, '2026-11-01', '2026-11-30'), '[]'::jsonb, 'BR-010 a range with no entries answers an empty list');

-- kcal and kJ stay apart (BR-003); the day totals are unrounded text.
select is((select jsonb_agg(e order by e ->> 'energyUnit' collate "C")
           from jsonb_array_elements(tap.series(:n, '2026-12-07', '2026-12-07') #> '{value,days,0,energy}') e),
  '[{"energyUnit": "kJ", "entryCount": 1, "totalUnrounded": "375"}, {"energyUnit": "kcal", "entryCount": 2, "totalUnrounded": "130"}]'::jsonb,
  'BR-003 BR-012 kJ and kcal are separate rows: 375 kJ and 90 + 40 = 130 kcal');

-- Macros: a value nobody entered is null, never 0; the entries without are counted.
select is(tap.series(:n, '2026-12-07', '2026-12-07') #> '{value,days,0,macros}',
  '[{"macro": "carbohydrate", "entriesWithout": 3, "entriesWithValue": 0, "totalUnrounded": null},
    {"macro": "fat", "entriesWithout": 2, "entriesWithValue": 1, "totalUnrounded": "3"},
    {"macro": "protein", "entriesWithout": 2, "entriesWithValue": 1, "totalUnrounded": "15"}]'::jsonb,
  'AC-F094-02 protein 15 and fat 3 from one entry, carbohydrate null (not 0), entries without are counted');
select is(tap.series(:n, '2026-12-08', '2026-12-08') #> '{value,days,0,macros,2}',
  '{"macro": "protein", "entriesWithout": 1, "entriesWithValue": 0, "totalUnrounded": null}'::jsonb,
  'AC-F094-02 a day with no macro entered reads null for each macro');

-- Refusals are typed, never clamped.
select is(tap.series(:n, null, '2026-12-31') #> '{error}', '{"kind": "invalid", "field": "range", "code": "required"}'::jsonb,
  'QG-15 a missing from is invalid');
select is(tap.series(:n, '2026-12-01', null) #> '{error}', '{"kind": "invalid", "field": "range", "code": "required"}'::jsonb,
  'QG-15 a missing to is invalid');
select is(tap.series(:n, '2026-12-31', '2026-12-01') #> '{error}', '{"kind": "invalid", "field": "range", "code": "from_after_to"}'::jsonb,
  'QG-15 from after to is invalid');

-- Reading stores nothing and writes no event.
select is((select count(*) from public.food_entries where client_id = :n), 6::bigint, 'the reads stored nothing');
select is((select count(*) from public.food_entries where client_id = :n and deleted_at is null), 5::bigint,
  'the deleted entry stays soft-deleted and out of the series');

select * from finish();
rollback;
