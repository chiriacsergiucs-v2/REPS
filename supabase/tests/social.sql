-- Friends and support groups (Tasks 403, 404; Epic 177), migrations 20261231161000 and 20261231161100. Own rows only, no
-- client write, a request needs acceptance before anything shows, leaving ends access at once, denied equals not found.
-- T-010, T-013, T-017, T-018, T-020. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(51);

select tap.new_account('e4030000-0000-4000-8000-0000000000a1', 'soc-a@example.test');
select tap.new_account('e4030000-0000-4000-8000-0000000000a2', 'soc-b@example.test');
select tap.new_account('e4030000-0000-4000-8000-0000000000a3', 'soc-c@example.test');
\set a '''e4030000-0000-4000-8000-0000000000a1'''
\set b '''e4030000-0000-4000-8000-0000000000a2'''
\set c '''e4030000-0000-4000-8000-0000000000a3'''
update public.identity_profiles set display_name = 'Ana' where id = :a;
update public.identity_profiles set display_name = 'Bogdan' where id = :b;

create function tap.call(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql) -> 'value' $$;
create function tap.code(p_sub uuid) returns text language sql as $$
  select tap.call(p_sub, 'select public.social_get_friend_code(gen_random_uuid())') #>> '{value,code}' $$;
create function tap.req(p_sub uuid, p_code text, p_share boolean, p_op uuid default gen_random_uuid()) returns jsonb
language sql as $$
  select tap.call(p_sub, format('select public.social_request_friend(%L::uuid, %L, %L::boolean)', p_op, p_code, p_share)) $$;
