-- Food entries (WP-031..WP-035; F-006, F-014, F-017, F-032, F-033): the server half of the food tests. Synthetic
-- accounts (FX-01) and the label values of the test vectors (FX-03, TV-001..TV-014, TV-032, TV-033). Authorization
-- first: the owner reads her rows, an unrelated account reads none, the anonymous role reaches nothing, and every write
-- is a command (BR-046, BR-047, ADR-009).
begin;
\ir _helpers.psql
select plan(65);

select tap.new_account('a1111111-1111-4111-8111-111111111111', 'food-c@example.test');
select tap.new_account('a2222222-2222-4222-8222-222222222222', 'food-other@example.test');
\set c  '''a1111111-1111-4111-8111-111111111111'''
\set o  '''a2222222-2222-4222-8222-222222222222'''

create function tap.save(p_sub uuid, p_op uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_entry(%L::uuid, %L::jsonb)', p_op, p_entry));
$$;
create function tap.revise(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_revise_entry(%L::uuid, %L::uuid, %L::int, %L::jsonb)',
    p_op, p_id, p_base, p_entry));
$$;
create function tap.set_deleted(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_deleted boolean) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_set_entry_deleted(%L::uuid, %L::uuid, %L::int, %L::boolean)',
    p_op, p_id, p_base, p_deleted));
$$;
create function tap.replace(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_replace_energy_only(%L::uuid, %L::uuid, %L::int, %L::jsonb)',
    p_op, p_id, p_base, p_entry));
$$;
-- The day as the owner reads it: entry count and per-unit totals from the view (C-FO-06).
create function tap.day(p_sub uuid, p_date date) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format($q$ select coalesce(jsonb_object_agg(energy_unit,
    jsonb_build_object('total', total_unrounded::text, 'n', entry_count)), '{}'::jsonb)
    from public.food_day_totals where journal_date = %L::date $q$, p_date))->'value';
$$;
create function tap.label(p_v text, p_basis text, p_p text, p_date text default '2026-12-07',
  p_unit text default 'kcal', p_extra jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Iaurt natural', 'labelEnergyValue', p_v,
    'energyUnit', p_unit, 'basis', p_basis, 'preparationState', 'not_stated', 'portionPreparationState', 'not_stated',
    'portionQuantity', p_p, 'journalDate', p_date, 'entryZone', 'Europe/Bucharest') || p_extra;
$$;

-- T-027 (AC-F006-01, BR-009): a saved manual entry reads back every stored input and the unrounded E.
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000001', tap.label('60', 'per_100_g', '150'))
          #>> '{value,value,energyValue}', '90', 'T-027 TV-001 the save answers E = 90');
select is(tap.as_role('authenticated', :c, $$ select jsonb_build_object('v', label_energy_value::text, 'u', energy_unit,
            'b', basis, 's', preparation_state, 'p', portion_quantity::text, 'm', portion_measure, 'e', energy_value::text,
            'd', journal_date, 'z', entry_zone, 'r', route, 'n', food_name, 'rev', revision,
            'protein', protein_per_basis) from public.food_entries
            where created_operation_id = 'b0000000-0000-4000-8000-000000000001' $$)->'value',
  '{"b": "per_100_g", "d": "2026-12-07", "e": "90", "m": "g", "n": "Iaurt natural", "p": "150", "r": "manual",
    "s": "not_stated", "u": "kcal", "v": "60", "z": "Europe/Bucharest", "rev": 1, "protein": null}'::jsonb,
  'T-027 every input, the route, the journal date and E are stored; unentered protein is null, never 0 (BR-008)');

-- T-028 (AC-F006-02, TV-003, BR-009): E recomputed from the stored inputs equals the stored E; a later entry with a new
-- label value leaves it unchanged.
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000002', tap.label('64', 'per_100_g', '150', '2026-12-01'))
          #>> '{value,value,energyValue}', '96', 'T-028 TV-003 the new entry is 96 kcal');
