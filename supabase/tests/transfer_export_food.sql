-- Food export (Task 96; F-003 export scope, BR-012, BR-025, BR-037): C-TR-10 transfer_export_food, migration
-- 20261220000211. Synthetic accounts only (FX-01) and the yogurt vector of FX-03 (90 kcal). Authorization first: the
-- anonymous role is refused, a trainer with a nutrition grant, a trainer without one and another account each get only
-- their own rows (the function takes no client id). Then the owner's live entries in the range, the deleted entry
-- absent, the totals equal to the day view, and the invalid ranges.
begin;
\ir _helpers.psql
\ir _journal_fixture.psql
select plan(31);

select tap.new_account('e9600000-0000-4000-8000-0000000000a1', 'export-client@example.test');
select tap.new_account('e9600000-0000-4000-8000-0000000000a2', 'export-trainer@example.test');
select tap.new_account('e9600000-0000-4000-8000-0000000000a3', 'export-trainer-nogrant@example.test');
select tap.new_account('e9600000-0000-4000-8000-0000000000a4', 'export-other@example.test');
\set c  '''e9600000-0000-4000-8000-0000000000a1'''
\set t  '''e9600000-0000-4000-8000-0000000000a2'''
\set t2 '''e9600000-0000-4000-8000-0000000000a3'''
\set o  '''e9600000-0000-4000-8000-0000000000a4'''

-- Pair c-t with the nutrition category shared (FX-02); t2 has no relationship with c.
insert into public.consent_invitations (id, trainer_id, label, token_hash, code_hash, status, accepted_at) values
  ('aaaaaaaa-0000-4000-8000-00000000e961', 'e9600000-0000-4000-8000-0000000000a2', 'c',
   extensions.digest('fx-export-token', 'sha256'), extensions.digest('fx-export-code', 'sha256'), 'accepted', now());
insert into public.consent_relationships (id, client_id, trainer_id, invitation_id) values
  ('cccccccc-0000-4000-8000-00000000e961', 'e9600000-0000-4000-8000-0000000000a1',
   'e9600000-0000-4000-8000-0000000000a2', 'aaaaaaaa-0000-4000-8000-00000000e961');
insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state,
  changed_by, operation_id) values
  ('cccccccc-0000-4000-8000-00000000e961', 'e9600000-0000-4000-8000-0000000000a1',
   'e9600000-0000-4000-8000-0000000000a2', 'nutrition', 1, 'shared', 'e9600000-0000-4000-8000-0000000000a1',
   gen_random_uuid());

create function tap.save(p_sub uuid, p_op uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_entry(%L::uuid, %L::jsonb)', p_op, p_entry));
$$;
create function tap.set_deleted(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_deleted boolean) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_set_entry_deleted(%L::uuid, %L::uuid, %L::int, %L::boolean)',
    p_op, p_id, p_base, p_deleted));
$$;
create function tap.label(p_v text, p_basis text, p_p text, p_date text) returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Iaurt natural', 'labelEnergyValue', p_v,
    'energyUnit', 'kcal', 'basis', p_basis, 'preparationState', 'not_stated', 'portionPreparationState', 'not_stated',
    'portionQuantity', p_p, 'journalDate', p_date, 'entryZone', 'Europe/Bucharest');
