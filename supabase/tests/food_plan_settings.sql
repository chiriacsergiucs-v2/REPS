-- Plan settings (Task 316, PT-613; PF-061 hard training days; C-FO-56 food_set_plan_settings; ADR-025, ADR-010,
-- ADR-012): migration 20261230020100. Owner-only read, anon refused, a trainer with a grant reads nothing; replay with
-- one operation id stores one row; hard days 0 and 7 pass, 8, -1 and 2.5 are typed `invalid` and nothing is stored or
-- clamped; an unknown target source is `invalid`; a new operation id adds one revision; no foreign key points into a
-- strength table. T-017, T-018, T-020, T-186, T-187, T-203, T-204. Synthetic accounts only (FX-01, FX-04): c4 of the
-- trainer fixture shares both categories with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(44);

select tap.new_account('e3160000-0000-4000-8000-0000000000a1', 'plan-owner@example.test');
select tap.new_account('e3160000-0000-4000-8000-0000000000a2', 'plan-other@example.test');
select tap.new_account_without_consent('e3160000-0000-4000-8000-0000000000a3', 'plan-noconsent@example.test');
\set a  '''e3160000-0000-4000-8000-0000000000a1'''
\set b  '''e3160000-0000-4000-8000-0000000000a2'''
\set nc '''e3160000-0000-4000-8000-0000000000a3'''

create function tap.setp(p_sub uuid, p_op uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_set_plan_settings(%L::uuid, %L::jsonb)', p_op, p_input));
$$;
create function tap.row_of(p_client uuid) returns jsonb language sql as $$
  select jsonb_build_object('days', hard_days_per_week, 'source', target_source, 'revision', revision)
  from public.food_plan_settings where client_id = p_client $$;
create function tap.state(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;

-- Authorization first (T-020, T-187).
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.food_plan_settings') ->> 'sqlstate', '42501', 'T-020 anon reads no plan settings');
select is(tap.as_role('anon', null, $$ select public.food_set_plan_settings(gen_random_uuid(),
  '{"hardDaysPerWeek": 3, "targetSource": "manual"}'::jsonb) $$) ->> 'sqlstate', '42501', 'T-020 an anonymous save is refused');
select is(tap.setp(null, 'e3160000-0000-4000-8000-000000000001', '{"hardDaysPerWeek": 3, "targetSource": "manual"}') #>> '{value,error,kind}',
  'unauthenticated', 'T-020 a save without a signed-in actor is refused');
select is(tap.setp(:nc, 'e3160000-0000-4000-8000-000000000002', '{"hardDaysPerWeek": 3, "targetSource": "manual"}') #>> '{value,error,kind}',
  'consent_required', 'D-494 without a health consent the save answers consent_required');
select is((select count(*) from public.food_plan_settings where client_id = 'e3160000-0000-4000-8000-0000000000a3'), 0::bigint,
  'D-494 the consent gate stored no row');
select is(tap.setp(:a, null, '{"hardDaysPerWeek": 3, "targetSource": "manual"}') #> '{value,error}',
  '{"kind": "invalid", "field": "operationId", "code": "required"}'::jsonb, 'a missing operation id is invalid');

-- First save: revision 1.
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000010', '{"hardDaysPerWeek": 3, "targetSource": "manual"}') #> '{value,value}',
  '{"hardDaysPerWeek": 3, "targetSource": "manual", "revision": 1, "planVariant": "default"}'::jsonb, 'C-FO-56 the first save stores revision 1');
select is(tap.row_of(:a), '{"days": 3, "source": "manual", "revision": 1}'::jsonb, 'C-FO-56 the row holds the days and the source');

-- Replay (T-020).
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000010', '{"hardDaysPerWeek": 3, "targetSource": "manual"}') #>> '{value,value,revision}', '1',
  'T-020 the same operation id returns the first result');
select is((select count(*) from public.food_plan_settings where client_id = 'e3160000-0000-4000-8000-0000000000a1'), 1::bigint,
  'T-020 the replay stored one row');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000010', '{"hardDaysPerWeek": 4, "targetSource": "manual"}') #>> '{value,error,kind}',
  'operation_conflict', 'T-020 a changed payload under the same id is operation_conflict');