select is(tap.as_role('authenticated', :c, $$ select to_jsonb(energy_value = label_energy_value * portion_quantity * 0.01
            and energy_value = 90) from public.food_entries
            where created_operation_id = 'b0000000-0000-4000-8000-000000000001' $$)->'value', 'true'::jsonb,
  'T-028 TV-003 the old entry still recomputes to its stored 90 kcal');

-- T-050 (TV-004, TV-005, BR-005) and T-053 (TV-007) on the server, T-051 (TV-010) stored unrounded.
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000003', tap.label('350', 'per_100_g', '40', '2026-11-01',
            'kcal', '{"preparationState":"as_sold","portionPreparationState":"as_sold"}'))
          #>> '{value,value,energyValue}', '140', 'T-050 TV-004 350 kcal per 100 g as sold × 40 g = 140');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000004', tap.label('70', 'per_100_g', '200', '2026-11-01',
            'kcal', '{"preparationState":"prepared","portionPreparationState":"prepared"}'))
          #>> '{value,value,energyValue}', '140', 'T-050 TV-005 70 kcal per 100 g prepared × 200 g = 140');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000005', tap.label('120', 'per_serving', '1.5', '2026-11-01'))
          #>> '{value,value,energyValue}', '180', 'T-053 TV-007 120 kcal per serving × 1.5 = 180');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000006', tap.label('33', 'per_100_g', '35', '2026-11-02'))
          #>> '{value,value,energyValue}', '11.55', 'T-051 TV-010 E is stored unrounded: 11.55');

-- T-047 (AC-F014-03, BR-003, D-302): a kJ entry keeps its value and unit; no kcal value exists for it.
select is((tap.save(:c, 'b0000000-0000-4000-8000-000000000007', tap.label('250', 'per_100_g', '150', '2026-11-03', 'kJ'))
          #> '{value,value}') - array['id','clientId','recordedAt','updatedAt','deletedAt','copiedFrom','replacedBy',
             'foodName','proteinPerBasis','fatPerBasis','carbohydratePerBasis','fibrePerBasis','sugarsPerBasis','saltPerBasis',
             'saturatedFatPerBasis','cholesterolPerBasis','sodiumPerBasis','journalDate','entryZone','revision',
             'route','preparationState','portionMeasure','basis'],
  '{"energyUnit": "kJ", "energyValue": "375", "labelEnergyValue": "250", "portionQuantity": "150"}'::jsonb,
  'T-047 TV-009 a kJ entry is stored and read back in kJ (375 kJ), never converted');

-- T-057 (TH-020) and T-054 (TV-014): the server refuses the model's invalid vectors and stores nothing.
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000010', tap.label('-1', 'per_100_g', '150')) #> '{value,error}',
  '{"kind": "invalid", "code": "required_non_negative", "field": "labelEnergyValue"}'::jsonb, 'T-057 V < 0 is refused');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000011', tap.label('60', 'per_100_g', '150') - 'labelEnergyValue')
          #>> '{value,error,field}', 'labelEnergyValue', 'T-054 TV-014a V missing is refused');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000012', tap.label('60', 'per_100_g', '0')) #> '{value,error}',
  '{"kind": "invalid", "code": "positive", "field": "portionQuantity"}'::jsonb, 'T-054 TV-014b P = 0 is refused');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000013', tap.label('60', 'per_100_g', '-5')) #>> '{value,error,code}',
  'positive', 'T-054 TV-014c P < 0 is refused');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000014', tap.label('0', 'per_100_ml', '250', '2026-11-04'))
          #>> '{value,value,energyValue}', '0', 'T-054 TV-014d V = 0 per 100 mL × 250 mL = 0, saved');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000015', tap.label('600', 'per_100_g', '30', '2026-12-07', 'kcal',
            '{"portionMeasure":"mL"}')) #> '{value,error}',
  '{"kind": "invalid", "code": "measure_mismatch", "field": "portionQuantity"}'::jsonb, 'T-057 TV-008 a mL portion against a per-100 g label is refused');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000016', tap.label('350', 'per_100_g', '40', '2026-12-07', 'kcal',
            '{"preparationState":"as_sold","portionPreparationState":"prepared"}')) #> '{value,error}',
  '{"kind": "invalid", "code": "prepared_value_required", "field": "preparationState"}'::jsonb,
  'T-057 TV-006 a prepared portion against an as-sold value asks for the prepared value');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000017', tap.label('60', 'per_100_g', '150') - 'basis')
          #> '{value,error}', '{"kind": "invalid", "code": "required", "field": "basis"}'::jsonb,
  'T-057 D-301 no basis is refused');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000018', tap.label('60', 'per_100_g', '150') - 'energyUnit')
          #>> '{value,error,field}', 'energyUnit', 'T-057 BR-003 no unit is refused');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000019', tap.label('60', 'per_100_g', '150', '2026-12-07', 'kcal',
            '{"entryZone":"Mars/Base"}')) #>> '{value,error,code}', 'unknown_zone', 'T-057 an unknown zone is refused');

