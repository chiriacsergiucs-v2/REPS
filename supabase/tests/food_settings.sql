-- Food settings (Task 303, PT-600; PF-021 net carbohydrate setting; C-FO-40 food_set_settings; ADR-025, ADR-010):
-- migration 20261222030100. The owner reads only her own row and no client role writes the table directly; the same
-- operation id twice leaves one revision, a new id adds one; a non-boolean `netCarbsMode` is `invalid`; anon is
-- refused on table and function. T-010, T-013, T-017, T-018, T-020. Synthetic accounts only (FX-01, FX-04): c4 of the
-- trainer fixture shares both categories with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(30);

select tap.new_account('e3030000-0000-4000-8000-0000000000a1', 'settings-owner@example.test');
select tap.new_account('e3030000-0000-4000-8000-0000000000a2', 'settings-other@example.test');
select tap.new_account_without_consent('e3030000-0000-4000-8000-0000000000a3', 'settings-noconsent@example.test');
\set a  '''e3030000-0000-4000-8000-0000000000a1'''
\set b  '''e3030000-0000-4000-8000-0000000000a2'''
\set nc '''e3030000-0000-4000-8000-0000000000a3'''

create function tap.setf(p_sub uuid, p_op uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_set_settings(%L::uuid, %L::jsonb)', p_op, p_input));
$$;
create function tap.row_of(p_client uuid) returns jsonb language sql as $$
  select to_jsonb(s) - 'updated_at' - 'last_operation_id' from public.food_settings s where client_id = p_client $$;

-- Authorization first (T-013, T-020).
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.food_settings') ->> 'sqlstate', '42501', 'T-013 anon reads no settings row');
select is(tap.as_role('anon', null, $$ select public.food_set_settings(gen_random_uuid(), '{"netCarbsMode": true}'::jsonb) $$)
          ->> 'sqlstate', '42501', 'T-020 an anonymous save is refused');
select is(tap.setf(null, 'e3030000-0000-4000-8000-000000000001', '{"netCarbsMode": true}') #>> '{value,error,kind}',
  'unauthenticated', 'T-020 a save without a signed-in actor is refused');
select is(tap.setf(:nc, 'e3030000-0000-4000-8000-000000000002', '{"netCarbsMode": true}') #>> '{value,error,kind}',
  'consent_required', 'D-494 without a health consent the save answers consent_required');
select is((select count(*) from public.food_settings where client_id = 'e3030000-0000-4000-8000-0000000000a3'), 0::bigint,
  'D-494 the consent gate stored no row');
select is(tap.setf(:a, null, '{"netCarbsMode": true}') #> '{value,error}', '{"kind": "invalid", "field": "operationId", "code": "required"}'::jsonb,
  'a missing operation id is invalid');

-- The first save creates revision 1.
select is(tap.setf(:a, 'e3030000-0000-4000-8000-000000000010', '{"netCarbsMode": true}') #> '{value,value}',
  '{"clientId": "e3030000-0000-4000-8000-0000000000a1", "netCarbsMode": true, "revision": 1}'::jsonb,
  'C-FO-40 the first save stores revision 1 with the switch on');
select is(tap.row_of(:a), '{"client_id": "e3030000-0000-4000-8000-0000000000a1", "net_carbs_mode": true, "revision": 1}'::jsonb,
  'C-FO-40 the row holds the switch and revision 1');

-- Same operation id: one revision (T-020).
select is(tap.setf(:a, 'e3030000-0000-4000-8000-000000000010', '{"netCarbsMode": true}') #> '{value,value,revision}', '1'::jsonb,
  'T-020 the same operation id returns the first result');
select is((tap.row_of(:a) ->> 'revision')::int, 1, 'T-020 the repeat left one revision');
select is(tap.setf(:a, 'e3030000-0000-4000-8000-000000000010', '{"netCarbsMode": false}') #>> '{value,error,kind}',
  'operation_conflict', 'T-020 a changed payload under the same id is operation_conflict');
select is(tap.row_of(:a) ->> 'net_carbs_mode', 'true', 'T-020 the conflict changed nothing');

-- A new operation id adds one revision, also when the value is the same.
select is(tap.setf(:a, 'e3030000-0000-4000-8000-000000000011', '{"netCarbsMode": false}') #> '{value,value}',
  '{"clientId": "e3030000-0000-4000-8000-0000000000a1", "netCarbsMode": false, "revision": 2}'::jsonb,
  'C-FO-40 a new id with the switch off stores revision 2');
select is(tap.setf(:a, 'e3030000-0000-4000-8000-000000000012', '{"netCarbsMode": false}') #>> '{value,value,revision}', '3',
  'C-FO-40 a new id with the same value adds one more revision');
select is((select count(*) from public.food_settings where client_id = 'e3030000-0000-4000-8000-0000000000a1'), 1::bigint,
  'C-FO-40 the client has one row');

-- A non-boolean netCarbsMode is invalid and stores nothing (ADR-012).
select is(tap.setf(:a, 'e3030000-0000-4000-8000-000000000020', '{"netCarbsMode": "true"}') #> '{value,error}',
  '{"kind": "invalid", "field": "netCarbsMode", "code": "required"}'::jsonb, 'C-FO-40 a string is invalid');
select is(tap.setf(:a, 'e3030000-0000-4000-8000-000000000021', '{"netCarbsMode": 1}') #>> '{value,error,field}', 'netCarbsMode',
  'C-FO-40 a number is invalid');
select is(tap.setf(:a, 'e3030000-0000-4000-8000-000000000022', '{"netCarbsMode": null}') #>> '{value,error,kind}', 'invalid',
  'C-FO-40 a null is invalid');
select is(tap.setf(:a, 'e3030000-0000-4000-8000-000000000023', '{}') #>> '{value,error,kind}', 'invalid', 'C-FO-40 a missing key is invalid');
select is(tap.setf(:a, 'e3030000-0000-4000-8000-000000000024', null) #>> '{value,error,kind}', 'invalid', 'C-FO-40 a null input is invalid');
select is((tap.row_of(:a) ->> 'revision')::int, 3, 'C-FO-40 the refusals stored no revision');

-- The actor is the session, never a parameter.
select is(tap.setf(:b, 'e3030000-0000-4000-8000-000000000030', '{"netCarbsMode": true, "clientId": "e3030000-0000-4000-8000-0000000000a1"}')
          #>> '{value,value,clientId}', 'e3030000-0000-4000-8000-0000000000a2', 'C-FO-40 a clientId in the input is ignored');
select is(tap.row_of(:a) ->> 'net_carbs_mode', 'false', 'T-018 the other account''s save did not touch the owner''s row');

-- Reads are owner-only (T-010, T-013, T-017, T-018).
select is(tap.as_role('authenticated', :a, 'select to_jsonb(count(*)) from public.food_settings') #>> '{value}', '1', 'T-018 the owner reads her own row');
select is(tap.as_role('authenticated', :b, $$ select to_jsonb(net_carbs_mode) from public.food_settings $$) #>> '{value}', 'true',
  'T-018 another account reads only her own row');
select is(tap.setf(:c4, 'e3030000-0000-4000-8000-000000000031', '{"netCarbsMode": true}') #>> '{value,ok}', 'true',
  'control: a client who shares both categories saves her setting');
select is(tap.as_role('authenticated', :t, 'select to_jsonb(count(*)) from public.food_settings') #>> '{value}', '0',
  'T-010 the trainer of that client reads no settings row');
select is(tap.as_role('authenticated', :t2, 'select to_jsonb(count(*)) from public.food_settings') #>> '{value}', '0',
  'T-013 an unrelated trainer reads no settings row');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'public.food_settings', 'INSERT, UPDATE, DELETE, TRUNCATE')),
  'T-017 client roles hold no write grant on food_settings');
select is(tap.as_role('authenticated', :a, $$ with u as (update public.food_settings set net_carbs_mode = true returning 1)
  select to_jsonb(count(*)) from u $$) ->> 'sqlstate', '42501', 'T-017 a direct update is refused');

select * from finish();
rollback;
