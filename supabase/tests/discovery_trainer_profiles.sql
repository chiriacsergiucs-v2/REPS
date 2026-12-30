-- Trainer profile (Tasks 497 and 498, F-076; discovery_publish_profile), migration 20261231430000. Owner-only base
-- table, published-only view for signed-in readers, no anonymous access, no direct write, revision and operation id,
-- typed field codes, account deletion and access copy. T-017, T-018, T-020, T-186. Synthetic accounts only (FX-01):
-- T writes the profile; T2 and c2 are other signed-in accounts (c2 is a client of T).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(46);

create function tap.save(p_sub uuid, p_op uuid, p_text text, p_published boolean, p_base int) returns jsonb
language sql as $$
  select tap.call(p_sub, format('select public.discovery_publish_profile(%L::uuid, %L, %L, %L, %L, %L, %L::boolean, %L::int)',
    p_op, 'Alex T', p_text, 'Antrenament', 'Plata lunar', 'Luni', p_published, p_base)) $$;
create function tap.row(p_sub uuid) returns jsonb language sql as $$
  select jsonb_build_array(description, published, revision) from public.discovery_trainer_profiles where account_id = p_sub $$;
create function tap.own(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select to_jsonb(count(*)) from public.discovery_trainer_profiles') $$;
create function tap.seen(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select coalesce(jsonb_agg(to_jsonb(v)), ''[]'') from public.discovery_published_profiles v') $$;

-- No anonymous access.
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.discovery_trainer_profiles') ->> 'sqlstate',
  '42501', 'T-020 anon cannot read the table');
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.discovery_published_profiles') ->> 'sqlstate',
  '42501', 'T-020 anon cannot read the published view');
select is(tap.as_role('anon', null, $$ select public.discovery_publish_profile(gen_random_uuid(), '', 'x', '', '', '', true, null) $$)
  ->> 'sqlstate', '42501', 'T-020 anon cannot run the command');