-- T-243 (D-437): invalid inputs are values with their field, never an exception; a raised SQLSTATE has one vector.
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000020', tap.label('60', 'per_100_g', '150', '2026-12-07', 'kcal',
            '{"route":"REPS-MARKER-0243"}')) #> '{value,error}', '{"kind": "invalid", "code": "required", "field": "route"}'::jsonb,
  'T-243 an unknown route returns invalid with its field, and the value is not echoed');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000021', tap.label('60', 'per_100_g', '150', '2026-12-07', 'kcal',
            '{"proteinPerBasis":"-1"}')) #> '{value,error}', '{"kind": "invalid", "code": "non_negative", "field": "macros"}'::jsonb,
  'T-243 a negative macro returns invalid with its field');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000022', tap.label('sixty', 'per_100_g', '150')) #> '{value,error}',
  '{"kind": "invalid", "code": "required_non_negative", "field": "labelEnergyValue"}'::jsonb,
  'T-243 a value that is not a number returns invalid with its field (migration 20261231095500)');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000023', tap.label('60', 'per_100_g', '150', '2026-02-30'))
          ->> 'sqlstate', '22008', 'T-243 an impossible journal date raises 22008, mapped to Invalid by the client');
select is(tap.as_role('authenticated', :c, $$ select count(*)::int from public.food_entries
            where created_operation_id::text like 'b0000000-0000-4000-8000-00000000001%'
               or created_operation_id::text like 'b0000000-0000-4000-8000-00000000002%' $$)->'value', '1'::jsonb,
  'T-057 T-243 no refused save stored an entry (only the valid TV-014d vector was saved)');

-- BR-019 (C-PL-01): the same operation id and payload answer the stored result; another payload is a conflict.
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000001', tap.label('60', 'per_100_g', '150')
            || '{"elapsedMs": 999}') #>> '{value,value,energyValue}', '90',
  'T-124 a retry with the same id (and another elapsedMs, D-421) answers the first result');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000001', tap.label('60', 'per_100_g', '100')) #>> '{value,error,kind}',
  'operation_conflict', 'T-124 the same id with another payload is a conflict');

-- Authorization (BR-046, BR-047, ADR-009): the owner only.
select is(tap.as_role('authenticated', :o, 'select count(*)::int from public.food_entries')->'value', '0'::jsonb,
  'T-027 an unrelated account reads no food entry (no relationship, can_read denies)');
select is(tap.as_role('authenticated', :o, 'select count(*)::int from public.food_day_totals')->'value', '0'::jsonb,
  'T-027 an unrelated account reads no day total');
select is(tap.as_role('anon', null, 'select count(*)::int from public.food_entries')->>'sqlstate', '42501',
  'T-027 the anonymous role cannot read food entries');
select is(tap.as_role('authenticated', :c, $$ insert into public.food_entries (client_id, route, label_energy_value,
            energy_unit, basis, energy_value, journal_date, entry_zone, created_operation_id, whole_portion_confirmed)
            values (auth.uid(), 'energy_only', 1, 'kcal', 'whole_portion', 1, '2026-12-07', 'UTC', gen_random_uuid(), true)
            returning 1 $$)->>'sqlstate', '42501', 'T-027 the owner cannot write the table directly (commands only)');
