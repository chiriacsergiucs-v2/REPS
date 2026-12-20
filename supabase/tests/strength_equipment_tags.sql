-- Equipment tags of places and exercises (Task 768, PF-119; strength_set_location_equipment,
-- strength_set_exercise_equipment, `equipment_needed` in strength_my_exercises; Question 65): migration 20261231050100.
-- The owner sets and reads back the tags of an own place and of an own exercise; another client and a trainer read none
-- and cannot write (T-010, T-013); a tag with spaces or capitals is stored trimmed and lower-case and de-duplicated, an
-- empty or non-string tag is `invalid` tags; a stale base revision answers `stale_revision`; a place or exercise of
-- another client is `not_found`; a retry with the same operation id returns the first answer. Synthetic accounts only
-- (FX-01, FX-04): c4 of the trainer fixture shares both categories with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(56);

select tap.new_account('e7680000-0000-4000-8000-0000000000a1', 'tags-owner@example.test');
select tap.new_account('e7680000-0000-4000-8000-0000000000a2', 'tags-other@example.test');
select tap.new_account_without_consent('e7680000-0000-4000-8000-0000000000a3', 'tags-noconsent@example.test');
\set a  '''e7680000-0000-4000-8000-0000000000a1'''
\set b  '''e7680000-0000-4000-8000-0000000000a2'''
\set nc '''e7680000-0000-4000-8000-0000000000a3'''

-- Places and exercises: la = a's place, lb = b's place, lc = c4's place; ea, eb, ec the same for exercises. The
-- exercise of c4 has no set, so the trainer's read of names through readable sets (D-433) does not reach it.
insert into public.strength_locations (id, client_id, name, name_key) values
  ('e7680000-0000-4000-8000-0000000000e1', 'e7680000-0000-4000-8000-0000000000a1', 'Sala', 'sala'),
  ('e7680000-0000-4000-8000-0000000000e2', 'e7680000-0000-4000-8000-0000000000a2', 'Sala', 'sala'),
  ('e7680000-0000-4000-8000-0000000000e3', '7e000000-0000-4000-8000-0000000000c4', 'Sala', 'sala');
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('e7680000-0000-4000-8000-0000000000f1', 'e7680000-0000-4000-8000-0000000000a1', 'Tractiuni', 'tractiuni'),
  ('e7680000-0000-4000-8000-0000000000f2', 'e7680000-0000-4000-8000-0000000000a2', 'Tractiuni', 'tractiuni'),
  ('e7680000-0000-4000-8000-0000000000f3', '7e000000-0000-4000-8000-0000000000c4', 'Tractiuni', 'tractiuni');

create function tap.setl(p_sub uuid, p_op uuid, p_loc uuid, p_base int, p_tags jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.strength_set_location_equipment(%L::uuid, %L::uuid, %L::int, %L::jsonb)',
    p_op, p_loc, p_base, p_tags));
$$;
create function tap.sete(p_sub uuid, p_op uuid, p_ex uuid, p_base int, p_tags jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.strength_set_exercise_equipment(%L::uuid, %L::uuid, %L::int, %L::jsonb)',
    p_op, p_ex, p_base, p_tags));
$$;
create function tap.ltags(p_id uuid) returns jsonb language sql as $$
  select jsonb_build_array(to_jsonb(equipment_tags), revision) from public.strength_locations where id = p_id $$;
create function tap.etags(p_id uuid) returns jsonb language sql as $$
  select jsonb_build_array(to_jsonb(equipment_needed), revision) from public.strength_exercises where id = p_id $$;

-- Authorization first (T-013, T-020).
select is(tap.as_role('anon', null, $$ select public.strength_set_location_equipment(gen_random_uuid(), gen_random_uuid(), 1, '[]'::jsonb) $$)
          ->> 'sqlstate', '42501', 'T-020 an anonymous place write is refused');
select is(tap.as_role('anon', null, $$ select public.strength_set_exercise_equipment(gen_random_uuid(), gen_random_uuid(), 1, '[]'::jsonb) $$)
          ->> 'sqlstate', '42501', 'T-020 an anonymous exercise write is refused');
select is(tap.setl(null, 'e7680000-0000-4000-8000-000000000001', 'e7680000-0000-4000-8000-0000000000e1', 1, '["bar"]') #>> '{value,error,kind}',
  'unauthenticated', 'T-020 a place write without a signed-in actor is refused');
