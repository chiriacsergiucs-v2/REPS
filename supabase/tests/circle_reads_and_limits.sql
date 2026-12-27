-- Circle reads after a withdrawn health consent, hidden account ids, the event time bounds, the member limit and the
-- access copy without the block record (migrations 20261231210000 and 20261231210100; owner decisions 2026-12-26).
-- T-010, T-018, T-020. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(32);

select tap.new_account('e5c10000-0000-4000-8000-0000000000a1', 'reads-guardian@example.test');
select tap.new_account('e5c10000-0000-4000-8000-0000000000a2', 'reads-writer@example.test');
select tap.new_account('e5c10000-0000-4000-8000-0000000000a3', 'reads-reader@example.test');
select tap.new_account('e5c10000-0000-4000-8000-0000000000a4', 'reads-stranger@example.test');
\set g '''e5c10000-0000-4000-8000-0000000000a1'''
\set w '''e5c10000-0000-4000-8000-0000000000a2'''
\set r '''e5c10000-0000-4000-8000-0000000000a3'''
\set s '''e5c10000-0000-4000-8000-0000000000a4'''

create function tap.call(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql) -> 'value' $$;
create function tap.cmd(p_sub uuid, p_fn text, p_args text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.%s(gen_random_uuid()%s)', p_fn, p_args)) $$;
create function tap.events(p_sub uuid, p_profile uuid, p_limit text default '100') returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.consent_circle_events_list(%L::uuid, %s)', p_profile, p_limit)) $$;
create function tap.log(p_sub uuid, p_circle uuid, p_kind text, p_at timestamptz) returns jsonb language sql as $$
  select tap.cmd(p_sub, 'feeding_log_event', format(', %L::uuid, %L, %L::timestamptz', p_circle, p_kind, p_at)) $$;
create function tap.invite(p_circle uuid, p_perms text) returns text language sql as $$
  select tap.cmd('e5c10000-0000-4000-8000-0000000000a1', 'consent_invite_member',
    format(', %L::uuid, ''bona'', %L::jsonb', p_circle, p_perms)) #>> '{value,code}' $$;

select tap.cmd(:g, 'consent_create_circle', ', ''mama''') as made \gset
select :'made'::jsonb #>> '{value,circleId}' as circle, :'made'::jsonb #>> '{value,profileId}' as profile \gset
select tap.cmd(:w, 'consent_accept_circle_invitation',
  format(', %L', tap.invite(:'circle', '[{"category":"feeding","canWrite":true}]')));
select tap.cmd(:r, 'consent_accept_circle_invitation',
  format(', %L', tap.invite(:'circle', '[{"category":"feeding","canWrite":false}]')));

-- SEC-5: the time bounds, on both sides of each limit.
select is(tap.log(:w, :'circle', 'feeding', now() + interval '24 hours') ->> 'ok', 'true', '24 hours ahead is saved');
select is(tap.log(:w, :'circle', 'feeding', now() + interval '24 hours 1 second') -> 'error',
  '{"kind":"invalid","field":"occurredAt","code":"out_of_range"}'::jsonb, 'later than that is a typed refusal');
select is(tap.log(:g, :'circle', 'nappy', now() - interval '1 year') ->> 'ok', 'true', 'one year back is saved');
select is(tap.log(:g, :'circle', 'nappy', now() - interval '1 year 1 second') #>> '{error,code}', 'out_of_range',
  'older than that is refused');

-- SEC-3: who recorded an event is answered as mine or not mine; no account id leaves.
select is(tap.events(:g, :'profile') #> '{value,events,0,recordedByMe}', 'false'::jsonb,
  'the newest event first, recorded by another member');
select is(tap.events(:g, :'profile') #> '{value,events,1,recordedByMe}', 'true'::jsonb, 'then the guardian''s own');
select is(tap.events(:g, :'profile') #>> '{value,events,0,recordedRole}', 'bona', 'with the recorder''s role');
select ok(tap.events(:g, :'profile')::text not like '%e5c10000-0000-4000-8000-0000000000a2%', 'and no account id');
select is(jsonb_array_length(tap.events(:r, :'profile') #> '{value,events}'), 1, 'a reader sees only the granted kind');
select is(tap.events(:s, :'profile') #> '{value,events}', '[]'::jsonb, 'T-018 a stranger sees nothing');
select is(jsonb_array_length(tap.events(:g, :'profile', '1') #> '{value,events}'), 1, 'the limit applies');
select is(tap.events(:g, :'profile', '0') #>> '{error,code}', 'out_of_range', 'a limit of 0 is refused');
select is(tap.events(:g, :'profile', '101') #>> '{error,code}', 'out_of_range', 'a limit over 100 is refused');
select is(tap.events(:g, :'profile', 'null') #>> '{error,code}', 'out_of_range', 'a missing limit is refused');
select is(tap.events(null, :'profile') #>> '{error,kind}', 'unauthenticated', 'no actor is refused');
select is(tap.as_role('anon', null, format('select public.consent_circle_events_list(%L::uuid, 1)', :'profile'))
  ->> 'sqlstate', '42501', 'T-020 anon cannot call it');
select is(tap.as_role('authenticated', :g, 'select to_jsonb(actor_id) from public.consent_circle_events limit 1')
  ->> 'sqlstate', '42501', 'the recorder''s account id is not selectable');

-- SEC-1: a withdrawn guardian consent closes reads and writes for everyone; a new one opens them.
update public.identity_health_consents set withdrawn_at = now() where account_id = :g and withdrawn_at is null;
select is(tap.events(:g, :'profile') #> '{value,events}', '[]'::jsonb, 'after the withdrawal the guardian reads nothing');
select is(tap.events(:r, :'profile') #> '{value,events}', '[]'::jsonb, 'nor does a member');
select is(tap.call(:r, 'select to_jsonb(count(*)) from public.consent_circle_events'), '0'::jsonb,
  'nor through the table');
select is(tap.log(:w, :'circle', 'feeding', now()) #>> '{error,kind}', 'consent_required',
  'a permitted member learns that the consent is missing');
select is(tap.log(:r, :'circle', 'feeding', now()) #>> '{error,kind}', 'not_found', 'a read-only member does not');
select is(tap.log(:s, :'circle', 'feeding', now()) #>> '{error,kind}', 'not_found', 'nor does a stranger');
select is(tap.cmd(:g, 'consent_delete_event', format(', %L::uuid',
  (select id from public.consent_circle_events where kind = 'nappy'))) ->> 'ok', 'true', 'the guardian can still delete');
insert into public.identity_health_consents (account_id, text_version, created_operation_id)
values (:g, private.health_consent_version(), gen_random_uuid());
select is(jsonb_array_length(tap.events(:r, :'profile') #> '{value,events}'), 1, 'a new consent opens the reads again');

-- SEC-5: at most 20 members, the guardian included. Three are in; 17 more fill the circle.
select tap.new_account(('e5c10000-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid,
  'reads-m' || n || '@example.test') from generate_series(1, 17) n;
insert into public.consent_circle_members (circle_id, account_id, role)
select :'circle'::uuid, ('e5c10000-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid, 'ruda'
  from generate_series(1, 16) n;
select tap.invite(:'circle', '[{"category":"feeding","canWrite":false}]') as last_code \gset
select tap.invite(:'circle', '[{"category":"feeding","canWrite":false}]') as over_code \gset
select is(tap.cmd('e5c10000-0000-4000-8000-000000000117', 'consent_accept_circle_invitation', format(', %L', :'last_code'))
  ->> 'ok', 'true', 'the 20th member joins');
select is(tap.cmd(:s, 'consent_accept_circle_invitation', format(', %L', :'over_code')) -> 'error',
  '{"kind":"invalid","field":"circle","code":"too_many"}'::jsonb, 'a 21st is a typed refusal');
select is(tap.cmd(:r, 'consent_accept_circle_invitation', format(', %L', :'over_code')) #>> '{error,kind}',
  'already_connected', 'a member of a full circle is told so');
select is((select accepted_at from public.consent_circle_invitations
  where code_hash = extensions.digest(:'over_code', 'sha256')), null::timestamptz, 'and the refused code stays unused');

-- SEC-4: the access copy names a block only to the person who made it.
insert into public.social_blocks (block_id, account_id, blocker) values
  ('e5c10000-0000-4000-8000-00000000000b', :r, true), ('e5c10000-0000-4000-8000-00000000000b', :s, false);
select is(jsonb_array_length(private.export_account(:r) #> '{value,tables,social_blocks}'), 1, 'the blocker''s copy has it');
select is(private.export_account(:s) #> '{value,tables,social_blocks}', '[]'::jsonb, 'the blocked person''s does not');
select ok(private.export_account(:s) #> '{value,tables}' ? 'identity_health_consents', 'and the rest of the copy is there');

select * from finish();
rollback;