select is(tap.as_role('anon', null, $$ select public.food_save_entry(gen_random_uuid(), '{}'::jsonb) $$)->>'sqlstate',
  '42501', 'T-027 an anonymous call of food_save_entry is refused');
select is(tap.save(null, 'b0000000-0000-4000-8000-000000000030', tap.label('60', 'per_100_g', '150')) #>> '{value,error,kind}',
  'unauthenticated', 'T-027 a save without a signed-in actor is refused');

-- T-058 (AC-F017-01, TV-011, BR-010): saved at 00:15 on 8 Dec with journal date 7 Dec, it counts on 7 Dec only.
select is(tap.day(:c, '2026-12-07'), '{"kcal": {"n": 1, "total": "90"}}'::jsonb, 'T-058 TV-011 7 Dec holds the 90 kcal');
select is(tap.day(:c, '2026-12-08'), '{}'::jsonb, 'T-058 TV-011 8 Dec has no entry');

-- T-059 (AC-F017-02, TV-012, BR-011): the date correction moves 90 kcal once; portion and save time unchanged.
create temp table t059 as select id, recorded_at, revision from public.food_entries
  where created_operation_id = 'b0000000-0000-4000-8000-000000000001';
grant select on t059 to authenticated;
select is(tap.revise(:c, 'b0000000-0000-4000-8000-000000000040', (select id from t059), 1,
            tap.label('60', 'per_100_g', '150', '2026-12-08')) #>> '{value,value,revision}', '2',
  'T-059 the revision answers revision 2');
select is(tap.day(:c, '2026-12-07'), '{}'::jsonb, 'T-059 TV-012 7 Dec loses the 90 kcal');
select is(tap.day(:c, '2026-12-08'), '{"kcal": {"n": 1, "total": "90"}}'::jsonb, 'T-059 TV-012 8 Dec gains 90 kcal once');
select ok((select e.recorded_at = t.recorded_at and e.portion_quantity = 150 from public.food_entries e, t059 t
           where e.id = t.id), 'T-059 TV-012 the portion and the save timestamp are unchanged');
select is(tap.revise(:c, 'b0000000-0000-4000-8000-000000000041', (select id from t059), 1,
            tap.label('60', 'per_100_g', '100', '2026-12-08')) #>> '{value,error,kind}', 'stale_revision',
  'T-059 BR-020 a revision on an old base is stale_revision');
select is(tap.revise(:c, 'b0000000-0000-4000-8000-000000000042', (select id from t059), null,
            tap.label('60', 'per_100_g', '100', '2026-12-08')) #>> '{value,error,field}', 'baseRevision',
  'T-059 D-431 a revision without a base is invalid');
select is(tap.revise(:o, 'b0000000-0000-4000-8000-000000000043', (select id from t059), 2,
            tap.label('1', 'per_100_g', '1', '2026-12-08')) #>> '{value,error,kind}', 'not_found',
  'T-059 BR-046 another account cannot revise the entry (not_found)');

-- T-055 (TV-033, BR-006, BR-012): two 11.55 kcal entries total 23.1 unrounded (displayed 23 by the model).
select tap.save(:c, 'b0000000-0000-4000-8000-000000000050', tap.label('33', 'per_100_g', '35', '2026-11-20'));
select tap.save(:c, 'b0000000-0000-4000-8000-000000000051', tap.label('33', 'per_100_g', '35', '2026-11-20'));
select is(tap.day(:c, '2026-11-20'), '{"kcal": {"n": 2, "total": "23.10"}}'::jsonb,
  'T-055 TV-033 the day total sums unrounded values: 23.10 (canonical 23.1)');

-- T-064 (TV-009, BR-012): kcal and kJ are separate lines, no combined figure.
select tap.save(:c, 'b0000000-0000-4000-8000-000000000052', tap.label('60', 'per_100_g', '150', '2026-11-21'));
select tap.save(:c, 'b0000000-0000-4000-8000-000000000053', tap.label('250', 'per_100_g', '150', '2026-11-21', 'kJ'));
select is(tap.day(:c, '2026-11-21'), '{"kJ": {"n": 1, "total": "375"}, "kcal": {"n": 1, "total": "90"}}'::jsonb,
  'T-064 TV-009 90 kcal and 375 kJ are two lines');

