-- Nutrient values on food entries (WP-097; F-094 Nutrient values on food entries; ADR-026, D-483): the server half of
-- T-261, T-262, T-263, T-264, T-265. Synthetic accounts only. Authorization first: a trainer reads the values only
-- with an active nutrition grant; the day totals are owner-only.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(19);

select tap.new_account('f9400000-0000-4000-8000-0000000000a1', 'nutrient-owner@example.test');
select tap.new_account('f9400000-0000-4000-8000-0000000000a2', 'nutrient-other@example.test');
\set n  '''f9400000-0000-4000-8000-0000000000a1'''
\set o  '''f9400000-0000-4000-8000-0000000000a2'''

create function tap.save(p_sub uuid, p_op uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_entry(%L::uuid, %L::jsonb)', p_op, p_entry));
$$;
create function tap.revise(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_revise_entry(%L::uuid, %L::uuid, %L::int, %L::jsonb)',
    p_op, p_id, p_base, p_entry));
$$;
create function tap.label(p_v text, p_basis text, p_p text, p_date text default '2026-12-07',
  p_extra jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Iaurt natural', 'labelEnergyValue', p_v,
    'energyUnit', 'kcal', 'basis', p_basis, 'preparationState', 'not_stated', 'portionPreparationState', 'not_stated',
    'portionQuantity', p_p, 'journalDate', p_date, 'entryZone', 'Europe/Bucharest') || p_extra;
$$;
create function tap.nutrient(p_sub uuid, p_date date, p_nutrient text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format($q$ select jsonb_build_object('total', total_unrounded::text,
    'with', entries_with_value, 'without', entries_without) from public.food_day_nutrients
    where journal_date = %L::date and nutrient = %L $q$, p_date, p_nutrient))->'value';
$$;

