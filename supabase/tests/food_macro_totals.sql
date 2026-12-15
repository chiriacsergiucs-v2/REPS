-- Day macro totals (PT-001; PF-002 over F-017; ADR-025, C-FO-32): the server half of T-311 and T-312. Synthetic accounts
-- only. Authorization first: the view is owner-only, a trainer with an active nutrition grant reads no row.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(9);

select tap.new_account('f9500000-0000-4000-8000-0000000000a1', 'macro-owner@example.test');
select tap.new_account('f9500000-0000-4000-8000-0000000000a2', 'macro-other@example.test');
\set n  '''f9500000-0000-4000-8000-0000000000a1'''
\set o  '''f9500000-0000-4000-8000-0000000000a2'''

create function tap.save(p_sub uuid, p_op uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_entry(%L::uuid, %L::jsonb)', p_op, p_entry));
$$;
create function tap.label(p_v text, p_basis text, p_p text, p_date text default '2026-12-07',
  p_extra jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Iaurt natural', 'labelEnergyValue', p_v,
    'energyUnit', 'kcal', 'basis', p_basis, 'preparationState', 'not_stated', 'portionPreparationState', 'not_stated',
    'portionQuantity', p_p, 'journalDate', p_date, 'entryZone', 'Europe/Bucharest') || p_extra;
$$;
create function tap.macro(p_sub uuid, p_date date, p_macro text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format($q$ select jsonb_build_object('total', total_unrounded::text,
    'with', entries_with_value, 'without', entries_without) from public.food_day_macro_totals
    where journal_date = %L::date and macro = %L $q$, p_date, p_macro))->'value';
$$;

-- T-311 (AC-F017-03): 150 g at 10 g protein, 2 g fat per 100 g gives 15 and 3; a second entry with no macro values
-- adds nothing and counts as without; an entry with a stored 0 counts as a value.
select is(tap.save(:n, 'f9500000-0000-4000-8000-000000000001', tap.label('60', 'per_100_g', '150', '2026-12-07',
  '{"proteinPerBasis":"10","fatPerBasis":"2"}'))#>> '{value,ok}', 'true', 'T-311 the first entry is saved');
select is(tap.save(:n, 'f9500000-0000-4000-8000-000000000002', tap.label('40', 'per_100_g', '100', '2026-12-07'))
  #>> '{value,ok}', 'true', 'T-311 the entry without macro values is saved');
select is(tap.save(:n, 'f9500000-0000-4000-8000-000000000003', tap.label('10', 'per_serving', '2', '2026-12-07',
  '{"carbohydratePerBasis":"0"}'))#>> '{value,ok}', 'true', 'T-311 the entry with a carbohydrate zero is saved');
select is(tap.macro(:n, '2026-12-07', 'protein'), '{"total":"15.00","with":1,"without":2}'::jsonb,
  'T-311 protein 15 g; the entries without a value are counted, not summed as 0');
select is(tap.macro(:n, '2026-12-07', 'fat'), '{"total":"3.00","with":1,"without":2}'::jsonb, 'T-311 fat 3 g');
select is(tap.macro(:n, '2026-12-07', 'carbohydrate')#>> '{with}', '1', 'T-311 a stored zero counts as a value');

-- T-311 (AC-F017-03, BR-012): the energy total of food_day_totals is unchanged by the new view.
select is(tap.as_role('authenticated', :n, $$ select (total_unrounded = 150)::text from public.food_day_totals
    where journal_date = '2026-12-07' $$)->'value', 'true'::jsonb, 'T-311 energy total 90 + 40 + 20 kcal, unchanged');

-- T-312 (AC-F003-04, BR-025): another account reads no row; a trainer with a nutrition grant reads no aggregate.
select is(tap.as_role('authenticated', :o, $$ select count(*) from public.food_day_macro_totals $$)->'value', '0'::jsonb,
  'T-312 another account reads no macro total');
select is(tap.as_role('authenticated', :t, $$ select count(*) from public.food_day_macro_totals $$)->'value', '0'::jsonb,
  'T-312 a trainer reads no macro total');

select * from finish();
rollback;
