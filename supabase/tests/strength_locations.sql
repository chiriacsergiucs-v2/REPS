-- Training places and equipment per place (Task 292, PT-544; PF-119; C-ST-19 strength_save_equipment with `locationId`,
-- strength_create_location; Question 65): migration 20261222040400. A client creates and reads own locations and an
-- existing name key returns the existing one; another client and a trainer read none (T-010, T-013); existing equipment
-- rows keep a null location and save and read as before (T-204); a located profile has its own revision; a location
-- of another client is `invalid` locationId `not_found`; owning columns are indexed (T-199); T-017 and T-018 hold for
-- the new table. Synthetic accounts only (FX-01, FX-04): c4 of the trainer fixture shares both categories with T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(57);

select tap.new_account('e2920000-0000-4000-8000-0000000000a1', 'place-owner@example.test');
select tap.new_account('e2920000-0000-4000-8000-0000000000a2', 'place-other@example.test');
select tap.new_account_without_consent('e2920000-0000-4000-8000-0000000000a3', 'place-noconsent@example.test');
\set a  '''e2920000-0000-4000-8000-0000000000a1'''
\set b  '''e2920000-0000-4000-8000-0000000000a2'''
\set nc '''e2920000-0000-4000-8000-0000000000a3'''

create function tap.mkloc(p_sub uuid, p_op uuid, p_name text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.strength_create_location(%L::uuid, %L)', p_op, p_name));
$$;
create function tap.saveq(p_sub uuid, p_op uuid, p_base int, p_eq jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.strength_save_equipment(%L::uuid, %L::int, %L::jsonb)', p_op, p_base, p_eq));
$$;
create function tap.eq(p_extra jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select '{"unit": "kg", "barMass": "20", "collarsCounted": false, "platePairs": [{"mass": "5", "pairs": 1}]}'::jsonb || p_extra $$;
create function tap.locs_of(p_client uuid) returns bigint language sql as $$
  select count(*) from public.strength_locations where client_id = p_client $$;
create function tap.leads(p_table regclass, p_col text) returns boolean language sql as $$
  select exists (select 1 from pg_index i where i.indrelid = p_table and i.indkey[0] =
    (select attnum from pg_attribute where attrelid = p_table and attname = p_col)) $$;

-- Authorization first (T-013, T-020).
select is(tap.as_role('anon', null, $$ select public.strength_create_location(gen_random_uuid(), 'Sala') $$) ->> 'sqlstate', '42501',
  'T-020 an anonymous create is refused');
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.strength_locations') ->> 'sqlstate', '42501',
  'T-013 anon reads no location');
select is(tap.mkloc(null, 'e2920000-0000-4000-8000-000000000001', 'Sala') #>> '{value,error,kind}', 'unauthenticated',
  'T-020 a create without a signed-in actor is refused');
select is(tap.mkloc(:nc, 'e2920000-0000-4000-8000-000000000002', 'Sala') #>> '{value,error,kind}', 'consent_required',
  'D-494 without a health consent the create answers consent_required');
select is(tap.locs_of('e2920000-0000-4000-8000-0000000000a3'), 0::bigint, 'D-494 the consent gate stored no location');
select is(tap.mkloc(:a, null, 'Sala') #> '{value,error}', '{"kind": "invalid", "field": "operationId", "code": "required"}'::jsonb,
  'a missing operation id is invalid');

-- Create and read.
select is(tap.mkloc(:a, 'e2920000-0000-4000-8000-000000000010', '  Sala Mare  ') #> '{value,value,created}', 'true'::jsonb,
  'C-ST-19 a client creates a location');
select is((select jsonb_build_object('name', name, 'key', name_key, 'revision', revision) from public.strength_locations
           where client_id = :a), '{"name": "Sala Mare", "key": "sala mare", "revision": 1}'::jsonb,
  'C-ST-19 the name is stored trimmed with a lower-case key at revision 1');
select is(tap.mkloc(:a, 'e2920000-0000-4000-8000-000000000010', '  Sala Mare  ') #>> '{value,value,location,name}', 'Sala Mare',
  'T-020 the same operation id returns the first result');
select is(tap.locs_of('e2920000-0000-4000-8000-0000000000a1'), 1::bigint, 'T-020 the replay stored no second location');
select is(tap.mkloc(:a, 'e2920000-0000-4000-8000-000000000010', 'Alta sala') #>> '{value,error,kind}', 'operation_conflict',
  'T-020 the same id with another name is operation_conflict');
create temp table existing as select (tap.mkloc(:a, 'e2920000-0000-4000-8000-000000000011', ' SALA mare') #> '{value,value}') as v;
select is((select v ->> 'created' from existing), 'false', 'C-ST-19 an existing name key returns the existing location, not a new one');
select is((select v #>> '{location,id}' from existing), (select id::text from public.strength_locations where client_id = :a),
  'C-ST-19 the answer names the existing location');
select is(tap.locs_of('e2920000-0000-4000-8000-0000000000a1'), 1::bigint, 'C-ST-19 still one location');
select is(tap.mkloc(:a, 'e2920000-0000-4000-8000-000000000012', '   ') #> '{value,error}', '{"kind": "invalid", "field": "name", "code": "required"}'::jsonb,
  'C-ST-19 a blank name is invalid');
select is(tap.mkloc(:a, 'e2920000-0000-4000-8000-000000000013', null) #>> '{value,error,code}', 'required', 'C-ST-19 a null name is invalid');
select is(tap.mkloc(:a, 'e2920000-0000-4000-8000-000000000014', 'Acasa') #>> '{value,value,created}', 'true', 'C-ST-19 a second place is created');
select is(tap.mkloc(:b, 'e2920000-0000-4000-8000-000000000015', 'Sala Mare') #>> '{value,value,created}', 'true',
  'T-018 another client creates the same name as her own place');

-- Reads are owner-only (T-010, T-013, T-017, T-018).
select is(tap.as_role('authenticated', :a, 'select to_jsonb(count(*)) from public.strength_locations') #>> '{value}', '2', 'T-018 the owner reads her two places');
select is(tap.as_role('authenticated', :b, 'select to_jsonb(count(*)) from public.strength_locations') #>> '{value}', '1', 'T-018 another client reads only her own place');
select is(tap.mkloc(:c4, 'e2920000-0000-4000-8000-000000000016', 'Sala client') #>> '{value,ok}', 'true',
  'control: a client who shares both categories creates a place');
select is(tap.as_role('authenticated', :t, 'select to_jsonb(count(*)) from public.strength_locations') #>> '{value}', '0',
  'T-010 the trainer of that client reads no place');
select is(tap.as_role('authenticated', :t2, 'select to_jsonb(count(*)) from public.strength_locations') #>> '{value}', '0',
  'T-013 an unrelated trainer reads no place');
select ok((select relrowsecurity from pg_class where oid = 'public.strength_locations'::regclass), 'T-017 row-level security is enabled on strength_locations');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'public.strength_locations', 'INSERT, UPDATE, DELETE, TRUNCATE')),
  'T-017 client roles hold no write grant on strength_locations');
select is(tap.as_role('authenticated', :a, $$ insert into public.strength_locations (client_id, name, name_key)
  values (auth.uid(), 'Direct', 'direct') returning 1 $$) ->> 'sqlstate', '42501', 'T-017 a direct insert is refused');
select is((select count(*) from pg_policies where schemaname = 'public' and tablename = 'strength_locations'), 1::bigint,
  'T-017 the table has one policy, the owner select (no trainer policy)');

-- T-204: equipment saved as before has a null location.
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000020', 0, tap.eq()) #> '{value,value}',
  '{"unit": "kg", "barMass": "20", "collarsCounted": false, "collarMass": null, "platePairs": [{"mass": "5", "pairs": 1}], "revision": 1, "locationId": null}'::jsonb,
  'T-204 a payload without locationId saves the profile with no location at revision 1');
select is((select count(*) from public.strength_equipment where client_id = :a and location_id is null), 1::bigint,
  'T-204 the stored profile has a null location');
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000021', 1, tap.eq('{"barMass": "15", "locationId": null}')) #>> '{value,value,revision}', '2',
  'T-204 an explicit null locationId addresses the same profile (revision 2)');
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000022', 2, tap.eq('{"barMass": "17.5"}')) #>> '{value,value,revision}', '3',
  'T-204 an older payload updates it again (revision 3)');
select is((select count(*) from public.strength_equipment where client_id = :a), 1::bigint, 'T-204 no second profile appeared');

-- A located profile has its own revision.
create temp table placed as select id from public.strength_locations where client_id = :a and name_key = 'sala mare';
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000023', 0, tap.eq(jsonb_build_object('locationId', (select id from placed))))
          #>> '{value,value,revision}', '1', 'C-ST-19 the profile of a place starts at revision 1 whatever the other profile holds');
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000023', 0, tap.eq(jsonb_build_object('locationId', (select id from placed))))
          #>> '{value,value,locationId}', (select id::text from placed), 'T-020 the retry answers the first result with the place');
select is((select count(*) from public.strength_equipment where client_id = :a), 2::bigint, 'C-ST-19 two profiles are stored: with and without a place');
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000024', 0, tap.eq(jsonb_build_object('locationId', (select id from placed))))
          #> '{value,error,kind}', '"stale_revision"'::jsonb, 'C-ST-19 base 0 on an existing placed profile is stale_revision');
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000025', 0, tap.eq(jsonb_build_object('locationId', (select id from placed))))
          #>> '{value,error,currentRevision}', '1', 'C-ST-19 the stale answer carries the placed profile''s revision, not the other one''s');
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000026', 1, tap.eq(jsonb_build_object('locationId', (select id from placed), 'barMass', '25')))
          #>> '{value,value,revision}', '2', 'C-ST-19 the placed profile updates on its own revision (the other holds 3)');
select is((select revision from public.strength_equipment where client_id = :a and location_id is null), 3,
  'C-ST-19 the profile with no place was not touched');
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000027', 0, tap.eq(jsonb_build_object('locationId',
  (select id from public.strength_locations where client_id = :a and name_key = 'acasa')))) #>> '{value,value,revision}', '1',
  'C-ST-19 a second place has its own profile at revision 1');