select is(tap.sete(null, 'e7680000-0000-4000-8000-000000000002', 'e7680000-0000-4000-8000-0000000000f1', 1, '["bar"]') #>> '{value,error,kind}',
  'unauthenticated', 'T-020 an exercise write without a signed-in actor is refused');
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.strength_my_exercises') ->> 'sqlstate', '42501',
  'T-013 anon reads no exercise list');
select is(tap.setl(:nc, 'e7680000-0000-4000-8000-000000000003', 'e7680000-0000-4000-8000-0000000000e1', 1, '["bar"]') #>> '{value,error,kind}',
  'consent_required', 'D-494 without a health consent a place write answers consent_required');
select is(tap.setl(:a, null, 'e7680000-0000-4000-8000-0000000000e1', 1, '["bar"]') #> '{value,error}',
  '{"kind": "invalid", "field": "operationId", "code": "required"}'::jsonb, 'a missing operation id is invalid');
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000004', 'e7680000-0000-4000-8000-0000000000e1', null, '["bar"]') #> '{value,error}',
  '{"kind": "invalid", "field": "baseRevision", "code": "required"}'::jsonb, 'a missing base revision is invalid');

-- The owner sets and reads back the tags of a place; the list is trimmed, lower-case, de-duplicated, in first-typed order.
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000010', 'e7680000-0000-4000-8000-0000000000e1', 1, '["  Bar ", "GANTERE", "bar", "Gantere", "Banca"]')
          #> '{value,value}', '{"id": "e7680000-0000-4000-8000-0000000000e1", "name": "Sala", "revision": 2, "equipmentTags": ["bar", "gantere", "banca"]}'::jsonb,
  'the answer holds the normalized tags at revision 2');
select is(tap.ltags('e7680000-0000-4000-8000-0000000000e1'), '[["bar", "gantere", "banca"], 2]'::jsonb,
  'the owner reads back the tags of the place');
select is(tap.as_role('authenticated', :a, $$ select to_jsonb(equipment_tags) from public.strength_locations where id = 'e7680000-0000-4000-8000-0000000000e1' $$) #> '{value}',
  '["bar", "gantere", "banca"]'::jsonb, 'the owner reads the tags through the API');
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000011', 'e7680000-0000-4000-8000-0000000000e1', 2, '["Kettlebell", "  KETTLEBELL "]') #>> '{value,value,equipmentTags}',
  '["kettlebell"]', 'an upper-case tag is lower-cased and de-duplicated against its trimmed copy');
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000012', 'e7680000-0000-4000-8000-0000000000e1', 3, '[]') #>> '{value,value,equipmentTags}', '[]',
  'an empty list clears the tags');
select is(tap.ltags('e7680000-0000-4000-8000-0000000000e1'), '[[], 4]'::jsonb, 'the clear is stored at revision 4');

-- Retry and conflict (T-020).
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000010', 'e7680000-0000-4000-8000-0000000000e1', 1, '["  Bar ", "GANTERE", "bar", "Gantere", "Banca"]')
          #>> '{value,value,revision}', '2', 'T-020 the same operation id returns the first answer');
select is(tap.ltags('e7680000-0000-4000-8000-0000000000e1'), '[[], 4]'::jsonb, 'T-020 the replay changed nothing');
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000010', 'e7680000-0000-4000-8000-0000000000e1', 1, '["alt"]') #>> '{value,error,kind}',
  'operation_conflict', 'T-020 the same id with other tags is operation_conflict');

-- Stale base revision.
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000013', 'e7680000-0000-4000-8000-0000000000e1', 2, '["bar"]') #> '{value,error}',
  '{"kind": "stale_revision", "currentRevision": 4, "current": {"id": "e7680000-0000-4000-8000-0000000000e1", "name": "Sala", "revision": 4, "equipmentTags": []}}'::jsonb,
  'a stale base revision answers stale_revision with the current place and tags');
select is(tap.ltags('e7680000-0000-4000-8000-0000000000e1'), '[[], 4]'::jsonb, 'the stale write stored nothing');

-- Invalid tags store nothing.
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000020', 'e7680000-0000-4000-8000-0000000000e1', 4, '["bar", ""]') #> '{value,error}',
  '{"kind": "invalid", "field": "tags", "code": "invalid"}'::jsonb, 'an empty tag is invalid');
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000021', 'e7680000-0000-4000-8000-0000000000e1', 4, '["bar", "   "]') #>> '{value,error,field}',
  'tags', 'a whitespace tag is invalid');
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000022', 'e7680000-0000-4000-8000-0000000000e1', 4, '["bar", 5]') #>> '{value,error,field}',
  'tags', 'a non-string tag is invalid');
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000023', 'e7680000-0000-4000-8000-0000000000e1', 4, '["bar", null]') #>> '{value,error,field}',
  'tags', 'a null tag is invalid');
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000024', 'e7680000-0000-4000-8000-0000000000e1', 4, '"bar"') #>> '{value,error,field}',
  'tags', 'tags that are not a list are invalid');
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000025', 'e7680000-0000-4000-8000-0000000000e1', 4, null) #>> '{value,error,field}',
  'tags', 'a null list is invalid');
