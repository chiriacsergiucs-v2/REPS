-- Coaching digest (Task 300, PT-552; coaching_digest_list, private.coaching_digest_for, coaching_mark_client_seen),
-- migration 20261231092100. Consent-gated list, revoked client gone, counts only, marker moves, indexes. T-010, T-013,
-- T-199, T-203, T-204. Synthetic accounts only (FX-01, FX-04): c2 shares workouts, c3 nutrition, c4 both; each holds 2
-- food entries and 2 sessions; c1's invitation is pending.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(28);

-- The relationships were accepted before the journal rows; each row is dated between then and now.
update public.consent_relationships set accepted_at = '2026-01-01' where trainer_id = :t;
update public.food_entries set recorded_at = now() - interval '2 hours';
update public.strength_sessions set confirmed_at = now() - interval '2 hours';

create function tap.digest(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select public.coaching_digest_list()') $$;
create function tap.seen(p_sub uuid, p_op uuid, p_client uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_mark_client_seen(%L::uuid, %L::jsonb)', p_op,
    jsonb_build_object('clientId', p_client))) $$;
create function tap.row_of(p_client uuid, p_n int, p_w int) returns jsonb language sql as $$
  select jsonb_build_object('clientId', p_client, 'newNutritionEntries', p_n, 'newWorkoutSessions', p_w) $$;
create function tap.marker_at(p_client uuid) returns timestamptz language sql as $$
  select last_seen_at from public.coaching_client_seen where client_id = p_client $$;

select is(tap.as_role('anon', null, 'select public.coaching_digest_list()') ->> 'sqlstate', '42501', 'T-013 anon cannot list');
select is(tap.as_role('anon', null, $$ select public.coaching_mark_client_seen(gen_random_uuid(), '{}') $$) ->> 'sqlstate',
  '42501', 'T-013 anon cannot mark');
select is(tap.as_role('authenticated', :t, format('select private.coaching_digest_for(%L::uuid)', :t)) ->> 'sqlstate', '42501',
  'T-203 the trainer-parameter list is not an API function');
select is(tap.as_role('authenticated', null, 'select public.coaching_digest_list()') #>> '{value,error,kind}', 'unauthenticated',
  'no actor: unauthenticated');

select is(tap.digest(:t) -> 'value', jsonb_build_array(tap.row_of(:c2, 0, 2), tap.row_of(:c3, 2, 0), tap.row_of(:c4, 2, 2)),
  'T-010 only currently shared categories are counted; a pending client is absent; ids and counts only');
select is(tap.digest(:t2) -> 'value', '[]'::jsonb, 'T-013 an unconnected trainer gets an empty list');
select is(tap.digest(:c4) -> 'value', '[]'::jsonb, 'a client gets no list of others');

-- Marking: refusals store nothing.
select is(tap.seen(:t2, gen_random_uuid(), :c4) #>> '{error,kind}', 'not_found', 'another trainer cannot mark the client');
select is(tap.seen(:t, gen_random_uuid(), :c1) #>> '{error,kind}', 'not_found', 'a pending client is not_found');
select is(tap.seen(:c2, gen_random_uuid(), :c4) #>> '{error,kind}', 'not_found', 'a client cannot mark another');
select is(tap.seen(:t, gen_random_uuid(), null) #>> '{error,field}', 'clientId', 'a missing client id is invalid');
select is((select count(*) from public.coaching_client_seen), 0::bigint, 'the refusals stored no marker');

select is(tap.seen(:t, '30000000-0000-4000-8000-000000000001', :c4) -> 'value', jsonb_build_object('clientId', :c4::uuid),
  'the trainer marks the client seen');
select is(tap.marker_at(:c4), now(), 'the marker is now');
select is(tap.digest(:t) -> 'value', jsonb_build_array(tap.row_of(:c2, 0, 2), tap.row_of(:c3, 2, 0)),
  'rows up to the marker are no longer new');
update public.coaching_client_seen set last_seen_at = now() - interval '3 hours';
select is(tap.digest(:t) #> '{value,2}', tap.row_of(:c4, 2, 2), 'rows after an older marker are new again');
select is(tap.seen(:t, '30000000-0000-4000-8000-000000000001', :c4) #>> '{ok}', 'true', 'a replay answers the first result');
select is(tap.marker_at(:c4), now() - interval '3 hours', 'and stores once: the marker did not move');
select is(tap.seen(:t, gen_random_uuid(), :c4) #>> '{ok}', 'true', 'a new call marks again');
select is(tap.marker_at(:c4), now(), 'the marker moved');
update public.strength_sessions set deleted_at = now() where id = tap.s('c2', 7);
select is(tap.digest(:t) #> '{value,0}', tap.row_of(:c2, 0, 1), 'a deleted session is not counted');

select is(tap.call(:t, 'select to_jsonb(count(*)) from public.coaching_client_seen'), '1'::jsonb, 'the trainer reads her marker');
select is(tap.call(:t2, 'select to_jsonb(count(*)) from public.coaching_client_seen'), '0'::jsonb, 'T-013 another trainer reads none');
select is(tap.call(:c4, 'select to_jsonb(count(*)) from public.coaching_client_seen'), '0'::jsonb, 'T-010 the client reads no marker');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
  where has_table_privilege(r, 'public.coaching_client_seen', 'INSERT, UPDATE, DELETE, TRUNCATE')), 'no client write grant');

-- Revocation.
select tap.revoke_workouts(:c2, :r2);
select tap.revoke_workouts(:c4, :r4);
select is(tap.digest(:t) -> 'value', jsonb_build_array(tap.row_of(:c3, 2, 0)),
  'T-204 a client with nothing shared, or nothing new in what is shared, is gone on the next call');
select is(tap.seen(:t, gen_random_uuid(), :c2) #>> '{error,kind}', 'not_found', 'a fully revoked client cannot be marked');

select ok(exists (select 1 from pg_indexes where indexname = 'coaching_client_seen_client')
  and exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
    where i.indrelid = 'public.coaching_client_seen'::regclass and i.indisprimary and a.attname = 'trainer_id'),
  'T-199 the primary key leads with trainer_id and the client column is indexed');

select * from finish();
rollback;