select is(tap.row_of(:a), '{"days": 3, "source": "manual", "revision": 1}'::jsonb, 'T-020 the conflict changed nothing');

-- A new operation id adds one revision and replaces the row.
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000011', '{"hardDaysPerWeek": 5, "targetSource": "trainer"}') #> '{value,value}',
  '{"hardDaysPerWeek": 5, "targetSource": "trainer", "revision": 2, "planVariant": "default"}'::jsonb, 'C-FO-56 a new id replaces the row at revision 2');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000012', '{"hardDaysPerWeek": 5, "targetSource": "trainer"}') #>> '{value,value,revision}', '3',
  'C-FO-56 a new id with the same values adds one more revision');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000013', '{"hardDaysPerWeek": 2, "targetSource": "calculated"}') #>> '{value,value,targetSource}', 'calculated',
  'C-FO-56 the third source value is accepted');

-- Bounds: 0 and 7 pass.
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000020', '{"hardDaysPerWeek": 0, "targetSource": "manual"}') #> '{value,value}',
  '{"hardDaysPerWeek": 0, "targetSource": "manual", "revision": 5, "planVariant": "default"}'::jsonb, 'C-FO-56 zero hard days passes, and is stored as 0');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000021', '{"hardDaysPerWeek": 7, "targetSource": "manual"}') #> '{value,value}',
  '{"hardDaysPerWeek": 7, "targetSource": "manual", "revision": 6, "planVariant": "default"}'::jsonb, 'C-FO-56 seven hard days passes');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000022', '{"hardDaysPerWeek": 3.0, "targetSource": "manual"}') #>> '{value,value,hardDaysPerWeek}', '3',
  'C-FO-56 a whole number written with a decimal point passes');

-- Refusals: typed, nothing stored, nothing clamped (ADR-012).
select is(tap.row_of(:a), '{"days": 3, "source": "manual", "revision": 7}'::jsonb, 'precondition: the row is at revision 7');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000030', '{"hardDaysPerWeek": 8, "targetSource": "manual"}') #> '{value,error}',
  '{"kind": "invalid", "field": "hardDaysPerWeek", "code": "out_of_range", "min": 0, "max": 7}'::jsonb, 'C-FO-56 eight is out of range');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000031', '{"hardDaysPerWeek": -1, "targetSource": "manual"}') #> '{value,error}',
  '{"kind": "invalid", "field": "hardDaysPerWeek", "code": "out_of_range", "min": 0, "max": 7}'::jsonb, 'C-FO-56 minus one is out of range');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000032', '{"hardDaysPerWeek": 2.5, "targetSource": "manual"}') #> '{value,error}',
  '{"kind": "invalid", "field": "hardDaysPerWeek", "code": "not_integer"}'::jsonb, 'C-FO-56 2.5 is not an integer');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000033', '{"hardDaysPerWeek": "3", "targetSource": "manual"}') #> '{value,error}',
  '{"kind": "invalid", "field": "hardDaysPerWeek", "code": "required"}'::jsonb, 'C-FO-56 a string is not a number');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000034', '{"targetSource": "manual"}') #>> '{value,error,field}', 'hardDaysPerWeek',
  'C-FO-56 a missing day count is invalid');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000035', '{"hardDaysPerWeek": 3, "targetSource": "guess"}') #> '{value,error}',
  '{"kind": "invalid", "field": "targetSource", "code": "invalid"}'::jsonb, 'C-FO-56 an unknown target source is invalid');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000036', '{"hardDaysPerWeek": 3}') #> '{value,error}',
  '{"kind": "invalid", "field": "targetSource", "code": "required"}'::jsonb, 'C-FO-56 a missing target source is invalid');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000037', '{"hardDaysPerWeek": 3, "targetSource": 4}') #>> '{value,error,code}', 'required',
  'C-FO-56 a target source that is not text is invalid');
