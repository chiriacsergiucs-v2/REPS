-- Personal routines (F-010, Task 767, ADR-042), migration 20270101110000: owner-only read and write, no direct table
-- write, idempotent save and delete, typed refusals, the personal copy of a routine the owner did not write, a trainer
-- with a grant reads nothing, the health consent gate, and the access export. Synthetic accounts only (FX-01, FX-02).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(31);

create function tap.save_routine(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_r jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_save_routine(%L::uuid, %L::uuid, %L::int, %L::jsonb)',
    p_op, p_id, p_base, p_r));
$$;
create function tap.delete_routine(p_sub uuid, p_op uuid, p_id uuid, p_base int) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_delete_routine(%L::uuid, %L::uuid, %L::int)', p_op, p_id, p_base));
$$;
create function tap.routines(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select public.strength_list_routines()');
$$;
create function tap.body(p_exercise uuid, p_name text) returns jsonb language sql as $$
  select jsonb_build_object('name', p_name, 'weekday', 1, 'lines', jsonb_build_array(jsonb_build_object(
    'exerciseId', p_exercise, 'targetSets', 3, 'repsLow', 8, 'repsHigh', 12, 'restSeconds', 90)));
$$;

\set e4 '''7e0e0000-0000-4000-8000-0000000000c4'''
\set e2 '''7e0e0000-0000-4000-8000-0000000000c2'''

select is(tap.as_role('anon', null, $$ select public.strength_save_routine(gen_random_uuid(), null, null, '{}') $$)
  ->>'sqlstate', '42501', 'T-020 an anonymous save is refused');
select is(tap.as_role('anon', null, $$ select public.strength_delete_routine(gen_random_uuid(), gen_random_uuid(), 1) $$)
  ->>'sqlstate', '42501', 'T-020 an anonymous delete is refused');
select is(tap.as_role('anon', null, 'select public.strength_list_routines()')->>'sqlstate', '42501',
  'T-020 an anonymous list is refused');
select is(tap.as_role('authenticated', :c4, format('insert into public.strength_routines (client_id, set_by, name) '
  'values (%L, %L, ''x'') returning 1', :c4, :c4))->>'sqlstate', '42501', 'T-017 no direct routine insert');
select is(tap.as_role('authenticated', :c4, 'delete from public.strength_routine_lines returning 1')->>'sqlstate',
  '42501', 'T-018 no direct line delete');

select is(tap.save_routine(:c4, '7e767000-0000-4000-8000-000000000001', null, null, tap.body(:e4, 'Ziua A'))
  #>> '{value,revision}', '1', 'a routine is created at revision 1');
select is(tap.save_routine(:c4, '7e767000-0000-4000-8000-000000000001', null, null, tap.body(:e4, 'Ziua A'))
  #>> '{value,revision}', '1', 'BR-019 a retry answers the first result');
select is((select count(*) from public.strength_routines where client_id = :c4 and set_by = :c4), 1::bigint,
  'one row, its author is its owner');
select id as rid from public.strength_routines where client_id = :c4 \gset
select is(tap.routines(:c4) #>> '{0,lines,0,exerciseName}', 'Ramat cu haltera', 'the owner lists the line and its name');
select is(jsonb_array_length(tap.routines(:c2)), 0, 'another account lists nothing');
select is(jsonb_array_length(tap.routines(:t)), 0, 'T-010 a trainer with a grant lists nothing');
select is(tap.call(:t, 'select to_jsonb(count(*)) from public.strength_routine_lines'), '0'::jsonb,
  'T-013 a trainer reads no line');
select is(tap.save_routine(:c2, gen_random_uuid(), :'rid', 1, tap.body(:e2, 'x')) #>> '{error,kind}', 'not_found',
  'another account cannot change it');
select is(tap.delete_routine(:c2, gen_random_uuid(), :'rid', 1) #>> '{error,kind}', 'not_found',
  'another account cannot delete it');
select is(tap.save_routine(:c4, gen_random_uuid(), null, null, tap.body(:e2, 'x')) #>> '{error,field}', 'exerciseId',
  'another account''s exercise is refused');
select is(tap.save_routine(:c4, gen_random_uuid(), null, null,
  jsonb_set(tap.body(:e4, 'x'), '{lines,0,repsLow}', '20')) #>> '{error,field}', 'repsHigh',
  'a low above the high is refused');
select is(tap.save_routine(:c4, gen_random_uuid(), null, null,
  jsonb_set(tap.body(:e4, 'x'), '{lines,0,targetSets}', '2.5')) #>> '{error,field}', 'targetSets',
  'a fraction of a set is refused');
select is(tap.save_routine(:c4, gen_random_uuid(), :'rid', 1, tap.body(:e4, 'Ziua B')) #>> '{value,revision}', '2',
  'a save replaces under the base revision');
select is(tap.save_routine(:c4, gen_random_uuid(), :'rid', 1, tap.body(:e4, 'x')) #>> '{error,kind}', 'stale_revision',
  'BR-020 a stale save is refused');

-- A routine written by someone else (no command writes one yet): the owner's change is a copy.
insert into public.strength_routines (id, client_id, set_by, name) values
  ('7e767000-0000-4000-8000-0000000000f0', :c4, :t, 'Plan');
select is(tap.save_routine(:c4, gen_random_uuid(), '7e767000-0000-4000-8000-0000000000f0', 1, tap.body(:e4, 'Al meu'))
  #>> '{value,sourceRoutineId}', '7e767000-0000-4000-8000-0000000000f0', 'Question 129 the change is a personal copy');
select is((select name || ':' || revision from public.strength_routines
  where id = '7e767000-0000-4000-8000-0000000000f0'), 'Plan:1', 'and the original is unchanged');

select is(tap.delete_routine(:c4, '7e767000-0000-4000-8000-000000000002', :'rid', 2) #>> '{value,revision}', '3',
  'the owner deletes it');
select is(tap.delete_routine(:c4, '7e767000-0000-4000-8000-000000000002', :'rid', 2) #>> '{value,revision}', '3',
  'BR-019 a retried delete answers the first result');
select is(jsonb_array_length(tap.routines(:c4)), 2, 'a deleted routine is not listed');
select ok(jsonb_array_length(private.export_account(:c4) #> '{value,tables,strength_routines}') = 3
  and private.export_account(:c4) #> '{value,tables}' ? 'strength_routine_lines', 'the access export holds them');

-- Without health consent: nothing is read or saved, the delete stays open.
update public.identity_health_consents set withdrawn_at = now() where account_id = :c4;
select is(jsonb_array_length(tap.routines(:c4)), 0, 'no read without consent');
select is(tap.save_routine(:c4, gen_random_uuid(), null, null, tap.body(:e4, 'x')) #>> '{error,kind}',
  'consent_required', 'no save without consent');
select is(tap.delete_routine(:c4, gen_random_uuid(), '7e767000-0000-4000-8000-0000000000f0', 1) #>> '{value,revision}',
  '2', 'the delete stays open');

select is((select string_agg(confdeltype::text, ',' order by confdeltype::text) from pg_constraint
  where conrelid = 'public.strength_routines'::regclass and contype = 'f'
    and confrelid = 'public.identity_profiles'::regclass), 'c,n',
  'the athlete''s account takes them away, the author''s does not');
select is(tap.call(:c4, 'select public.strength_delete_all_routines(gen_random_uuid())') #>> '{value,removed}', '3',
  'delete all works without consent and removes soft-deleted ones');
select is((select count(*) from public.platform_operations where actor_id = :c4::uuid
  and command = 'strength_save_routine' and result ? 'value'), 0::bigint, 'no receipt keeps a routine');

select * from finish();
rollback;
