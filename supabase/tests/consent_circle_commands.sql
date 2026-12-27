-- Care Circle predicate and commands (Tasks 388, 389; Epic 173), migrations 20261231160000 and 20261231160100. Read and
-- write by permission, idempotent commands, double entry, invitations, the three membership endings, events kept after a
-- caregiver's account is deleted, and the access copy. T-010, T-013, T-017, T-018, T-020. Synthetic accounts only.
begin;
\ir _helpers.psql
select plan(62);

select tap.new_account('e3890000-0000-4000-8000-0000000000a1', 'circle-guardian@example.test');
select tap.new_account('e3890000-0000-4000-8000-0000000000a2', 'circle-writer@example.test');
select tap.new_account('e3890000-0000-4000-8000-0000000000a3', 'circle-reader@example.test');
select tap.new_account('e3890000-0000-4000-8000-0000000000a4', 'circle-stranger@example.test');
\set g '''e3890000-0000-4000-8000-0000000000a1'''
\set w '''e3890000-0000-4000-8000-0000000000a2'''
\set r '''e3890000-0000-4000-8000-0000000000a3'''
\set s '''e3890000-0000-4000-8000-0000000000a4'''

-- Event times follow the clock: an event is at most one year old (SEC-5).
select (current_date - 2)::text as day1, (current_date - 1)::text as day2 \gset

create function tap.call(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql) -> 'value' $$;
create function tap.create_circle(p_sub uuid, p_role text, p_op uuid default gen_random_uuid()) returns jsonb
language sql as $$
  select tap.call(p_sub, format('select public.consent_create_circle(%L::uuid, %L)', p_op, p_role)) $$;
create function tap.invite(p_sub uuid, p_circle uuid, p_role text, p_perms text, p_op uuid default gen_random_uuid())
returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.consent_invite_member(%L::uuid, %L::uuid, %L, %L::jsonb)',
    p_op, p_circle, p_role, p_perms)) $$;
create function tap.accept(p_sub uuid, p_code text, p_op uuid default gen_random_uuid()) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.consent_accept_circle_invitation(%L::uuid, %L)', p_op, p_code)) $$;
create function tap.log(p_sub uuid, p_circle uuid, p_kind text, p_at text, p_op uuid default gen_random_uuid())
returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.feeding_log_event(%L::uuid, %L::uuid, %L, %L::timestamptz)',
    p_op, p_circle, p_kind, p_at)) $$;
create function tap.roster(p_sub uuid, p_circle uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.consent_circle_roster(%L::uuid)', p_circle)) $$;
create function tap.remove(p_sub uuid, p_circle uuid, p_member uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.consent_remove_circle_member(gen_random_uuid(), %L::uuid, %L::uuid)',
    p_circle, p_member)) $$;
create function tap.cancel(p_sub uuid, p_invitation uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.consent_cancel_circle_invitation(gen_random_uuid(), %L::uuid)',
    p_invitation)) $$;