-- T-063 server half (AC-F017-06, D-342, D-407): delete then undo restores the same entry and the total.
create temp table t063 as select id from public.food_entries where created_operation_id = 'b0000000-0000-4000-8000-000000000052';
grant select on t063 to authenticated;
select is(tap.set_deleted(:c, 'b0000000-0000-4000-8000-000000000060', (select id from t063), 1, true)
          #>> '{value,value,revision}', '2', 'T-063 delete answers revision 2');
select is(tap.day(:c, '2026-11-21'), '{"kJ": {"n": 1, "total": "375"}}'::jsonb, 'T-063 the deleted entry leaves the total');
select is(tap.set_deleted(:c, 'b0000000-0000-4000-8000-000000000061', (select id from t063), 2, false)
          #>> '{value,value,id}', (select id::text from t063), 'T-063 undo restores the same id');
select is(tap.day(:c, '2026-11-21'), '{"kJ": {"n": 1, "total": "375"}, "kcal": {"n": 1, "total": "90"}}'::jsonb,
  'T-063 after undo the total returns');

-- T-122 (AC-F032-02, BR-014) and T-123 (AC-F032-03): a copy is a new entry; the source never changes.
select tap.save(:c, 'b0000000-0000-4000-8000-000000000070', tap.label('60', 'per_100_g', '150', '2026-10-07'));
create temp table t122 as select id from public.food_entries where created_operation_id = 'b0000000-0000-4000-8000-000000000070';
grant select on t122 to authenticated;
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000071', tap.label('60', 'per_100_g', '100', '2026-10-08', 'kcal',
            jsonb_build_object('route', 'copy', 'copiedFrom', (select id from t122)))) #>> '{value,value,copiedFrom}',
  (select id::text from t122), 'T-122 the copy stores copiedFrom = source id');
select is(tap.day(:c, '2026-10-08'), '{"kcal": {"n": 1, "total": "60"}}'::jsonb, 'T-122 8 Oct has the 60 kcal copy');
select is(tap.day(:c, '2026-10-07'), '{"kcal": {"n": 1, "total": "90"}}'::jsonb, 'T-122 7 Oct still has 90 kcal');
select is(tap.revise(:c, 'b0000000-0000-4000-8000-000000000072',
            (select id from public.food_entries where created_operation_id = 'b0000000-0000-4000-8000-000000000071'), 1,
            tap.label('60', 'per_100_g', '50', '2026-10-08')) #>> '{value,value,route}', 'copy',
  'T-123 the copy is edited and keeps its route');
select is((select jsonb_build_object('p', portion_quantity::text, 'rev', revision) from public.food_entries
           where id = (select id from t122)), '{"p": "150", "rev": 1}'::jsonb, 'T-123 the source entry is unchanged');

-- T-124 (AC-F032-04, BR-019): a copy retried with one operation id gives one copy.
select tap.save(:c, 'b0000000-0000-4000-8000-000000000073', tap.label('60', 'per_100_g', '100', '2026-10-09', 'kcal',
  jsonb_build_object('route', 'copy', 'copiedFrom', (select id from t122))));
select tap.save(:c, 'b0000000-0000-4000-8000-000000000073', tap.label('60', 'per_100_g', '100', '2026-10-09', 'kcal',
  jsonb_build_object('route', 'copy', 'copiedFrom', (select id from t122))));
select is(tap.day(:c, '2026-10-09'), '{"kcal": {"n": 1, "total": "60"}}'::jsonb, 'T-124 one copy exists after the retry');

-- T-125 server half (BR-014 exception): a source deleted before Save leaves copiedFrom cleared.
select tap.set_deleted(:c, 'b0000000-0000-4000-8000-000000000074', (select id from t122), 1, true);
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000075', tap.label('60', 'per_100_g', '100', '2026-10-10', 'kcal',
            jsonb_build_object('route', 'copy', 'copiedFrom', (select id from t122)))) #> '{value,value,copiedFrom}',
  'null'::jsonb, 'T-125 a deleted source clears copiedFrom; the copy is saved');