create function tap.acc(p_sub uuid, p_id uuid, p_share boolean) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.social_accept_friend(gen_random_uuid(), %L::uuid, %L::boolean)', p_id, p_share)) $$;
create function tap.unfriend(p_sub uuid, p_id uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.social_remove_friend(gen_random_uuid(), %L::uuid)', p_id)) $$;
create function tap.vis(p_sub uuid, p_id uuid, p_v text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.social_set_friend_visibility(gen_random_uuid(), %L::uuid, %L)', p_id, p_v)) $$;
create function tap.mkgroup(p_sub uuid, p_name text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.social_create_group(gen_random_uuid(), %L)', p_name)) $$;
create function tap.inv(p_sub uuid, p_group uuid, p_friend uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.social_invite_to_group(gen_random_uuid(), %L::uuid, %L::uuid)', p_group, p_friend)) $$;
create function tap.join_g(p_sub uuid, p_group uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.social_join_group(gen_random_uuid(), %L::uuid)', p_group)) $$;
create function tap.leave_g(p_sub uuid, p_group uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.social_leave_group(gen_random_uuid(), %L::uuid)', p_group)) $$;
create function tap.kick(p_sub uuid, p_group uuid, p_member uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.social_remove_group_member(gen_random_uuid(), %L::uuid, %L::uuid)', p_group, p_member)) $$;
create function tap.grp(p_sub uuid, p_group uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.social_get_group(%L::uuid)', p_group)) $$;
create function tap.friend(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select public.social_overview()') #> '{value,friends,0}' $$;
create function tap.seen(p_sub uuid, p_table text) returns text language sql as $$
  select tap.call(p_sub, format('select to_jsonb(count(*)) from public.%I', p_table)) #>> '{}' $$;

create temp table t(name text) on commit drop;
insert into t values ('social_friend_codes'), ('social_friendships'), ('social_groups'), ('social_group_members');
select ok((select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace
  and relname in (select name from t)), '403 (1) row-level security is on');
select ok(not exists (select 1 from t cross join unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'public.' || t.name, 'INSERT, UPDATE, DELETE, TRUNCATE')), '403 (1) no client write grant');
select ok((select bool_and(proconfig::text like '%search_path=%') from pg_proc where proname like 'social\_%'),
  '404 (4) every social function sets a fixed search path');
select is(tap.as_role('anon', null, 'select public.social_overview()') ->> 'sqlstate', '42501', 'T-020 anon is refused');
select is(tap.call(null, 'select public.social_overview()') #>> '{error,kind}', 'unauthenticated', 'no actor is refused');

select tap.code(:a) as ca \gset
select tap.code(:b) as cb \gset
select tap.code(:c) as cc \gset
select is(tap.code(:a), :'ca', 'the code stays the same');
select is(tap.req(:a, 'ffffffffffffffff', true) #>> '{error,kind}', 'not_found', 'an unknown code');
select is(tap.req(:a, :'ca', true) #>> '{error,code}', 'own_code', 'no request to oneself');
create temp table rq as select tap.req(:a, :'cb', true, 'e4030000-0000-4000-8000-000000000001') r;
select is((select r ->> 'ok' from rq), 'true', 'a request is sent');
select is(tap.req(:a, :'cb', true, 'e4030000-0000-4000-8000-000000000001'), (select r from rq), 'a replay answers the first result');
select is(tap.req(:b, :'ca', true) #>> '{error,code}', 'already_linked', 'one link per pair');
select r #>> '{value,friendshipId}' as f from rq \gset

-- 404 (1): nothing is visible before acceptance.
select isnt(tap.friend(:b) ->> 'name', null, 'a received request shows the sender''s shared name (owner 2026-12-26)');
select is(tap.friend(:a) ->> 'name', null, '404 (1) on neither side');
select is(tap.seen(:a, 'social_friendships'), '1', '403 (2) a person reads only their own side');
select is(tap.seen(:c, 'social_friendships'), '0', 'T-018 a stranger reads nothing');
select is(tap.acc(:a, :'f', true) #>> '{error,kind}', 'not_found', 'the sender cannot accept');
select is(tap.acc(:c, :'f', true) #>> '{error,kind}', 'not_found', '404 (3) nor can a stranger');
select is(tap.acc(:c, gen_random_uuid(), true) #>> '{error,kind}', 'not_found', '404 (3) a missing link answers the same');
select is(tap.acc(:b, :'f', false) #>> '{ok}', 'true', 'the receiver accepts, sharing no name');
select is(tap.friend(:b) ->> 'name', 'Ana', 'the shared name shows after acceptance');
select is(tap.friend(:a) ->> 'name', null, 'a name not shared stays hidden');
select is(tap.vis(:b, :'f', 'name') #>> '{ok}', 'true', 'the receiver chooses to share');
select is(tap.friend(:a) ->> 'name', 'Bogdan', 'and the name shows');
select is(tap.vis(:a, :'f', 'journal') #>> '{error,field}', 'visibility', 'no other visibility exists');
select is(tap.vis(:c, :'f', 'name') #>> '{error,kind}', 'not_found', 'a stranger sets nothing');

-- Groups.
select is(tap.mkgroup(:a, '  ') #>> '{error,code}', 'required', 'a blank group name');
select is(tap.mkgroup(:a, repeat('x', 65)) #>> '{error,code}', 'too_long', 'a long group name');
select tap.mkgroup(:a, 'Alergare') #>> '{value,groupId}' as g \gset
select is(tap.join_g(:c, :'g') #>> '{error,kind}', 'not_found', '403 (3) a person cannot add themselves');
select is(tap.grp(:c, :'g') #>> '{error,kind}', 'not_found', 'a group one may not see');
select is(tap.grp(:c, gen_random_uuid()) #>> '{error,kind}', 'not_found', 'reads like a missing one');
select is(tap.inv(:b, :'g', :'f') #>> '{error,kind}', 'not_found', 'only the owner invites');
select is(tap.inv(:a, :'g', gen_random_uuid()) #>> '{error,kind}', 'not_found', 'only an accepted friend');
select is(tap.inv(:a, :'g', :'f') #>> '{ok}', 'true', 'the owner invites the friend');
select is(tap.inv(:a, :'g', :'f') #>> '{error,code}', 'already_member', 'once');
select is(tap.grp(:b, :'g') #>> '{error,kind}', 'not_found', 'an invitation does not open the group');
select is(tap.seen(:b, 'social_groups'), '0', '403 (2) an invited person reads no group row');
select is(tap.join_g(:b, :'g') #>> '{ok}', 'true', 'the friend joins');
select is(tap.seen(:b, 'social_groups'), '1', 'and reads the group');
select is(tap.seen(:b, 'social_group_members'), '1', 'but only their own membership row');
select is(jsonb_array_length(tap.grp(:b, :'g') #> '{value,members}'), 2, 'the function lists the members');
select ok(tap.grp(:b, :'g')::text not like '%e4030000-0000-4000-8000%', 'no account id leaves');
select is(tap.leave_g(:b, :'g') #>> '{ok}', 'true', 'the member leaves');
select is(tap.grp(:b, :'g') #>> '{error,kind}', 'not_found', '404 (2) access ends at once');
select is(tap.seen(:b, 'social_groups'), '0', '404 (2) the row read too');

-- The owner removes a member.
select tap.inv(:a, :'g', :'f');
select tap.join_g(:b, :'g');
select member_id as bm from public.social_group_members where account_id = :b \gset
select member_id as am from public.social_group_members where account_id = :a \gset
select is(tap.kick(:b, :'g', :'am') #>> '{error,kind}', 'not_found', 'a member removes nobody');
select is(tap.kick(:a, :'g', :'am') #>> '{error,kind}', 'not_found', 'the owner row is not removable');
select is(tap.kick(:a, :'g', :'bm') #>> '{ok}', 'true', 'the owner removes a member');
select is(tap.grp(:b, :'g') #>> '{error,kind}', 'not_found', 'who no longer reads the group');

-- Removing a friend ends both sides and the open invitation.
select tap.inv(:a, :'g', :'f');
select is(tap.unfriend(:b, :'f') #>> '{ok}', 'true', 'a friend is removed');
select is((select count(*) from public.social_friendships), 0::bigint, 'both sides go');
select is((select count(*) from public.social_group_members where account_id = :b), 0::bigint, 'and the open invitation');

select * from finish();
rollback;