$$;
create function tap.exp(p_sub uuid, p_from date, p_to date) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.transfer_export_food(%L::date, %L::date)', p_from, p_to));
$$;
-- The ids of the exported entries, sorted.
create function tap.exported_ids(p_answer jsonb) returns text[] language sql as $$
  select coalesce(array_agg(e ->> 'id' order by e ->> 'id'), '{}') from jsonb_array_elements(p_answer #> '{value,value,entries}') e
$$;

-- Entries: client a 3 Dec (90), b 4 Dec (90), d 4 Dec (deleted), z 20 Dec (outside the range); trainer ta 3 Dec;
-- second trainer tb 3 Dec; the other account has none.
create temp table ents (k text primary key, id uuid not null);
insert into ents select 'a', (tap.save(:c, 'e9600000-0000-4000-8000-000000000001',
  tap.label('60', 'per_100_g', '150', '2026-12-03')) #>> '{value,value,id}')::uuid;
insert into ents select 'b', (tap.save(:c, 'e9600000-0000-4000-8000-000000000002',
  tap.label('60', 'per_100_g', '150', '2026-12-04')) #>> '{value,value,id}')::uuid;
insert into ents select 'd', (tap.save(:c, 'e9600000-0000-4000-8000-000000000003',
  tap.label('60', 'per_100_g', '150', '2026-12-04')) #>> '{value,value,id}')::uuid;
insert into ents select 'z', (tap.save(:c, 'e9600000-0000-4000-8000-000000000004',
  tap.label('60', 'per_100_g', '150', '2026-12-20')) #>> '{value,value,id}')::uuid;
insert into ents select 'ta', (tap.save(:t, 'e9600000-0000-4000-8000-000000000005',
  tap.label('64', 'per_100_g', '150', '2026-12-03')) #>> '{value,value,id}')::uuid;
insert into ents select 'tb', (tap.save(:t2, 'e9600000-0000-4000-8000-000000000006',
  tap.label('64', 'per_100_g', '150', '2026-12-03')) #>> '{value,value,id}')::uuid;
select tap.set_deleted(:c, 'e9600000-0000-4000-8000-000000000007', (select id from ents where k = 'd'), 1, true);
select is((select count(*) from ents), 6::bigint, 'precondition: the six entries were saved');

-- Authorization (BR-025, AC-F003-04): refused without an actor; the function names no client.
select is(tap.as_role('anon', null, $$ select public.transfer_export_food('2026-12-01', '2026-12-31') $$)->>'sqlstate',
  '42501', 'an anonymous call of transfer_export_food is refused');
select is(tap.exp(null, '2026-12-01', '2026-12-31') #>> '{value,error,kind}', 'unauthenticated',
  'a call without a signed-in actor is refused');

-- The owner: her own live entries of the range and the day totals of those dates.
select is(tap.exported_ids(tap.exp(:c, '2026-12-03', '2026-12-05')),
  (select array_agg(id::text order by id::text) from ents where k in ('a', 'b')),
  'the owner gets her two live entries of 3..5 Dec');
select is(tap.exp(:c, '2026-12-03', '2026-12-05') #> '{value,value,totals}',
  '[{"journalDate": "2026-12-03", "energyUnit": "kcal", "totalUnrounded": "90", "entryCount": 1},
    {"journalDate": "2026-12-04", "energyUnit": "kcal", "totalUnrounded": "90", "entryCount": 1}]'::jsonb,
  'the owner gets the day totals of the dates in the range');
select ok(not (tap.exported_ids(tap.exp(:c, '2026-12-03', '2026-12-05')) @> array[(select id::text from ents where k = 'd')]),
  'a deleted entry is absent from the entries');
select ok(not (tap.exported_ids(tap.exp(:c, '2026-12-03', '2026-12-05')) @> array[(select id::text from ents where k = 'z')]),
  'an entry outside the range is absent');
select is(tap.exp(:c, '2026-12-03', '2026-12-05') #>> '{value,ok}', 'true', 'the owner''s answer is ok');
select is(tap.exp(:c, '2026-12-03', '2026-12-03') #> '{value,value,totals}',
  '[{"journalDate": "2026-12-03", "energyUnit": "kcal", "totalUnrounded": "90", "entryCount": 1}]'::jsonb,
  'a range of one day (from equals to) is valid and returns that day only');
select is(tap.exported_ids(tap.exp(:c, '2026-12-03', '2026-12-03')), (select array_agg(id::text) from ents where k = 'a'),
  'the one-day range returns only the entry of that day');
select is(tap.exp(:c, '2026-12-05', '2026-12-10') #> '{value,value}', '{"entries": [], "totals": []}'::jsonb,
  'a range without entries answers empty lists');

-- The totals equal the day view the owner reads (D-409).
select is(tap.exp(:c, '2026-12-01', '2026-12-31') #> '{value,value,totals}',
  (select tap.as_role('authenticated', :c, $$ select coalesce(jsonb_agg(jsonb_build_object('journalDate', t.journal_date,
       'energyUnit', t.energy_unit, 'totalUnrounded', trim_scale(t.total_unrounded)::text, 'entryCount', t.entry_count)
       order by t.journal_date, t.energy_unit), '[]'::jsonb) from public.food_day_totals t
       where t.journal_date between '2026-12-01' and '2026-12-31' $$) -> 'value'),
  'the exported totals equal the rows of food_day_totals for the same dates');
select is((select jsonb_array_length(tap.exp(:c, '2026-12-01', '2026-12-31') #> '{value,value,totals}')), 3,
  'the day view of December holds three days (3, 4 and 20 Dec)');

-- A trainer with a nutrition grant, a trainer without a grant and another account get only their own rows.
select is(tap.exported_ids(tap.exp(:t, '2026-12-01', '2026-12-31')), (select array_agg(id::text) from ents where k = 'ta'),
  'a trainer with the nutrition grant gets only her own entry, not the client''s');
select is(tap.exp(:t, '2026-12-01', '2026-12-31') #> '{value,value,totals}',
  '[{"journalDate": "2026-12-03", "energyUnit": "kcal", "totalUnrounded": "96", "entryCount": 1}]'::jsonb,
  'a trainer with the grant gets only her own day totals');
select is(tap.exported_ids(tap.exp(:t2, '2026-12-01', '2026-12-31')), (select array_agg(id::text) from ents where k = 'tb'),
  'a trainer without a grant gets only her own entry');
select is(tap.exp(:o, '2026-12-01', '2026-12-31') #> '{value,value}', '{"entries": [], "totals": []}'::jsonb,
  'another account gets nothing of the client''s');

-- Invalid ranges (ADR-012): errors are values.
select is(tap.exp(:c, '2026-12-05', '2026-12-03') #> '{value,error}',
  '{"kind": "invalid", "field": "to", "code": "before_from"}'::jsonb, 'to before from is invalid');
select is(tap.exp(:c, null, '2026-12-03') #> '{value,error}', '{"kind": "invalid", "field": "from", "code": "required"}'::jsonb,
  'a missing from is invalid');
select is(tap.exp(:c, '2026-12-03', null) #> '{value,error}', '{"kind": "invalid", "field": "to", "code": "required"}'::jsonb,
  'a missing to is invalid');

-- Task 908 (C-TR-18, ADR-044): transfer_export_journal. `a` and `b` each have a row in every journal table; `a` also has
-- deleted rows and a goal by trainer t, and withdraws her consent before the export.
select tap.new_account('f9080000-0000-4000-8000-0000000000a1', 'journal-export@example.test');
select tap.new_account('f9080000-0000-4000-8000-0000000000a2', 'journal-other@example.test');
\set a '''f9080000-0000-4000-8000-0000000000a1'''
\set b '''f9080000-0000-4000-8000-0000000000a2'''
select tap.seed_journal(:a);
select tap.seed_journal(:b);
create function tap.journal(p_sub uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, 'select public.transfer_export_journal()') #> '{value}';
$$;
create temp table live as select tap.journal(:a) #> '{value,tables}' as t;

-- Soft-deleted rows, one of each kind that has its own rule.
insert into public.food_entries (id, client_id, route, label_energy_value, energy_unit, basis, whole_portion_confirmed,
  energy_value, journal_date, entry_zone, created_operation_id, deleted_at)
values (tap.jid(:a, 'gone-entry'), :a, 'energy_only', 100, 'kcal', 'whole_portion', true, 100, '2026-12-08',
  'Europe/Bucharest', gen_random_uuid(), now());
insert into public.food_entry_details (entry_id, client_id, eaten_at) values (tap.jid(:a, 'gone-entry'), :a, now());
insert into public.food_water_entries (id, client_id, journal_date, amount_ml, entry_zone, created_operation_id, deleted_at)
values (tap.jid(:a, 'gone-water'), :a, '2026-12-08', 100, 'Europe/Bucharest', gen_random_uuid(), now());
insert into public.food_personal_foods (id, client_id, name, basis, energy_unit, energy_value, entry_zone, entry_date,
  created_operation_id, deleted_at)
values (tap.jid(:a, 'gone-food'), :a, 'Sters', 'per_100_g', 'kcal', 1, 'Europe/Bucharest', '2026-12-08',
  gen_random_uuid(), now());
insert into public.food_personal_servings (food_id, client_id, name, grams, created_operation_id)
values (tap.jid(:a, 'gone-food'), :a, 'stearsa', 1, gen_random_uuid());
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id, deleted_at)
values (tap.jid(:a, 'gone-session'), :a, '2026-12-06', 'Europe/Bucharest', 'imported', gen_random_uuid(), now());
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps)
values (tap.jid(:a, 'gone-set'), tap.jid(:a, 'gone-session'), :a, tap.jid(:a, 'exercise'), 1, 1, 'kg', 1);
insert into public.transfer_import_rows (batch_id, row_number, client_id, fingerprint, outcome, source_cells, session_id)
values (tap.jid(:a, 'batch'), 2, :a, 'gone-fp', 'imported', '["x"]', tap.jid(:a, 'gone-session'));
insert into public.strength_activity_entries (id, client_id, activity_date, kind, steps, deleted_at)
values (tap.jid(:a, 'gone-activity'), :a, '2026-12-08', 'Sters', 1, now());
create function tap.counts(p_tables jsonb) returns jsonb language sql as $$
  select jsonb_object_agg(x.key, jsonb_array_length(x.value)) from jsonb_each(p_tables) x
    where x.key !~ '^health_';  -- cycle tables: health_cycle.sql
$$;
create temp table doc as select tap.journal(:a) as d;

select is(tap.as_role('anon', null, 'select public.transfer_export_journal()') ->> 'sqlstate', '42501',
  'Task 908 anon cannot export the journal');
select is(tap.journal(null) #>> '{error,kind}', 'unauthenticated', 'Task 908 no actor is refused');
select is((select array_agg(k order by k) from live, jsonb_object_keys(t) k
    where k !~ '^health_'),
  (select array_agg(rel order by rel) from tap.journal_tables), 'Task 908 every journal table is in the export');
select is((select tap.counts(t) from live),
  (select jsonb_object_agg(rel, case when rel in ('strength_sessions', 'strength_sets') then 2 else 1 end)
     from tap.journal_tables), 'Task 908 the own rows come back, and none of the other account with the same data');
select is((select tap.counts(d #> '{value,tables}') from doc), (select tap.counts(t) from live),
  'Task 908 deleted rows and what hangs from them are left out');
select ok((select position('gone' in d::text) = 0 and strpos(d::text, tap.jid(:a, 'gone-food')::text) = 0
    and strpos(d::text, tap.jid(:a, 'gone-session')::text) = 0 and strpos(d::text, tap.jid(:a, 'gone-entry')::text) = 0
    from doc), 'Task 908 no deleted id is named');

update public.food_personal_foods set deleted_at = now() where id = tap.jid(:a, 'food');
update public.identity_health_consents set withdrawn_at = now() where account_id = :a;
select is(tap.counts(tap.journal(:a) #> '{value,tables}'), (select tap.counts(t) from live),
  'Task 908 without consent the rows still come back, with a deleted food a recipe names and its serving');

select is((select jsonb_build_array(t #> '{food_entries,0,energy_value}', t #> '{strength_sets,0,load_value}' is not null,
    jsonb_typeof(t #> '{strength_sets,0,load_value}'), t #> '{food_personal_foods,0,energy_value}',
    t #> '{strength_activity_entries,0,distance_m}', t #> '{food_meal_targets,0,energy_kcal}') from live),
  '["90", true, "string", "350.5", "1500.5", "500.5"]'::jsonb, 'Task 908 decimals are text');
select is_empty($$ select 1 from live, jsonb_each(t) x, jsonb_array_elements(x.value) r, jsonb_object_keys(r) k
    where k in ('client_id', 'created_operation_id', 'last_operation_id', 'operation_id', 'name_key', 'fingerprint',
      'file_fingerprint', 'storage_path') $$, 'Task 908 account, operation, key, fingerprint and path columns are left out');

-- A trainer's goal comes back only while the nutrition grant is shared (the rule of food_get_goals).
insert into public.consent_invitations (id, trainer_id, label, token_hash, code_hash, status, accepted_at) values
  (tap.jid(:a, 'invite'), :t, 'a', extensions.digest('908-token', 'sha256'), extensions.digest('908-code', 'sha256'),
   'accepted', now());
insert into public.consent_relationships (id, client_id, trainer_id, invitation_id)
values (tap.jid(:a, 'relationship'), :a, :t, tap.jid(:a, 'invite'));
insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state, changed_by,
  operation_id) values (tap.jid(:a, 'relationship'), :a, :t, 'nutrition', 1, 'shared', :a, gen_random_uuid());
insert into public.food_goals (client_id, set_by, effective_from, energy_value, energy_unit, created_operation_id)
values (:a, :t, '2026-12-02', 2200, 'kcal', gen_random_uuid());
select is(jsonb_array_length(tap.journal(:a) #> '{value,tables,food_goals}'), 2,
  'Task 908 a goal by a trainer with a shared grant is included');
insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state, changed_by,
  operation_id) values (tap.jid(:a, 'relationship'), :a, :t, 'nutrition', 2, 'not_shared', :a, gen_random_uuid());
select is(jsonb_array_length(tap.journal(:a) #> '{value,tables,food_goals}'), 1,
  'Task 908 and left out once the grant is withdrawn');

select * from finish();
rollback;