select is(tap.save(null, gen_random_uuid(), 'x', false, null) #>> '{error,kind}', 'unauthenticated', 'no actor: unauthenticated');
select is(tap.save(:t, null, 'x', false, null) #>> '{error,field}', 'operationId', 'a missing operation id is invalid');

-- First save, replay and conflict.
select is(tap.save(:t, gen_random_uuid(), 'x', false, 1) #> '{error}',
  '{"kind": "invalid", "field": "baseRevision", "code": "no_row"}'::jsonb, 'a base with no row is invalid');
select is(tap.save(:t, '49700000-0000-4000-8000-000000000001', '', false, null) #>> '{value,revision}', '1',
  'an unpublished first save may be empty and is revision 1');
select is(tap.save(:t, '49700000-0000-4000-8000-000000000001', '', false, null) #>> '{value,revision}', '1',
  'T-186 a repeated operation id replays the first answer');
select is(tap.save(:t, '49700000-0000-4000-8000-000000000001', 'alt text', false, null) #>> '{error,kind}',
  'operation_conflict', 'T-186 a changed payload is operation_conflict');
select is(tap.row(:t), '["", false, 1]'::jsonb, 'the row was written once');
select is(tap.seen(:t2), '[]'::jsonb, 'an unpublished profile is not in the view');
select is(tap.seen(:t), '[]'::jsonb, 'not even for its owner');

-- Publish.
select is(tap.save(:t, gen_random_uuid(), E' \n ', true, 1) #> '{error}',
  '{"kind": "invalid", "field": "description", "code": "required"}'::jsonb, 'publishing needs a description');
select is(tap.save(:t, '49700000-0000-4000-8000-000000000002', E'  Despre mine\n', true, 1) #> '{value,published}', 'true'::jsonb,
  'the right base publishes');
select is(tap.save(:t, '49700000-0000-4000-8000-000000000002', E'  Despre mine\n', true, 1) #>> '{value,revision}', '2',
  'T-186 a repeated publish answers the first result');
select is(tap.row(:t), '["Despre mine", true, 2]'::jsonb, 'surrounding white space is not stored and the repeat wrote nothing');
select is(tap.save(:t, gen_random_uuid(), 'alt', true, null) #>> '{error,kind}', 'stale_revision', 'a null base over a row is stale');
select is(tap.save(:t, gen_random_uuid(), 'alt', true, 1) #> '{error}' -> 'currentRevision', '2'::jsonb,
  'a stale base answers the current revision');
select is(tap.save(:t, gen_random_uuid(), 'alt', true, 1) #>> '{error,current,description}', 'Despre mine',
  'and the current profile');
select is(tap.row(:t), '["Despre mine", true, 2]'::jsonb, 'the stale saves wrote nothing');

-- What a signed-in reader gets, and only that.
select is(jsonb_array_length(tap.seen(:t2)), 1, 'another signed-in account reads the published profile');
select is(jsonb_array_length(tap.seen(:c2)), 1, 'and so does a client');
select is((tap.seen(:t2) -> 0) - 'profile_id', '{"name": "Alex T", "description": "Despre mine", "services": "Antrenament",
  "conditions": "Plata lunar", "availability": "Luni"}'::jsonb, 'the view holds the typed text and the handle only');
select is((select array_agg(attname::text order by attnum) from pg_attribute
  where attrelid = 'public.discovery_published_profiles'::regclass and attnum > 0 and not attisdropped),
  array['profile_id', 'name', 'description', 'services', 'conditions', 'availability'], 'no private column is in the view');
select isnt((tap.seen(:t2) -> 0) ->> 'profile_id', :t, 'the handle is not the account id');
select is(tap.own(:t), '1'::jsonb, 'T-018 the owner reads their row');
select is(tap.own(:t2), '0'::jsonb, 'T-020 another account reads no base row, published or not');
select is(tap.own(:c2), '0'::jsonb, 'T-020 nor does a client of the trainer');

-- The name is typed, never copied from the account (owner decision 2026-12-30).
select is(tap.call(:t2, $$ select public.discovery_publish_profile(gen_random_uuid(), '', 'Fara nume', '', '', '', true, null) $$)
  #>> '{value,name}', '', 'a profile without a name is published without one');

-- Typed field codes; nothing is cut.
select is(concat_ws('/', r #>> '{error,field}', r #>> '{error,code}'), want, 'invalid ' || want)
from (select want, tap.call(:t, format('select public.discovery_publish_profile(gen_random_uuid(), %L, %L, %L, %L, %L, %L::boolean, 2)',
    n, d, s, c, a, p)) as r from (values
  (repeat('a', 101), 'd', '', '', '', true, 'name/too_long'), (null, 'd', '', '', '', true, 'name/required'),
  ('', repeat('a', 2001), '', '', '', true, 'description/too_long'), ('', null, '', '', '', false, 'description/required'),
  ('', 'd', repeat('a', 2001), '', '', true, 'services/too_long'), ('', 'd', '', repeat('a', 2001), '', true, 'conditions/too_long'),
  ('', 'd', '', '', repeat('a', 2001), true, 'availability/too_long'), ('', 'd', '', '', '', null, 'published/required')
  ) v(n, d, s, c, a, p, want)) q;
select is(tap.row(:t), '["Despre mine", true, 2]'::jsonb, 'the refusals wrote nothing');

-- Unpublish.
select is(tap.save(:t, '49700000-0000-4000-8000-000000000003', 'Despre mine', false, 2) #> '{value,published}', 'false'::jsonb,
  'unpublish answers the saved profile');
select is(tap.save(:t, '49700000-0000-4000-8000-000000000003', 'Despre mine', false, 2) #>> '{value,revision}', '3',
  'T-186 a repeated unpublish answers the first result');
select is(jsonb_array_length(tap.seen(:c2)), 1, 'the unpublished profile left the view; the other one stays');
select is(tap.row(:t), '["Despre mine", false, 3]'::jsonb, 'the text is kept');

-- No direct write.
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r,
    unnest(array['public.discovery_trainer_profiles', 'public.discovery_published_profiles']) o
  where has_table_privilege(r, o, 'INSERT, UPDATE, DELETE, TRUNCATE')), 'T-017 no write grant on the table or the view');
select is(tap.as_role('authenticated', :t, $$ with d as (update public.discovery_trainer_profiles set published = true returning 1)
  select to_jsonb(count(*)) from d $$) ->> 'sqlstate', '42501', 'T-017 a direct update is refused, for the owner too');

-- Access copy and account deletion.
select is(private.export_account(:t) #>> '{value,tables,discovery_trainer_profiles,0,description}', 'Despre mine',
  'the access copy holds the profile');
delete from auth.users where id = :t2;
select is(tap.row(:t2), null, 'deleting the account deletes the profile');

select * from finish();
rollback;