-- A location of another client, a missing one and a malformed one.
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000030', 0, tap.eq(jsonb_build_object('locationId',
  (select id from public.strength_locations where client_id = :b)))) #> '{value,error}',
  '{"kind": "invalid", "field": "locationId", "code": "not_found"}'::jsonb, 'C-ST-19 a location of another client is invalid not_found');
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000031', 0, tap.eq('{"locationId": "e2920000-0000-4000-8000-0000000000ff"}'))
          #> '{value,error}', '{"kind": "invalid", "field": "locationId", "code": "not_found"}'::jsonb, 'C-ST-19 a missing location is invalid not_found');
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000032', 0, tap.eq('{"locationId": "not-a-uuid"}')) #> '{value,error}',
  '{"kind": "invalid", "field": "locationId", "code": "invalid"}'::jsonb, 'C-ST-19 a malformed location id is invalid');
select is(tap.saveq(:a, 'e2920000-0000-4000-8000-000000000033', 0, tap.eq('{"locationId": 5}')) #>> '{value,error,code}', 'invalid',
  'C-ST-19 a location id that is not text is invalid');
select is((select count(*) from public.strength_equipment where client_id = :a), 3::bigint, 'C-ST-19 the refusals stored no profile');
select is((select count(*) from public.strength_equipment where client_id = :b), 0::bigint, 'T-018 nothing was stored for the other client');