select is(tap.setp(:a, 'e3160000-0000-4000-8000-000000000038', null) #>> '{value,error,field}', 'hardDaysPerWeek', 'C-FO-56 a null input is invalid');
select is(tap.row_of(:a), '{"days": 3, "source": "manual", "revision": 7}'::jsonb, 'the refusals stored nothing and clamped nothing');
select is(tap.state($$ insert into public.food_plan_settings (client_id, hard_days_per_week, target_source, last_operation_id)
  values ('e3160000-0000-4000-8000-0000000000a2', 8, 'manual', gen_random_uuid()) $$), '23514', 'the database itself refuses eight hard days');
select is(tap.state($$ insert into public.food_plan_settings (client_id, hard_days_per_week, target_source, last_operation_id)
  values ('e3160000-0000-4000-8000-0000000000a2', 3, 'guess', gen_random_uuid()) $$), '23514', 'the database itself refuses an unknown target source');

-- Owner-only reads (T-010, T-013, T-017, T-018).
select is(tap.setp(:b, 'e3160000-0000-4000-8000-000000000040', '{"hardDaysPerWeek": 1, "targetSource": "manual", "clientId": "e3160000-0000-4000-8000-0000000000a1"}') #>> '{value,ok}',
  'true', 'another account saves her own settings (a clientId in the input is ignored)');
select is(tap.row_of(:a), '{"days": 3, "source": "manual", "revision": 7}'::jsonb, 'T-018 the other account''s save did not touch the owner''s row');
select is(tap.as_role('authenticated', :a, $$ select to_jsonb(count(*)) from public.food_plan_settings $$) #>> '{value}', '1', 'T-018 the owner reads only her own row');
select is(tap.as_role('authenticated', :b, $$ select to_jsonb(hard_days_per_week) from public.food_plan_settings $$) #>> '{value}', '1',
  'T-018 another account reads only her own row');
select is(tap.setp(:c4, 'e3160000-0000-4000-8000-000000000041', '{"hardDaysPerWeek": 4, "targetSource": "manual"}') #>> '{value,ok}', 'true',
  'control: a client who shares both categories saves her plan settings');
select is(tap.as_role('authenticated', :t, 'select to_jsonb(count(*)) from public.food_plan_settings') #>> '{value}', '0', 'T-017 the trainer of that client reads no row');
select is(tap.as_role('authenticated', :t2, 'select to_jsonb(count(*)) from public.food_plan_settings') #>> '{value}', '0', 'T-017 an unrelated trainer reads no row');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'public.food_plan_settings', 'INSERT, UPDATE, DELETE, TRUNCATE')), 'T-017 client roles hold no write grant');
select is((select count(*) from pg_policies where schemaname = 'public' and tablename = 'food_plan_settings'), 1::bigint,
  'T-017 the table has one policy, the owner select, with no trainer path');

-- Domain edge: no foreign key into or out of a strength table (T-017).
select ok(not exists (select 1 from pg_constraint c where c.contype = 'f' and (
    (c.conrelid = 'public.food_plan_settings'::regclass and c.confrelid::regclass::text <> 'identity_profiles' and c.confrelid::regclass::text <> 'public.identity_profiles')
    or c.confrelid = 'public.food_plan_settings'::regclass)),
  'T-017 the only foreign key of the table is to the owner''s profile and nothing points to it');
select ok(not exists (select 1 from pg_constraint c where c.contype = 'f' and c.conrelid = 'public.food_plan_settings'::regclass
    and c.confrelid::regclass::text like '%strength%'), 'T-017 no foreign key points into a strength table');

-- T-186 and the exposed surface (T-203, T-204).
select ok(exists (select 1 from pg_proc p where p.oid = 'public.food_set_plan_settings(uuid,jsonb)'::regprocedure and p.prosecdef
    and 'search_path=""' = any (coalesce(p.proconfig, '{}'))), 'T-186 the command is security definer with a fixed search path');
select ok(has_function_privilege('authenticated', 'public.food_set_plan_settings(uuid,jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.food_set_plan_settings(uuid,jsonb)', 'execute'),
  'T-203 the command is executable by authenticated and not by anon');

select * from finish();
rollback;