select is(tap.ltags('e7680000-0000-4000-8000-0000000000e1'), '[[], 4]'::jsonb, 'the invalid writes stored nothing and added no revision');

-- A place of another client and a missing place are not_found; nothing changes.
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000030', 'e7680000-0000-4000-8000-0000000000e2', 1, '["bar"]') #> '{value,error}',
  '{"kind": "not_found"}'::jsonb, 'T-018 a place of another client is not_found');
select is(tap.setl(:a, 'e7680000-0000-4000-8000-000000000031', 'e7680000-0000-4000-8000-0000000000ff', 1, '["bar"]') #> '{value,error}',
  '{"kind": "not_found"}'::jsonb, 'a missing place is not_found, the same answer');
select is(tap.ltags('e7680000-0000-4000-8000-0000000000e2'), '[[], 1]'::jsonb, 'T-018 the other client''s place is unchanged');
select is(tap.setl(:t, 'e7680000-0000-4000-8000-000000000032', 'e7680000-0000-4000-8000-0000000000e3', 1, '["bar"]') #> '{value,error}',
  '{"kind": "not_found"}'::jsonb, 'T-010 the trainer cannot write the tags of a client''s place');
select is(tap.ltags('e7680000-0000-4000-8000-0000000000e3'), '[[], 1]'::jsonb, 'T-010 the client''s place is unchanged by the trainer');

-- Exercises.
select is(tap.sete(:a, 'e7680000-0000-4000-8000-000000000040', 'e7680000-0000-4000-8000-0000000000f1', 1, '[" Bara fixa ", "BARA FIXA", "Inele"]')
          #> '{value,value}', '{"id": "e7680000-0000-4000-8000-0000000000f1", "name": "Tractiuni", "revision": 2, "equipmentNeeded": ["bara fixa", "inele"]}'::jsonb,
  'the exercise answer holds the normalized tags at revision 2');
select is(tap.etags('e7680000-0000-4000-8000-0000000000f1'), '[["bara fixa", "inele"], 2]'::jsonb, 'the owner reads back the needed equipment');
select is(tap.as_role('authenticated', :a, $$ select to_jsonb(equipment_needed) from public.strength_my_exercises
  where id = 'e7680000-0000-4000-8000-0000000000f1' $$) #> '{value}', '["bara fixa", "inele"]'::jsonb,
  'strength_my_exercises returns equipment_needed');
select is(tap.as_role('authenticated', :a, 'select to_jsonb(count(*)) from public.strength_my_exercises') #>> '{value}', '1',
  'strength_my_exercises lists only the caller''s exercises');
