-- Weekly client tags (Task 341, PT-638, PF-131; coaching_set_week_tag, coaching_clear_week_tag; ADR-009, BR-023):
-- migration 20261222050200. Set and clear by the trainer of an accepted relationship with a shared grant; a withdrawn
-- grant stops the read and the write at once; denied and missing answer the same (T-187); a non-Monday week is
-- refused; the same operation id stores one row; the read by relationship uses the primary-key index (T-199).
-- Synthetic accounts only (FX-01, FX-02, FX-04): trainer T and relationships r2 (workouts shared), r3 (nutrition shared)
-- and r4 (both) of the trainer fixture; C1 has only a pending invitation.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(54);

create function tap.settag(p_sub uuid, p_op uuid, p_rel uuid, p_week text, p_tag text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_set_week_tag(%L::uuid, %L::uuid, %L::date, %L)', p_op, p_rel, p_week, p_tag));
$$;
create function tap.cleartag(p_sub uuid, p_op uuid, p_rel uuid, p_week text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_clear_week_tag(%L::uuid, %L::uuid, %L::date)', p_op, p_rel, p_week));
$$;
create function tap.tags_of(p_rel uuid) returns bigint language sql as $$
  select count(*) from public.coaching_week_tags where relationship_id = p_rel $$;
create function tap.visible(p_sub uuid, p_rel uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select to_jsonb(count(*)) from public.coaching_week_tags where relationship_id = %L::uuid', p_rel));
$$;
create function tap.plan_of(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, 'explain (format json) ' || p_sql) -> 'value' $$;
create function tap.uses(p_plan jsonb, p_index text) returns boolean language sql immutable as $$
  select jsonb_path_exists(p_plan, '$.**."Index Name" ? (@ == $i)', jsonb_build_object('i', p_index)) $$;
\set missing '''7e7e0000-0000-4000-8000-0000000000ff'''
\set mon '''2026-12-07'''

-- Authorization first (T-020).
select is(tap.as_role('anon', null, $$ select public.coaching_set_week_tag(gen_random_uuid(), gen_random_uuid(), '2026-12-07', 'x') $$)
          ->> 'sqlstate', '42501', 'T-020 an anonymous set is refused');
select is(tap.as_role('anon', null, $$ select public.coaching_clear_week_tag(gen_random_uuid(), gen_random_uuid(), '2026-12-07') $$)
          ->> 'sqlstate', '42501', 'T-020 an anonymous clear is refused');
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.coaching_week_tags') ->> 'sqlstate', '42501', 'T-013 anon reads no tag');
select is(tap.settag(null, '2930e000-0000-4000-8000-000000000001', :r2, :mon, 'x') #>> '{error,kind}', 'unauthenticated',
  'T-020 a set without a signed-in actor is refused');
select is(tap.settag(:t, null, :r2, :mon, 'x') #> '{error}', '{"kind": "invalid", "field": "operationId", "code": "required"}'::jsonb,
  'a missing operation id is invalid');

-- Set by the trainer of an accepted relationship with a shared grant.
create temp table s1 as select tap.settag(:t, '2930e000-0000-4000-8000-000000000010', :r2, :mon, '  Deload ') as r;
select is((select r #>> '{ok}' from s1), 'true', 'the trainer sets a tag on r2, where workouts are shared');
select is((select jsonb_build_object('rel', r #>> '{value,relationshipId}', 'week', r #>> '{value,weekStart}', 'tag', r #>> '{value,tag}') from s1),
  '{"rel": "7e7e0000-0000-4000-8000-0000000000c2", "week": "2026-12-07", "tag": "Deload"}'::jsonb, 'the answer holds the relationship, the week and the trimmed tag');
select is((select jsonb_build_object('client', client_id, 'trainer', trainer_id, 'by', set_by, 'tag', tag) from public.coaching_week_tags
           where relationship_id = '7e7e0000-0000-4000-8000-0000000000c2'),
  '{"client": "7e000000-0000-4000-8000-0000000000c2", "trainer": "7e000000-0000-4000-8000-0000000000a1", "by": "7e000000-0000-4000-8000-0000000000a1", "tag": "Deload"}'::jsonb,
  'the row names the client and the trainer, and the trainer as setter');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000011', :r3, :mon, 'Greu') #>> '{ok}', 'true', 'the trainer sets a tag on r3, where only nutrition is shared');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000012', :r4, :mon, 'Usor') #>> '{ok}', 'true', 'the trainer sets a tag on r4, where both are shared');

-- T-020: the same operation id stores one row.
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000010', :r2, :mon, '  Deload '), (select r from s1), 'T-020 the same operation id answers the first result');
select is(tap.tags_of(:r2), 1::bigint, 'T-020 the retry stored no second row');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000010', :r2, :mon, 'Alt') #>> '{error,kind}', 'operation_conflict',
  'T-020 the same id with another tag is operation_conflict');

-- A new set on the same week replaces the tag (one row per relationship and week).
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000013', :r2, :mon, 'Varf') #>> '{value,tag}', 'Varf', 'a second set on the same week answers the new tag');
select is((select array_agg(tag) from public.coaching_week_tags where relationship_id = '7e7e0000-0000-4000-8000-0000000000c2'), array['Varf'],
  'the week holds one row with the new tag');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000014', :r2, '2026-12-14', 'Usor') #>> '{ok}', 'true', 'another week is a second row');
select is(tap.tags_of(:r2), 2::bigint, 'one row per week');

-- A non-Monday week and an empty tag are refused and store nothing (ADR-012).
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000020', :r2, '2026-12-08', 'x') #> '{error}',
  '{"kind": "invalid", "field": "weekStart", "code": "not_a_monday"}'::jsonb, 'a Tuesday is not a week start');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000021', :r2, '2026-12-13', 'x') #>> '{error,code}', 'not_a_monday', 'a Sunday is not a week start');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000022', :r2, null, 'x') #>> '{error,code}', 'not_a_monday', 'a missing week is refused');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000023', :r2, '2026-12-21', '   ') #> '{error}',
  '{"kind": "invalid", "field": "tag", "code": "empty"}'::jsonb, 'a blank tag is invalid');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000024', :r2, '2026-12-21', null) #>> '{error,code}', 'empty', 'a null tag is invalid');
select is(tap.tags_of(:r2), 2::bigint, 'the refusals stored nothing');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000025', :r2, '2026-12-21', repeat('a', 500)) #>> '{ok}', 'true',
  'a long tag is stored whole (no bound is decided, nothing is clamped)');
select is((select char_length(tag) from public.coaching_week_tags where relationship_id = '7e7e0000-0000-4000-8000-0000000000c2' and week_start = '2026-12-21'), 500,
  'the long tag keeps all 500 characters');

-- Denied and missing answer the same (T-187).
select is(tap.settag(:c2, '2930e000-0000-4000-8000-000000000030', :r2, :mon, 'x') #> '{error}', '{"kind": "denied"}'::jsonb, 'T-187 the client cannot set');
select is(tap.settag(:t2, '2930e000-0000-4000-8000-000000000031', :r2, :mon, 'x') #> '{error}', '{"kind": "denied"}'::jsonb, 'T-187 another trainer cannot set');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000032', :missing, :mon, 'x') #> '{error}', '{"kind": "denied"}'::jsonb, 'T-187 a missing relationship is denied');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000033', '7e1e0000-0000-4000-8000-0000000000c1', :mon, 'x') #> '{error}', '{"kind": "denied"}'::jsonb,
  'T-187 the pending invitation of C1 is no relationship: denied');
select is(tap.settag(:t2, '2930e000-0000-4000-8000-000000000034', :r2, :mon, 'x'), tap.settag(:t2, '2930e000-0000-4000-8000-000000000035', :missing, :mon, 'x'),
  'T-187 denied and missing are one and the same answer');
select is(tap.cleartag(:c2, '2930e000-0000-4000-8000-000000000036', :r2, :mon) #> '{error}', '{"kind": "denied"}'::jsonb, 'T-187 the client cannot clear');
select is(tap.cleartag(:t2, '2930e000-0000-4000-8000-000000000037', :r2, :mon) #> '{error}', '{"kind": "denied"}'::jsonb, 'T-187 another trainer cannot clear');
select is(tap.cleartag(:t, '2930e000-0000-4000-8000-000000000038', :missing, :mon) #> '{error}', '{"kind": "denied"}'::jsonb, 'T-187 clearing on a missing relationship is denied');
select is(tap.tags_of(:r2), 3::bigint, 'T-187 the refused calls changed nothing');

-- Reads: the trainer of the relationship only (T-010, T-013).
select is(tap.visible(:t, :r2), '3'::jsonb, 'the trainer reads the three tags of r2');
select is(tap.visible(:c2, :r2), '0'::jsonb, 'T-010 the client reads no tag');
select is(tap.visible(:t2, :r2), '0'::jsonb, 'T-013 another trainer reads no tag');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'public.coaching_week_tags', 'INSERT, UPDATE, DELETE, TRUNCATE')), 'T-017 client roles hold no write grant on the table');
select is(tap.as_role('authenticated', :t, $$ insert into public.coaching_week_tags (relationship_id, client_id, trainer_id, week_start, tag, set_by, operation_id)
  values ('7e7e0000-0000-4000-8000-0000000000c2', '7e000000-0000-4000-8000-0000000000c2', '7e000000-0000-4000-8000-0000000000a1', '2026-12-28', 'direct', '7e000000-0000-4000-8000-0000000000a1', gen_random_uuid()) returning 1 $$)
  ->> 'sqlstate', '42501', 'T-017 a direct insert is refused');

-- Clear.
select is(tap.cleartag(:t, '2930e000-0000-4000-8000-000000000040', :r3, :mon) #> '{value}',
  '{"relationshipId": "7e7e0000-0000-4000-8000-0000000000c3", "weekStart": "2026-12-07"}'::jsonb, 'the trainer clears the tag of r3');
select is(tap.tags_of(:r3), 0::bigint, 'the cleared row is gone');
select is(tap.cleartag(:t, '2930e000-0000-4000-8000-000000000041', :r3, :mon) #>> '{ok}', 'true', 'clearing a week with no tag is a no-op that answers ok');
select is(tap.cleartag(:t, '2930e000-0000-4000-8000-000000000040', :r3, :mon) #>> '{ok}', 'true', 'T-020 the same operation id answers the first result');
select is(tap.cleartag(:t, '2930e000-0000-4000-8000-000000000042', :r3, null) #> '{error}', '{"kind": "invalid", "field": "weekStart", "code": "required"}'::jsonb,
  'clearing with no week is invalid');
select is(tap.tags_of(:r4), 1::bigint, 'the clear touched no other relationship');

-- A withdrawn grant stops the read and the write at once (BR-023): r2 shares workouts only.
select is(tap.revoke_workouts(:c2, :r2) #>> '{ok}', 'true', 'the client withdraws the workouts grant of r2');
select is(tap.visible(:t, :r2), '0'::jsonb, 'the trainer reads no tag of r2 at the next request');
select is(tap.settag(:t, '2930e000-0000-4000-8000-000000000050', :r2, '2026-12-28', 'x') #> '{error}', '{"kind": "denied"}'::jsonb,
  'the trainer can no longer set a tag on r2');
select is(tap.cleartag(:t, '2930e000-0000-4000-8000-000000000051', :r2, :mon) #> '{error}', '{"kind": "denied"}'::jsonb,
  'the trainer can no longer clear a tag on r2');
select is(tap.tags_of(:r2), 3::bigint, 'the three rows of r2 are untouched');
select is(tap.visible(:t, :r4), '1'::jsonb, 'control: the trainer still reads the tag of r4');

-- T-186 and T-199.
select ok(not exists (select 1 from pg_proc p where p.oid in ('public.coaching_set_week_tag(uuid,uuid,date,text)'::regprocedure,
    'public.coaching_clear_week_tag(uuid,uuid,date)'::regprocedure) and not ('search_path=""' = any (coalesce(p.proconfig, '{}')))),
  'T-186 the two commands set a fixed search path');
select ok(exists (select 1 from pg_index i where i.indrelid = 'public.coaching_week_tags'::regclass and i.indisprimary
    and i.indkey[0] = (select attnum from pg_attribute where attrelid = 'public.coaching_week_tags'::regclass and attname = 'relationship_id')),
  'T-199 the primary key leads with the relationship');
select set_config('enable_seqscan', 'off', true);
select ok(tap.uses(tap.plan_of(:t, $$ select * from public.coaching_week_tags where relationship_id = '7e7e0000-0000-4000-8000-0000000000c4'
    and week_start = '2026-12-07' $$), 'coaching_week_tags_pkey'), 'T-199 the read by relationship and week uses the primary-key index');

select * from finish();
rollback;