-- T-261 (AC-F094-01, AC-F094-02): fibre 3 g and sodium 400 mg per 100 g are stored as given; the others are null.
select is(tap.save(:n, 'f9400000-0000-4000-8000-000000000001', tap.label('60', 'per_100_g', '150', '2026-12-07',
  '{"fibrePerBasis":"3","sodiumPerBasis":"400"}'))#>> '{value,ok}', 'true', 'T-261 the entry with two nutrient values is saved');
select is(tap.as_role('authenticated', :n, $$ select jsonb_build_object('fibre', fibre_per_basis::text,
    'sodium', sodium_per_basis::text, 'sugars', sugars_per_basis, 'salt', salt_per_basis,
    'sat', saturated_fat_per_basis, 'chol', cholesterol_per_basis) from public.food_entries
    where created_operation_id = 'f9400000-0000-4000-8000-000000000001' $$)->'value',
  '{"fibre":"3","sodium":"400","sugars":null,"salt":null,"sat":null,"chol":null}'::jsonb,
  'T-261 the two values are stored unrounded and the four others are null, never 0');
select is(tap.save(:n, 'f9400000-0000-4000-8000-000000000002', tap.label('60', 'per_100_g', '100', '2026-12-07'))
  #>> '{value,value,fibrePerBasis}', null, 'T-261 an entry without values answers null, not 0');
select is(tap.as_role('authenticated', :n, $$ select to_jsonb(fibre_per_basis is null and sodium_per_basis is null)
    from public.food_entries where created_operation_id = 'f9400000-0000-4000-8000-000000000002' $$)->'value',
  'true'::jsonb, 'T-261 an entry without values stores null');
select is(tap.save(:n, 'f9400000-0000-4000-8000-000000000003', tap.label('60', 'per_100_g', '100', '2026-12-07',
  '{"saltPerBasis":"0"}'))#>> '{value,value,saltPerBasis}', '0', 'T-261 an explicit zero is kept as zero');

-- T-262 (AC-F094-03): a negative value names its field and stores nothing.
select is(tap.save(:n, 'f9400000-0000-4000-8000-000000000010', tap.label('60', 'per_100_g', '100', '2026-12-07',
  '{"fibrePerBasis":"-1"}'))#>> '{value,error,kind}', 'invalid', 'T-262 a negative fibre value is refused');
select is(tap.save(:n, 'f9400000-0000-4000-8000-000000000011', tap.label('60', 'per_100_g', '100', '2026-12-07',
  '{"sodiumPerBasis":"-0.5"}'))#>> '{value,error,field}', 'sodiumPerBasis', 'T-262 the error names the field');
select is((select count(*) from public.food_entries where created_operation_id in
  ('f9400000-0000-4000-8000-000000000010', 'f9400000-0000-4000-8000-000000000011')), 0::bigint,
  'T-262 refused saves store nothing');

-- T-263 (AC-F094-05): a revise with the current revision stores the new value; a stale revision is refused.
select is(tap.revise(:n, 'f9400000-0000-4000-8000-000000000020',
  (select id from public.food_entries where created_operation_id = 'f9400000-0000-4000-8000-000000000001'), 1,
  tap.label('60', 'per_100_g', '150', '2026-12-07', '{"fibrePerBasis":"4","sodiumPerBasis":"400"}'))
  #>> '{value,value,revision}', '2', 'T-263 the revise bumps the revision');
select is(tap.as_role('authenticated', :n, $$ select fibre_per_basis::text from public.food_entries
    where created_operation_id = 'f9400000-0000-4000-8000-000000000001' $$)->'value', '4'::jsonb,
  'T-263 the new fibre value is stored');
select is(tap.revise(:n, 'f9400000-0000-4000-8000-000000000021',
  (select id from public.food_entries where created_operation_id = 'f9400000-0000-4000-8000-000000000001'), 1,
  tap.label('60', 'per_100_g', '150', '2026-12-07', '{"fibrePerBasis":"9"}'))#>> '{value,error,kind}',
  'stale_revision', 'T-263 a stale revision is refused');

-- T-264 (AC-F094-04): the day total adds value × portion per basis; entries without a value are counted, never summed.
-- Entries of 7 Dec: A fibre 4 g per 100 g × 150 g = 6; B no value; C no fibre value (salt only).
select is(tap.nutrient(:n, '2026-12-07', 'fibre'), '{"total":"6.00","with":1,"without":2}'::jsonb,
  'T-264 fibre total 6 g from one entry; two entries without a value');
select is(tap.nutrient(:n, '2026-12-07', 'sodium'), '{"total":"600.00","with":1,"without":2}'::jsonb,
  'T-264 sodium total 600 mg');
select is(tap.nutrient(:n, '2026-12-07', 'salt')#>> '{with}', '1', 'T-264 a stored zero counts as a value');
select is(tap.as_role('authenticated', :o, $$ select count(*) from public.food_day_nutrients $$)->'value', '0'::jsonb,
  'T-264 another account reads no nutrient total');

-- T-265 (AC-F094-06, AC-F003-04): the trainer reads the values with the entry only while nutrition is shared.
select is(tap.save(:c3, 'f9400000-0000-4000-8000-000000000030', tap.label('60', 'per_100_g', '100', '2026-12-08',
  '{"fibrePerBasis":"3"}'))#>> '{value,ok}', 'true', 'T-265 the client saves an entry with a fibre value');
select is(to_jsonb(tap.as_role('authenticated', :t, format($q$ select public.food_get_client_day(%L::uuid, '2026-12-08') $q$, :c3))
  ->'value' @> '[{"fibrePerBasis":"3"}]'), 'true'::jsonb, 'T-265 the trainer with a nutrition grant reads the value');
select is(jsonb_array_length(tap.as_role('authenticated', :t, format($q$ select public.food_get_client_day(%L::uuid, '2026-12-08') $q$,
  :c2))->'value'), 0, 'T-265 a trainer without the grant reads nothing');
insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state, changed_by,
  operation_id)
values (:r3, :c3, :t, 'nutrition', 2, 'not_shared', :c3, gen_random_uuid());
select is(jsonb_array_length(tap.as_role('authenticated', :t, format($q$ select public.food_get_client_day(%L::uuid, '2026-12-08') $q$,
  :c3))->'value'), 0, 'T-265 after a revoke the trainer reads nothing');

select * from finish();
rollback;