select is(tap.sete(:a, 'e7680000-0000-4000-8000-000000000040', 'e7680000-0000-4000-8000-0000000000f1', 1, '[" Bara fixa ", "BARA FIXA", "Inele"]')
          #>> '{value,value,revision}', '2', 'T-020 the same operation id returns the first answer');
select is(tap.etags('e7680000-0000-4000-8000-0000000000f1'), '[["bara fixa", "inele"], 2]'::jsonb, 'T-020 the replay changed nothing');
select is(tap.sete(:a, 'e7680000-0000-4000-8000-000000000040', 'e7680000-0000-4000-8000-0000000000f1', 1, '["alt"]') #>> '{value,error,kind}',
  'operation_conflict', 'T-020 another body under the same id is operation_conflict');
select is(tap.sete(:a, 'e7680000-0000-4000-8000-000000000041', 'e7680000-0000-4000-8000-0000000000f1', 1, '["alt"]') #> '{value,error}',
  '{"kind": "stale_revision", "currentRevision": 2, "current": {"id": "e7680000-0000-4000-8000-0000000000f1", "name": "Tractiuni", "revision": 2, "equipmentNeeded": ["bara fixa", "inele"]}}'::jsonb,
  'a stale base revision answers stale_revision with the current exercise and tags');
select is(tap.sete(:a, 'e7680000-0000-4000-8000-000000000042', 'e7680000-0000-4000-8000-0000000000f1', 2, '["bar", ""]') #> '{value,error}',
  '{"kind": "invalid", "field": "tags", "code": "invalid"}'::jsonb, 'an empty tag on an exercise is invalid');
select is(tap.sete(:a, 'e7680000-0000-4000-8000-000000000043', 'e7680000-0000-4000-8000-0000000000f1', 2, '[1]') #>> '{value,error,field}', 'tags',
  'a non-string tag on an exercise is invalid');
select is(tap.etags('e7680000-0000-4000-8000-0000000000f1'), '[["bara fixa", "inele"], 2]'::jsonb, 'the invalid exercise writes stored nothing');
select is(tap.sete(:a, 'e7680000-0000-4000-8000-000000000044', 'e7680000-0000-4000-8000-0000000000f2', 1, '["bar"]') #> '{value,error}',
  '{"kind": "not_found"}'::jsonb, 'T-018 an exercise of another client is not_found');
select is(tap.sete(:a, 'e7680000-0000-4000-8000-000000000045', 'e7680000-0000-4000-8000-0000000000ff', 1, '["bar"]') #> '{value,error}',
  '{"kind": "not_found"}'::jsonb, 'a missing exercise is not_found');
select is(tap.etags('e7680000-0000-4000-8000-0000000000f2'), '[[], 1]'::jsonb, 'T-018 the other client''s exercise is unchanged');
select is(tap.sete(:t, 'e7680000-0000-4000-8000-000000000046', 'e7680000-0000-4000-8000-0000000000f3', 1, '["bar"]') #> '{value,error}',
  '{"kind": "not_found"}'::jsonb, 'T-010 the trainer cannot write the equipment of a client''s exercise');
select is(tap.etags('e7680000-0000-4000-8000-0000000000f3'), '[[], 1]'::jsonb, 'T-010 the client''s exercise is unchanged by the trainer');

-- Reads of other accounts (T-010, T-013).
select is(tap.as_role('authenticated', :b, $$ select to_jsonb(count(*)) from public.strength_locations where equipment_tags <> '{}' $$) #>> '{value}', '0',
  'T-018 another client reads none of the owner''s tagged places');
select is(tap.as_role('authenticated', :b, $$ select to_jsonb(count(*)) from public.strength_my_exercises where equipment_needed <> '{}' $$) #>> '{value}', '0',
  'T-018 another client reads none of the owner''s needed equipment');
select is(tap.setl(:c4, 'e7680000-0000-4000-8000-000000000050', 'e7680000-0000-4000-8000-0000000000e3', 1, '["Bara"]') #>> '{value,value,equipmentTags}', '["bara"]',
  'control: the client who shares both categories tags her own place');
select is(tap.as_role('authenticated', :t, 'select to_jsonb(count(*)) from public.strength_locations') #>> '{value}', '0',
  'T-010 the trainer reads no place, tagged or not');
select is(tap.as_role('authenticated', :t, $$ select to_jsonb(count(*)) from public.strength_exercises where id = 'e7680000-0000-4000-8000-0000000000f3' $$) #>> '{value}', '0',
  'T-010 the trainer reads no exercise of the client that no readable set uses');
select is(tap.as_role('authenticated', :t2, 'select to_jsonb(count(*)) from public.strength_locations') #>> '{value}', '0',
  'T-013 an unrelated trainer reads no place');

-- T-186: the helper and both commands set a fixed search path; only authenticated executes the commands.
select ok(not exists (select 1 from pg_proc p where p.oid in ('public.strength_set_location_equipment(uuid,uuid,integer,jsonb)'::regprocedure,
    'public.strength_set_exercise_equipment(uuid,uuid,integer,jsonb)'::regprocedure, 'private.strength_equipment_tags(jsonb)'::regprocedure)
    and not ('search_path=""' = any (coalesce(p.proconfig, '{}')))), 'T-186 the two commands and the tag normalizer set a fixed search path');
select ok(has_function_privilege('authenticated', 'public.strength_set_location_equipment(uuid,uuid,integer,jsonb)', 'execute')
      and has_function_privilege('authenticated', 'public.strength_set_exercise_equipment(uuid,uuid,integer,jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.strength_set_location_equipment(uuid,uuid,integer,jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.strength_set_exercise_equipment(uuid,uuid,integer,jsonb)', 'execute'),
  'the commands are executable by authenticated and not by anon');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_function_privilege(r, 'private.strength_equipment_tags(jsonb)', 'execute')), 'API roles cannot execute the private tag normalizer');

select * from finish();
rollback;
