-- Story settings (Task 471; discovery_save_story_settings), migration 20261231092200. Own row only, no direct write,
-- first save at revision 1, stale and no-row base, replay and conflict, typed field codes. T-017, T-018, T-020, T-186.
-- Synthetic accounts only (FX-01, FX-04): c4 shares both categories with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(25);

create function tap.save(p_sub uuid, p_op uuid, p_fields text[], p_base int) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.discovery_save_story_settings(%L::uuid, %L::text[], %L::int)',
    p_op, p_fields, p_base)) $$;
create function tap.fields(p_client uuid) returns jsonb language sql as $$
  select jsonb_build_array(to_jsonb(excluded_fields), revision) from public.discovery_story_settings where client_id = p_client $$;
create function tap.visible(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select to_jsonb(count(*)) from public.discovery_story_settings') $$;

select is(tap.as_role('anon', null, $$ select public.discovery_save_story_settings(gen_random_uuid(), '{}', null) $$) ->> 'sqlstate',
  '42501', 'T-020 anon cannot save');
select is(tap.as_role('anon', null, 'select count(*) from public.discovery_story_settings') ->> 'sqlstate', '42501', 'anon reads no row');
select is(tap.save(null, gen_random_uuid(), '{}', null) #>> '{error,kind}', 'unauthenticated', 'no actor: unauthenticated');
select is(tap.save(:c4, null, '{}', null) #>> '{error,field}', 'operationId', 'a missing operation id is invalid');

select is(tap.save(:c4, gen_random_uuid(), '{}', 1) #> '{error}', '{"kind": "invalid", "field": "baseRevision", "code": "no_row"}'::jsonb,
  'a base with no row is invalid');
select is(tap.save(:c4, '47100000-0000-4000-8000-000000000001', '{calories}', null) #>> '{value,revision}', '1',
  'the first save with a null base creates revision 1');
select is(tap.save(:c4, '47100000-0000-4000-8000-000000000001', '{calories}', null) #>> '{value,revision}', '1',
  'T-186 a repeated operation id replays the first answer');
select is(tap.save(:c4, '47100000-0000-4000-8000-000000000001', '{weight}', null) #>> '{error,kind}', 'operation_conflict',
  'T-186 a changed payload is operation_conflict');
select is(tap.save(:c4, gen_random_uuid(), '{weight}', null) #>> '{error,kind}', 'stale_revision', 'a null base over a row is stale');
select is(tap.save(:c4, gen_random_uuid(), '{weight}', 7) #> '{error,current,excludedFields}', '["calories"]'::jsonb,
  'a stale base answers the current settings');
select is(tap.fields(:c4), '[["calories"], 1]'::jsonb, 'the stale saves kept the row');
select is(tap.save(:c4, gen_random_uuid(), '{weight,calories}', 1) #>> '{value,revision}', '2', 'the right base adds a revision');

select is(concat_ws('/', r #>> '{error,field}', r #>> '{error,code}'), 'excludedFields/' || want, 'invalid ' || want)
from (select want, tap.save(:c4, gen_random_uuid(), f, 2) as r from (values
  (array(select 'f' || i from generate_series(1, 51) i), 'too_many'), (array['Weight'], 'invalid_field'),
  (array['a b'], 'invalid_field'), (array[null::text], 'invalid_field'), (array['x' || repeat('a', 64)], 'invalid_field'),
  (array['a', 'a'], 'duplicate'), (null::text[], 'required')) v(f, want)) q;
select is(tap.fields(:c4), '[["weight", "calories"], 2]'::jsonb, 'the refusals wrote nothing');

select is(tap.visible(:c4), '1'::jsonb, 'T-018 the owner reads her row');
select is(tap.visible(:c2), '0'::jsonb, 'T-020 a second account reads no row');
select is(tap.visible(:t), '0'::jsonb, 'T-010 the trainer with grants reads no row');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
  where has_table_privilege(r, 'public.discovery_story_settings', 'INSERT, UPDATE, DELETE, TRUNCATE')), 'T-017 no write grant');
select is(tap.as_role('authenticated', :c4, $$ with d as (delete from public.discovery_story_settings returning 1)
  select to_jsonb(count(*)) from d $$) ->> 'sqlstate', '42501', 'T-017 a direct delete is refused');

select * from finish();
rollback;
