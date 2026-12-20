-- Imported activities (Task 274, PF-036; ADR-030, ADR-025, ADR-012, D-494): migration 20261222060100. T-010, T-013,
-- T-017, T-018, T-020, T-186, T-199 for transfer_imported_activities, transfer_activity_source_preferences and
-- C-TR transfer_import_activities. One batch inserts rows and a repeated operation id inserts none; a repeated
-- `source_ref` is skipped and counted; another client and a trainer read no row; a negative or malformed value is
-- refused, never clamped; the function sets a fixed search path; owning columns are indexed; no consent gives
-- `consent_required`. Synthetic accounts only (FX-01, FX-04): c4 of the trainer fixture shares both categories.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(55);

select tap.new_account('e2740000-0000-4000-8000-0000000000a1', 'act-owner@example.test');
select tap.new_account('e2740000-0000-4000-8000-0000000000a2', 'act-other@example.test');
select tap.new_account_without_consent('e2740000-0000-4000-8000-0000000000a3', 'act-noconsent@example.test');
\set a  '''e2740000-0000-4000-8000-0000000000a1'''
\set b  '''e2740000-0000-4000-8000-0000000000a2'''
\set nc '''e2740000-0000-4000-8000-0000000000a3'''

create function tap.imp(p_sub uuid, p_op uuid, p_batch jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.transfer_import_activities(%L::uuid, %L::jsonb)', p_op, p_batch));
$$;
-- One activity of a batch; p_extra adds or overrides keys.
create function tap.act(p_ref text, p_extra jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('source', 'Sursa test', 'sourceRef', p_ref, 'startedAt', '2026-12-07T08:00:00Z') || p_extra;
$$;
create function tap.bat(variadic p_items jsonb[]) returns jsonb language sql as $$
  select jsonb_build_object('activities', to_jsonb(p_items));
$$;
create function tap.rows_of(p_client uuid) returns bigint language sql as $$
  select count(*) from public.transfer_imported_activities where client_id = p_client $$;
create function tap.err(p_r jsonb) returns jsonb language sql as $$ select p_r #> '{value,error}' $$;
create function tap.leads(p_table regclass, p_col text) returns boolean language sql as $$
  select exists (select 1 from pg_index i where i.indrelid = p_table and i.indkey[0] =
    (select attnum from pg_attribute where attrelid = p_table and attname = p_col)) $$;

-- Authorization first (T-010, T-013, T-020).
select is(tap.as_role('anon', null, $$ select public.transfer_import_activities(gen_random_uuid(),
  '{"activities":[]}'::jsonb) $$) ->> 'sqlstate', '42501', 'T-020 an anonymous import is refused');
select is(tap.imp(null, 'e2740000-0000-4000-8000-000000000001', tap.bat(tap.act('r0'))) #>> '{value,error,kind}',
  'unauthenticated', 'T-020 an import without a signed-in actor is refused');
select is(tap.imp(:nc, 'e2740000-0000-4000-8000-000000000002', tap.bat(tap.act('r0'))) #>> '{value,error,kind}',
  'consent_required', 'D-494 without a health consent the import answers consent_required');
select is(tap.rows_of(:nc), 0::bigint, 'D-494 the consent gate stored no activity');
select is((select count(*) from public.platform_operations where operation_id = 'e2740000-0000-4000-8000-000000000002'),
  0::bigint, 'D-494 the consent gate wrote no receipt');

-- One batch inserts rows (AC 1).
create temp table first_import as select tap.imp(:a, 'e2740000-0000-4000-8000-000000000010', tap.bat(
  tap.act('ref-1', '{"durationSeconds": 1800, "distanceM": "5000", "energyKcal": "350.5"}'),
  tap.act('ref-2', '{"startedAt": "2026-12-08T08:00:00+02:00", "source": "  Sursa test  "}'))) as v;
select is((select v #>> '{value,ok}' from first_import), 'true', 'one batch of two activities succeeds');
select is((select v #>> '{value,value,importedCount}' from first_import), '2', 'the answer counts two imported');
select is((select v #>> '{value,value,duplicateCount}' from first_import), '0', 'the answer counts no duplicate');
select is(tap.rows_of(:a), 2::bigint, 'two rows are stored for the owner');
select is((select jsonb_build_object('source', source, 'dur', duration_seconds, 'dist', distance_m, 'kcal', energy_kcal)
           from public.transfer_imported_activities where client_id = :a and source_ref = 'ref-1'),
  '{"source": "Sursa test", "dur": 1800, "dist": 5000, "kcal": 350.5}'::jsonb, 'the values of the first activity are stored as given');
select is((select jsonb_build_object('source', source, 'at', started_at = '2026-12-08T06:00:00Z'::timestamptz,
             'dur', duration_seconds, 'dist', distance_m, 'kcal', energy_kcal)
           from public.transfer_imported_activities where client_id = :a and source_ref = 'ref-2'),
  '{"source": "Sursa test", "at": true, "dur": null, "dist": null, "kcal": null}'::jsonb,
  'the second activity keeps its instant, a trimmed source and null optional values (not 0)');
select is((select count(distinct batch_id) from public.transfer_imported_activities where client_id = :a), 1::bigint,
  'the two rows share one batch id');
select is((select batch_id::text from public.transfer_imported_activities where client_id = :a and source_ref = 'ref-1'),
  (select v #>> '{value,value,batchId}' from first_import), 'the answer names that batch id');
select is((select count(*) from public.strength_sessions where client_id = :a), 0::bigint,
  'cardio stays outside the strength journal: no strength session is created');

-- A repeated operation id inserts none (T-020).
select is(tap.imp(:a, 'e2740000-0000-4000-8000-000000000010', tap.bat(
  tap.act('ref-1', '{"durationSeconds": 1800, "distanceM": "5000", "energyKcal": "350.5"}'),
  tap.act('ref-2', '{"startedAt": "2026-12-08T08:00:00+02:00", "source": "  Sursa test  "}'))), (select v from first_import),
  'T-020 the same payload under the same operation id answers the first result');
select is(tap.rows_of(:a), 2::bigint, 'T-020 the replay inserted no row');
select is(tap.imp(:a, 'e2740000-0000-4000-8000-000000000010', tap.bat(tap.act('ref-9'))) #>> '{value,error,kind}',
  'operation_conflict', 'T-020 a changed payload under the same id is operation_conflict');
select is(tap.rows_of(:a), 2::bigint, 'T-020 the conflict inserted no row');

-- A repeated source_ref is skipped and counted (AC 2).
select is(((tap.imp(:a, 'e2740000-0000-4000-8000-000000000011', tap.bat(tap.act('ref-1'), tap.act('ref-3')))) #> '{value,value}') - 'batchId', '{"importedCount": 1, "duplicateCount": 1}'::jsonb, 'a held source reference is skipped and counted');
select is(tap.rows_of(:a), 3::bigint, 'only the new reference was stored');
select is((select duration_seconds from public.transfer_imported_activities where client_id = :a and source_ref = 'ref-1'), 1800,
  'the skipped duplicate did not change the stored row');
select is(((tap.imp(:a, 'e2740000-0000-4000-8000-000000000012', tap.bat(tap.act('ref-4'), tap.act('ref-4')))) #> '{value,value}') - 'batchId', '{"importedCount": 1, "duplicateCount": 1}'::jsonb, 'a reference repeated inside the batch is skipped and counted');
select is(((tap.imp(:b, 'e2740000-0000-4000-8000-000000000013', tap.bat(tap.act('ref-1')))) #> '{value,value}') - 'batchId', '{"importedCount": 1, "duplicateCount": 0}'::jsonb, 'another client may use the same source reference');

-- Refusals store nothing (ADR-012): each is checked before the first write, so a good first item is not kept either.
create function tap.refuse(p_n int, p_bad jsonb) returns jsonb language sql as $$
  select tap.err(tap.imp('e2740000-0000-4000-8000-0000000000a1', ('e2740000-0000-4000-8000-0000000001' || lpad(p_n::text, 2, '0'))::uuid,
    tap.bat(tap.act('good-' || p_n), tap.act('bad-' || p_n, p_bad))));
$$;
select is(tap.refuse(1, '{"distanceM": "-5"}'), '{"kind": "invalid", "field": "distanceM", "code": "negative"}'::jsonb,
  'a negative distance is negative, not clamped');
select is(tap.refuse(2, '{"energyKcal": "-1"}'), '{"kind": "invalid", "field": "energyKcal", "code": "negative"}'::jsonb,
  'a negative energy is negative');
select is(tap.refuse(3, '{"durationSeconds": -1}'), '{"kind": "invalid", "field": "durationSeconds", "code": "negative"}'::jsonb,
  'a negative duration is negative');
select is(tap.refuse(4, '{"distanceM": "1.50"}'), '{"kind": "invalid", "field": "distanceM", "code": "invalid"}'::jsonb,
  'a decimal text that is not canonical is invalid, never rounded');
select is(tap.refuse(5, '{"distanceM": "5,5"}'), '{"kind": "invalid", "field": "distanceM", "code": "invalid"}'::jsonb,
  'a comma decimal is invalid');
select is(tap.refuse(6, '{"energyKcal": 350}'), '{"kind": "invalid", "field": "energyKcal", "code": "invalid"}'::jsonb,
  'an energy that is a number and not a decimal string is invalid');
select is(tap.refuse(7, '{"durationSeconds": 1.5}'), '{"kind": "invalid", "field": "durationSeconds", "code": "invalid"}'::jsonb,
  'a fractional duration is invalid, not truncated');
select is(tap.refuse(8, '{"durationSeconds": "10"}'), '{"kind": "invalid", "field": "durationSeconds", "code": "invalid"}'::jsonb,
  'a duration that is a string is invalid');
select is(tap.refuse(9, '{"durationSeconds": 2147483648}'), '{"kind": "invalid", "field": "durationSeconds", "code": "invalid"}'::jsonb,
  'a duration above the integer range is invalid, not clamped');
select is(tap.refuse(10, '{"startedAt": "yesterday"}'), '{"kind": "invalid", "field": "startedAt", "code": "not_a_timestamp"}'::jsonb,
  'a start that is not a timestamp is refused');
select is(tap.refuse(11, '{"startedAt": "2026-12-07T08:00:00"}'), '{"kind": "invalid", "field": "startedAt", "code": "not_a_timestamp"}'::jsonb,
  'a start without a zone is refused');
select is(tap.refuse(12, '{"source": "   "}'), '{"kind": "invalid", "field": "source", "code": "required"}'::jsonb,
  'a blank source is required');
select is(tap.refuse(13, '{"sourceRef": ""}'), '{"kind": "invalid", "field": "sourceRef", "code": "required"}'::jsonb,
  'an empty source reference is required');
select is(tap.rows_of(:a), 4::bigint, 'T-018 the refused batches stored no row (the four earlier rows remain)');
select is(tap.err(tap.imp(:a, 'e2740000-0000-4000-8000-000000000020', '{"activities": []}')),
  '{"kind": "invalid", "field": "activities", "code": "required"}'::jsonb, 'an empty batch is invalid');
select is(tap.err(tap.imp(:a, 'e2740000-0000-4000-8000-000000000021', '{"activities": [7]}')),
  '{"kind": "invalid", "field": "activities", "code": "invalid"}'::jsonb, 'an activity that is not an object is invalid');
select is(tap.err(tap.imp(:a, null, tap.bat(tap.act('x')))), '{"kind": "invalid", "field": "operationId", "code": "required"}'::jsonb,
  'a missing operation id is invalid');
select is(tap.rows_of(:a), 4::bigint, 'the empty, malformed and unidentified batches stored no row');

-- Reads: owner only (T-010, T-013, T-017, T-018).
select is(tap.as_role('authenticated', :a, 'select to_jsonb(count(*)) from public.transfer_imported_activities') #>> '{value}', '4',
  'T-018 the owner reads her four rows');
select is(tap.as_role('authenticated', :b, 'select to_jsonb(count(*)) from public.transfer_imported_activities') #>> '{value}', '1',
  'T-018 another client reads only her own row');
select is(tap.imp(:c4, 'e2740000-0000-4000-8000-000000000030', tap.bat(tap.act('trainer-ref'))) #>> '{value,ok}', 'true',
  'control: a client who shares both categories imports one activity');
select is(tap.as_role('authenticated', :t, 'select to_jsonb(count(*)) from public.transfer_imported_activities') #>> '{value}', '0',
  'T-010 the trainer of that client reads no imported activity');
select is(tap.as_role('authenticated', :t2, 'select to_jsonb(count(*)) from public.transfer_imported_activities') #>> '{value}', '0',
  'T-013 an unrelated trainer reads no imported activity');
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.transfer_imported_activities') ->> 'sqlstate', '42501',
  'T-013 anon reads no imported activity');

-- No client write path.
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'public.transfer_imported_activities', 'INSERT, UPDATE, DELETE, TRUNCATE')
       or has_table_privilege(r, 'public.transfer_activity_source_preferences', 'INSERT, UPDATE, DELETE, TRUNCATE')),
  'T-017 client roles hold no write grant on either table');
select is(tap.as_role('authenticated', :a, $$ insert into public.transfer_imported_activities
  (client_id, source, started_at, batch_id, source_ref) values (auth.uid(), 's', now(), gen_random_uuid(), 'direct') returning 1 $$)
  ->> 'sqlstate', '42501', 'T-017 a direct insert is refused');
select ok((select bool_and(relrowsecurity) from pg_class where oid in
  ('public.transfer_imported_activities'::regclass, 'public.transfer_activity_source_preferences'::regclass)),
  'T-017 row-level security is enabled on both tables');

-- Source preferences: owner read policy only.
insert into public.transfer_activity_source_preferences (client_id, activity_kind, preferred_source) values
  ('e2740000-0000-4000-8000-0000000000a1', 'run', 'Sursa test'), ('e2740000-0000-4000-8000-0000000000a2', 'run', 'Alta sursa');
select is(tap.as_role('authenticated', :a, 'select to_jsonb(count(*)) from public.transfer_activity_source_preferences') #>> '{value}', '1',
  'T-018 the owner reads only her own preference');
select is(tap.as_role('authenticated', :t, 'select to_jsonb(count(*)) from public.transfer_activity_source_preferences') #>> '{value}', '0',
  'T-010 a trainer reads no preference');

-- T-186 and T-199.
select ok(not exists (select 1 from pg_proc p where p.oid in ('public.transfer_import_activities(uuid,jsonb)'::regprocedure,
    'private.transfer_activity_invalid(jsonb)'::regprocedure) and not ('search_path=""' = any (coalesce(p.proconfig, '{}')))),
  'T-186 the import function and its validator set a fixed search path');
select ok(tap.leads('public.transfer_imported_activities', 'client_id')
      and tap.leads('public.transfer_activity_source_preferences', 'client_id'),
  'T-199 an index of each table leads with the owning client column');
select ok(exists (select 1 from pg_indexes where tablename = 'transfer_imported_activities'
  and indexname = 'transfer_imported_activities_client_started'), 'T-199 the time-ordered client index exists');

select * from finish();
rollback;