-- Profiles of places are owner-only too (T-010, T-013).
select is(tap.as_role('authenticated', :a, 'select to_jsonb(count(*)) from public.strength_equipment') #>> '{value}', '3', 'T-018 the owner reads her three profiles');
select is(tap.as_role('authenticated', :t, 'select to_jsonb(count(*)) from public.strength_equipment') #>> '{value}', '0', 'T-010 the trainer reads no profile');

-- Exercises: equipment_needed is empty by default and holds no null member.
select is((select equipment_needed from public.strength_exercises where client_id = :c4 limit 1), '{}'::text[],
  'T-204 an existing exercise reads an empty equipment_needed');
select is((select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'strength_exercises'
  and column_name = 'equipment_needed' and is_nullable = 'NO'), 1::bigint, 'equipment_needed is not nullable');
select is((select jsonb_build_object('t', has_function_privilege('authenticated', 'public.strength_create_location(uuid,text)', 'execute'),
  'a', has_function_privilege('anon', 'public.strength_create_location(uuid,text)', 'execute'))),
  '{"t": true, "a": false}'::jsonb, 'strength_create_location is executable by authenticated and not by anon');

-- T-186 and T-199.
select ok(not exists (select 1 from pg_proc p where p.oid in ('public.strength_create_location(uuid,text)'::regprocedure,
    'public.strength_save_equipment(uuid,integer,jsonb)'::regprocedure) and not ('search_path=""' = any (coalesce(p.proconfig, '{}')))),
  'T-186 the two commands set a fixed search path');
select ok(tap.leads('public.strength_locations', 'client_id') and tap.leads('public.strength_equipment', 'client_id'),
  'T-199 the owning column leads an index of the places and of the equipment profiles');
select ok(exists (select 1 from pg_indexes where indexname = 'strength_equipment_client_location'
  and indexdef like '%(client_id, location_id)%'), 'T-199 the profile of a place has its client-first index');
select ok(exists (select 1 from pg_indexes where indexname = 'strength_equipment_client_no_location'
  and indexdef like '%(client_id)%'), 'T-199 the profile with no place has its client index');

-- The unit alone (setup wizard): no bar and no plates; a bar without plates is still refused.
select tap.new_account('e2920000-0000-4000-8000-0000000000c9', 'unit-only@example.test');
select is(tap.saveq('e2920000-0000-4000-8000-0000000000c9', gen_random_uuid(), 0,
  '{"unit": "lb", "barMass": null, "collarsCounted": false, "collarMass": null, "platePairs": []}')
  #>> '{value,value,unit}', 'lb', 'a unit without equipment is saved');
select is(tap.saveq('e2920000-0000-4000-8000-0000000000c9', gen_random_uuid(), 1,
  '{"unit": "lb", "barMass": "45", "collarsCounted": false, "collarMass": null, "platePairs": []}')
  #>> '{value,error,field}', 'platePairs', 'a bar still needs plates');

select * from finish();
rollback;