-- T-126 (AC-F033-01, BR-013): a 500 kcal energy-only entry with confirmation shows on the day.
create function tap.energy(p_v text, p_date text, p_confirmed boolean default true) returns jsonb language sql as $$
  select jsonb_build_object('route', 'energy_only', 'foodName', 'Gustare', 'labelEnergyValue', p_v, 'energyUnit', 'kcal',
    'basis', 'whole_portion', 'wholePortionConfirmed', p_confirmed, 'journalDate', p_date, 'entryZone', 'Europe/Bucharest');
$$;
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000080', tap.energy('500', '2026-09-07')) #>> '{value,value,energyValue}',
  '500', 'T-126 the energy-only entry is saved with E = 500');
select is(tap.day(:c, '2026-09-07'), '{"kcal": {"n": 1, "total": "500"}}'::jsonb, 'T-126 the day shows 500 kcal');
select is(tap.save(:c, 'b0000000-0000-4000-8000-000000000081', tap.energy('500', '2026-09-07', false)) #>> '{value,error,field}',
  'wholePortionConfirmed', 'T-127 server half: an unconfirmed energy-only entry is refused');

-- T-130 (BR-013): a failed replacement leaves the energy-only entry intact.
create temp table t129 as select id from public.food_entries where created_operation_id = 'b0000000-0000-4000-8000-000000000080';
grant select on t129 to authenticated;
select is(tap.replace(:c, 'b0000000-0000-4000-8000-000000000082', (select id from t129), 1,
            tap.label('480', 'per_100_g', '0', '2026-09-07')) #>> '{value,error,field}', 'portionQuantity',
  'T-130 an invalid replacement is refused');
select is(tap.replace(:c, 'b0000000-0000-4000-8000-000000000083', (select id from t129), 1,
            tap.label('60', 'per_100_g', '100', '2026-02-30')) ->> 'sqlstate', '22008',
  'T-130 a replacement that raises rolls back');
select is(tap.day(:c, '2026-09-07'), '{"kcal": {"n": 1, "total": "500"}}'::jsonb,
  'T-130 after the failures the energy-only entry still counts, and no detailed entry exists');

-- T-129 (AC-F033-04, TV-032): replacing 500 kcal energy-only with a 480 kcal entry leaves 480 and one entry.
select is(tap.replace(:c, 'b0000000-0000-4000-8000-000000000084', (select id from t129), 1,
            tap.label('480', 'per_serving', '1', '2026-09-07')) #>> '{value,value,replacedId}',
  (select id::text from t129), 'T-129 the replacement answers the replaced id');
select is(tap.day(:c, '2026-09-07'), '{"kcal": {"n": 1, "total": "480"}}'::jsonb, 'T-129 TV-032 the day total is 480, one entry');
select is(tap.set_deleted(:c, 'b0000000-0000-4000-8000-000000000085', (select id from t129), 2, false)
          #>> '{value,error,code}', 'replaced', 'T-129 a replaced entry cannot be restored');

-- T-052 (AC-F014-07, D-421): the first manual save records the elapsed time from form open in its event.
select is((select attrs->>'elapsed_ms' from public.measurement_events
           where event_type = 'food_entry_created'
             and entry_id = (select id from public.food_entries where created_operation_id = 'b0000000-0000-4000-8000-000000000090')),
  null, 'T-052 precondition: no event yet');
select tap.save(:c, 'b0000000-0000-4000-8000-000000000090', tap.label('60', 'per_100_g', '150', '2026-08-07') || '{"elapsedMs": 41250}');
select is((select attrs from public.measurement_events
           where event_type = 'food_entry_created'
             and entry_id = (select id from public.food_entries where created_operation_id = 'b0000000-0000-4000-8000-000000000090')),
  '{"route": "manual", "elapsed_ms": 41250}'::jsonb, 'T-052 the food_entry_created event carries elapsed_ms from the device');

select * from finish();
rollback;
