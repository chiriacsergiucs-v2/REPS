-- security_limits_and_deletes (migration 20261231170000; owner decisions 2026-12-26): guardian deletes, the health
-- consent gate, length and count limits, a new friend code, blocking. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(25);

select tap.new_account('e5ec0000-0000-4000-8000-0000000000a1', 'lim-a@example.test');
select tap.new_account('e5ec0000-0000-4000-8000-0000000000a2', 'lim-b@example.test');
select tap.new_account_without_consent('e5ec0000-0000-4000-8000-0000000000a3', 'lim-c@example.test');
\set a '''e5ec0000-0000-4000-8000-0000000000a1'''
\set b '''e5ec0000-0000-4000-8000-0000000000a2'''
\set n '''e5ec0000-0000-4000-8000-0000000000a3'''
update public.identity_profiles set display_name = 'Ana' where id = :a;

create function tap.call(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql) -> 'value' $$;
create function tap.cmd(p_sub uuid, p_fn text, p_args text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.%s(gen_random_uuid()%s)', p_fn, p_args)) $$;

-- Care Circle deletes.
select tap.cmd(:a, 'consent_create_circle', ', ''mama''') #>> '{value,circleId}' as circle \gset
select tap.cmd(:a, 'feeding_log_event', format(', %L::uuid, ''feeding'', now()', :'circle')) #>> '{value,eventId}' as event \gset
select is(tap.cmd(:b, 'consent_delete_event', format(', %L::uuid', :'event')) #>> '{error,kind}', 'not_found',
  'another account cannot delete an event');
select is(tap.cmd(:b, 'consent_delete_circle', format(', %L::uuid', :'circle')) #>> '{error,kind}', 'not_found',
  'another account cannot delete a circle');
select is(tap.cmd(:a, 'consent_delete_event', format(', %L::uuid', :'event')) ->> 'ok', 'true', 'the guardian deletes an event');
select is((select count(*)::int from public.consent_circle_events), 0, 'the event is gone');
select is(tap.cmd(:a, 'consent_delete_circle', format(', %L::uuid', :'circle')) ->> 'ok', 'true', 'the guardian deletes the circle');
select is((select count(*)::int from public.consent_circles)
  + (select count(*)::int from public.identity_dependent_profiles where account_id = :a), 0,
  'the circle and the child profile are gone');

-- Health consent: a guardian without it cannot record a child event.
select tap.cmd(:n, 'consent_create_circle', ', ''tata''') #>> '{value,circleId}' as bare \gset
select is(tap.cmd(:n, 'feeding_log_event', format(', %L::uuid, ''feeding'', now()', :'bare')) #>> '{error,kind}',
  'consent_required', 'no health consent, no child event');
select is(tap.cmd(:b, 'feeding_log_event', format(', %L::uuid, ''feeding'', now()', :'bare')) #>> '{error,kind}',
  'not_found', 'a stranger learns nothing about the guardian''s consent');
select is(tap.cmd(:n, 'coaching_answer_questionnaire', ', gen_random_uuid(), current_date, ''{a}''::text[], 1')
  #>> '{error,kind}', 'consent_required', 'no health consent, no questionnaire answer');

-- Count limits.
select tap.cmd(:a, 'consent_create_circle', ', ''mama''') from generate_series(1, 5);
select is(tap.cmd(:a, 'consent_create_circle', ', ''mama''') #>> '{error,code}', 'too_many', 'a sixth circle is refused');
select tap.cmd(:a, 'social_create_group', ', ''g''') from generate_series(1, 20);
select is(tap.cmd(:a, 'social_create_group', ', ''g''') #>> '{error,code}', 'too_many', 'a 21st group is refused');
select id as c1 from public.consent_circles c where exists (select 1 from public.identity_dependent_profiles d
  where d.id = c.subject_profile_id and d.account_id = :a) limit 1 \gset
select tap.cmd(:a, 'consent_invite_member', format(', %L::uuid, ''x'', ''[{"category":"feeding","canWrite":false}]''::jsonb', :'c1'))
  from generate_series(1, 20);
select is(tap.cmd(:a, 'consent_invite_member', format(', %L::uuid, ''x'', ''[{"category":"feeding","canWrite":false}]''::jsonb', :'c1'))
  #>> '{error,code}', 'too_many', 'a 21st open invitation is refused');

-- Friend code, request name, block.
select tap.cmd(:a, 'social_get_friend_code', '') #>> '{value,code}' as ca \gset
select tap.cmd(:b, 'social_get_friend_code', '') #>> '{value,code}' as cb \gset
select tap.cmd(:a, 'social_rotate_friend_code', '') #>> '{value,code}' as ca2 \gset
select isnt(:'ca2'::text, :'ca'::text, 'a new code differs');
select is(tap.cmd(:b, 'social_request_friend', format(', %L, false', :'ca')) #>> '{error,kind}', 'not_found',
  'the old code no longer works');
select is(tap.cmd(:a, 'social_request_friend', format(', %L, true', :'cb')) ->> 'ok', 'true', 'a sends a request');
select is(tap.call(:b, 'select public.social_overview()') #>> '{value,friends,0,name}', 'Ana',
  'the receiver sees the shared name');
select tap.call(:b, 'select public.social_overview()') #>> '{value,friends,0,friendshipId}' as f \gset
select is(tap.cmd(:b, 'social_block_friend', format(', %L::uuid', :'f')) ->> 'ok', 'true', 'the receiver blocks');
select is((select count(*)::int from public.social_friendships), 0, 'the request is gone');
select is(tap.cmd(:a, 'social_request_friend', format(', %L, true', :'cb')) #>> '{error,kind}', 'not_found',
  'a blocked sender gets the unknown-code answer');
select is(jsonb_array_length(tap.call(:a, 'select public.social_overview()') #> '{value,blocked}'), 0,
  'the blocked side lists nothing');
select tap.call(:b, 'select public.social_overview()') #>> '{value,blocked,0,blockId}' as k \gset
select is(tap.cmd(:a, 'social_unblock', format(', %L::uuid', :'k')) #>> '{error,kind}', 'not_found',
  'the blocked side cannot unblock');
select is(tap.cmd(:b, 'social_unblock', format(', %L::uuid', :'k')) ->> 'ok', 'true', 'the blocker unblocks');
select is(tap.cmd(:a, 'social_request_friend', format(', %L, true', :'cb')) ->> 'ok', 'true', 'then a request works');
select is(tap.as_role('authenticated', :a, 'select count(*) from public.social_blocks') ->> 'sqlstate', '42501',
  'no client reads blocks');

-- Deleting an account removes both sides of its blocks.
select tap.call(:b, 'select public.social_overview()') #>> '{value,friends,0,friendshipId}' as f2 \gset
select tap.cmd(:b, 'social_block_friend', format(', %L::uuid', :'f2'));
delete from public.identity_profiles where id = :b;
select is((select count(*)::int from public.social_blocks), 0, 'a deleted account leaves no block row');

select * from finish();
rollback;