create function tap.leave(p_sub uuid, p_circle uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.consent_leave_circle(gen_random_uuid(), %L::uuid)', p_circle)) $$;
create function tap.seen(p_sub uuid, p_table text) returns text language sql as $$
  select tap.call(p_sub, format('select to_jsonb(count(*)) from public.%I', p_table)) #>> '{}' $$;

-- Task 388 (4): the two predicates and the helper fix their search path or are not callable by an API role.
select ok((select bool_and(proconfig::text like '%search_path=%') from pg_proc
  where pronamespace = 'private'::regnamespace and proname in ('can_read', 'can_write')),
  'can_read and can_write set a fixed search path');
select ok(not has_function_privilege('authenticated', 'private.can_write(uuid,uuid,text,date)', 'EXECUTE'),
  'no client executes can_write');
select ok(not has_function_privilege('authenticated', 'private.circle_allows(uuid,uuid,text,boolean)', 'EXECUTE'),
  'no client executes circle_allows');
select is(tap.as_role('anon', null, $$ select public.consent_create_circle(gen_random_uuid(), 'x') $$) ->> 'sqlstate',
  '42501', 'T-020 anon cannot create a circle');
select is(tap.create_circle(null, 'x') #>> '{error,kind}', 'unauthenticated', 'no actor is refused');

create temp table c as select tap.create_circle(:g, 'mama', 'e3890000-0000-4000-8000-000000000001') r;
select is((select r ->> 'ok' from c), 'true', 'a guardian creates a circle');
select is(tap.create_circle(:g, 'mama', 'e3890000-0000-4000-8000-000000000001'), (select r from c),
  '389 (1) a repeated operation id returns the first result');
select is((select count(*) from public.consent_circles), 1::bigint, 'and creates one circle');
select is(tap.create_circle(:g, 'tata', 'e3890000-0000-4000-8000-000000000001') #>> '{error,kind}', 'operation_conflict',
  'the same id with another payload conflicts');
select is(tap.create_circle(:g, '  ') #>> '{error,field}', 'role', 'a blank role is invalid');
select r #>> '{value,circleId}' as circle, r #>> '{value,profileId}' as profile from c \gset

-- Invitations: guardian only.
select is(tap.invite(:s, :'circle', 'x', '[{"category":"feeding","canWrite":true}]') #>> '{error,kind}', 'not_found',
  'a stranger cannot invite');
select is(tap.invite(:s, gen_random_uuid(), 'x', '[{"category":"feeding","canWrite":true}]') #>> '{error,kind}',
  'not_found', '388 (3) a missing circle answers the same');
select is(tap.invite(:g, :'circle', 'x', '[]') #>> '{error,field}', 'permissions', 'no permission is invalid');
select is(tap.invite(:g, :'circle', 'x', '[{"category":"weight","canWrite":true}]') #>> '{error,field}', 'permissions',
  'an unknown category is invalid');
create temp table iw as select tap.invite(:g, :'circle', 'bona',
  '[{"category":"feeding","canWrite":true}]', 'e3890000-0000-4000-8000-000000000002') r;
select ok((select r #>> '{value,code}' from iw) is not null, 'the code is answered once');
select is(tap.invite(:g, :'circle', 'bona', '[{"category":"feeding","canWrite":true}]',
  'e3890000-0000-4000-8000-000000000002') #>> '{value,secretsWithheld}', 'true', 'a replay withholds the code');
select is(jsonb_array_length(tap.roster(:g, :'circle') #> '{value,invitations}'), 1, 'one open invitation');
select is(tap.accept(:w, (select r #>> '{value,code}' from iw)) #>> '{ok}', 'true', 'the invited person joins');
select is(tap.accept(:s, (select r #>> '{value,code}' from iw)) #>> '{error,kind}', 'invitation_invalid',
  'a code works once');

create temp table ir as select tap.invite(:g, :'circle', 'bunica', '[{"category":"feeding","canWrite":false}]') r;
select is(tap.accept(:g, (select r #>> '{value,code}' from ir)) #>> '{error,kind}', 'already_connected',
  'a member cannot join twice');
select is(tap.accept(:r, (select r #>> '{value,code}' from ir)) #>> '{ok}', 'true', 'the reader joins');

create temp table ie as select tap.invite(:g, :'circle', 'unchi', '[{"category":"feeding","canWrite":false}]') r;
update public.consent_circle_invitations set expires_at = now() - interval '1 second'
 where id = (select (r #>> '{value,invitationId}')::uuid from ie);
select is(tap.accept(:s, (select r #>> '{value,code}' from ie)) #>> '{error,kind}', 'invitation_expired',
  'an expired code is refused');

-- Events and who recorded them.
select is(tap.log(:s, :'circle', 'feeding', :'day1' || 'T10:00:00Z') #>> '{error,kind}', 'not_found',
  '388 (1) no grant, no write');
select is(tap.log(:r, :'circle', 'feeding', :'day1' || 'T10:00:00Z') #>> '{error,kind}', 'not_found',
  '388 (1) a read-only member cannot write');
select is(tap.log(:w, :'circle', 'nappy', :'day1' || 'T10:00:00Z') #>> '{error,kind}', 'not_found',
  'a category not granted cannot be written');
select is(tap.log(:w, :'circle', 'bath', :'day1' || 'T10:00:00Z') #>> '{error,field}', 'kind', 'an unknown kind is invalid');
create temp table ev as select tap.log(:w, :'circle', 'feeding', :'day1' || 'T10:00:00Z',
  'e3890000-0000-4000-8000-000000000003') r;
select is((select r ->> 'ok' from ev), 'true', 'the writer logs a feeding');
select is(tap.log(:w, :'circle', 'feeding', :'day1' || 'T10:00:00Z', 'e3890000-0000-4000-8000-000000000003'),
  (select r from ev), 'a replay answers the first result');
select is((select count(*) from public.consent_circle_events), 1::bigint, 'and stores one event');
select is(tap.log(:g, :'circle', 'nappy', :'day1' || 'T11:00:00Z') #>> '{ok}', 'true', 'the guardian logs a nappy');
select is((select concat_ws('/', recorded_role, actor_id::text) from public.consent_circle_events where kind = 'feeding'),
  'bona/' || :w, '389 (3) the event shows who recorded it');
select is(tap.seen(:g, 'consent_circle_events'), '2', 'the guardian reads both kinds');
select is(tap.seen(:r, 'consent_circle_events'), '1', 'the reader reads only the granted kind');
select is(tap.seen(:s, 'consent_circle_events'), '0', 'T-018 a stranger reads nothing');
select ok(not has_table_privilege('authenticated', 'public.consent_circle_events', 'INSERT, UPDATE, DELETE'),
  'no client write on events');
select ok(not has_table_privilege('authenticated', 'public.consent_circle_invitations', 'SELECT, INSERT, UPDATE, DELETE'),
  'no client access to invitations');

-- 389 (2): the window length is an owner value, so it is set here only for this transaction.
create or replace function private.circle_double_entry_window() returns interval
language sql immutable set search_path = '' as $$ select interval '10 minutes' $$;
select is(tap.log(:g, :'circle', 'feeding', :'day1' || 'T10:05:00Z') #>> '{error,kind}', 'double_entry',
  'a second event inside the window is a typed refusal, also from another caregiver');
select is(tap.log(:g, :'circle', 'feeding', :'day1' || 'T12:00:00Z') #>> '{ok}', 'true', 'outside the window it is stored');

-- Roster: the guardian only, no account id.
select is(tap.roster(:w, :'circle') #>> '{error,kind}', 'not_found', 'a member reads no roster');
select is(jsonb_array_length(tap.roster(:g, :'circle') #> '{value,members}'), 2, 'the roster lists the two caregivers');
select ok(tap.roster(:g, :'circle')::text not like '%e3890000-0000-4000-8000-0000000000a2%', 'no account id leaves');
select member_id as wm from public.consent_circle_members where account_id = :w \gset
select member_id as gm from public.consent_circle_members where account_id = :g \gset

-- Endings.
create temp table ic as select tap.invite(:g, :'circle', 'vecin', '[{"category":"nappy","canWrite":false}]') r;
select r #>> '{value,invitationId}' as invitation from ic \gset
select is(tap.cancel(:w, :'invitation') #>> '{error,kind}', 'not_found', 'only the guardian cancels');
select is(tap.cancel(:g, :'invitation') #>> '{ok}', 'true', 'the guardian cancels an invitation');
select is(tap.accept(:s, (select r #>> '{value,code}' from ic)) #>> '{error,kind}', 'invitation_invalid',
  'the cancelled code does not work');
select is(tap.remove(:r, :'circle', :'wm') #>> '{error,kind}', 'not_found', 'a member removes nobody');
select is(tap.remove(:g, :'circle', :'gm') #>> '{error,kind}', 'not_found', 'the guardian''s membership is not removable');
select is(tap.leave(:g, :'circle') #>> '{error,code}', 'guardian', 'the guardian cannot leave');
select is(tap.leave(:s, :'circle') #>> '{error,kind}', 'not_found', 'leaving a circle one is not in');
select is(tap.remove(:g, :'circle', :'wm') #>> '{ok}', 'true', 'the guardian removes a caregiver');
select is(tap.seen(:w, 'consent_circle_events'), '0', 'who reads nothing at once');
select is(tap.log(:w, :'circle', 'feeding', :'day2' || 'T10:00:00Z') #>> '{error,kind}', 'not_found', 'and writes nothing');
select is((select count(*) from public.consent_circle_events), 3::bigint, 'what was recorded stays');
select is(tap.leave(:r, :'circle') #>> '{ok}', 'true', 'a member leaves');
select is(tap.seen(:r, 'consent_circle_events'), '0', 'and reads nothing');
select is((select count(*) from public.consent_circle_permissions where account_id in (:w, :r)), 0::bigint,
  'no permission is left behind');

-- A caregiver's account is deleted: the guardian's child keeps the events.
delete from public.identity_profiles where id = :w;
select is((select count(*) from public.consent_circle_events), 3::bigint, 'events survive the caregiver''s deletion');
select is((select count(*) from public.consent_circle_events where actor_id is null and recorded_role = 'bona'), 1::bigint,
  'with the recorder unlinked and the role kept');
select is(tap.seen(:g, 'consent_circle_events'), '3', 'the guardian still reads them');
select is(jsonb_array_length(private.export_account(:g) #> '{value,tables,consent_circle_events}'), 3,
  'the guardian''s access copy holds the events others recorded');
select is((select count(*) from jsonb_array_elements(
    private.export_account(:g) #> '{value,tables,consent_circle_events}') e
   where e ? 'actor_id' or not e ? 'recordedByMe'), 0::bigint, 'and names no recorder, only whether it was the guardian');

delete from public.identity_profiles where id = :g;
select is((select count(*) from public.consent_circle_events), 0::bigint, 'events go with the guardian');
select is((select count(*) from public.consent_circle_invitations), 0::bigint, 'and the invitations');

select * from finish();
rollback;
