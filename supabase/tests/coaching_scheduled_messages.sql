-- Scheduled trainer messages (Task 297, PT-549, PF-128; coaching_schedule_message, coaching_edit_scheduled_message,
-- private.coaching_dispatch_due_messages; PA-005, PA-009): migrations 20261222050100, 20261231090200 (Task 806) and
-- 20261231095900 (at least one shared category, owner decision 2026-12-23).
-- Repeated dispatch calls within the 15-minute lease claim a due message once and a second call returns nothing; a claim
-- sets claimed_at, never sent_at (Questions 848, 849); a message whose relationship is no longer accepted is not claimed; only
-- the trainer of an accepted relationship schedules or edits it, and not once it is claimed; a client, another trainer and
-- anon read no row; no function logs the body (T-181); the same operation id stores one row. Synthetic accounts only
-- (FX-01, FX-02, FX-04); the trainer fixture's relationships r2..r4 belong to trainer T. A relationship can only be
-- `accepted` today (check on `state`, OPEN-318), so the check is dropped inside this transaction to model its ending.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(80);

create function tap.sched(p_sub uuid, p_op uuid, p_rel uuid, p_body text, p_at text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_schedule_message(%L::uuid, %L::uuid, %L, %L::timestamptz)', p_op, p_rel, p_body, p_at));
$$;
create function tap.sedit(p_sub uuid, p_op uuid, p_msg uuid, p_base int, p_body text, p_at text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_edit_scheduled_message(%L::uuid, %L::uuid, %L::int, %L, %L::timestamptz)',
    p_op, p_msg, p_base, p_body, p_at));
$$;
create function tap.msg_id(p_body text) returns uuid language sql as $$
  select id from public.coaching_scheduled_messages where body = p_body $$;
create function tap.rows_of(p_trainer uuid) returns bigint language sql as $$
  select count(*) from public.coaching_scheduled_messages where trainer_id = p_trainer $$;
-- The scheduler has no API subject.
create function tap.dispatch(p_limit int default 50) returns jsonb language sql as $$
  select set_config('request.jwt.claim.sub', '', true);
  select private.coaching_dispatch_due_messages(p_limit) $$;
create function tap.ids_of(p_dispatched jsonb) returns text language sql as $$
  select coalesce(string_agg(e ->> 'body', ',' order by e ->> 'body'), '') from jsonb_array_elements(p_dispatched) e $$;
\set missing '''7e7e0000-0000-4000-8000-0000000000ff'''

-- Authorization first (T-020, T-187).
select is(tap.as_role('anon', null, $$ select public.coaching_schedule_message(gen_random_uuid(), gen_random_uuid(), 'x', now()) $$)
          ->> 'sqlstate', '42501', 'T-020 an anonymous schedule is refused');
select is(tap.as_role('anon', null, $$ select public.coaching_edit_scheduled_message(gen_random_uuid(), gen_random_uuid(), 1, 'x', now()) $$)
          ->> 'sqlstate', '42501', 'T-020 an anonymous edit is refused');
select is(tap.sched(null, '2970e000-0000-4000-8000-000000000001', :r2, 'x', '2099-01-01T08:00:00Z') #>> '{error,kind}', 'unauthenticated',
  'T-020 a schedule without a signed-in actor is refused');
select is(tap.sched(:t, null, :r2, 'x', '2099-01-01T08:00:00Z') #> '{error}', '{"kind": "invalid", "field": "operationId", "code": "required"}'::jsonb,
  'a missing operation id is invalid');

-- The trainer of an accepted relationship schedules (T-181: the body carries a marker).
create temp table s1 as select tap.sched(:t, '2970e000-0000-4000-8000-000000000010', :r2, '  ' || tap.marker(1) || ' Salut  ', '2099-01-01T08:00:00Z') as r;
select is((select r #>> '{ok}' from s1), 'true', 'the trainer of an accepted relationship schedules a message');
select ok((select r #>> '{value,body}' = tap.marker(1) || ' Salut' and r #>> '{value,revision}' = '1' and r #>> '{value,sentAt}' is null from s1),
  'the body is stored trimmed at revision 1 with no sentAt');
select is((select count(*) from public.coaching_scheduled_messages where created_operation_id = '2970e000-0000-4000-8000-000000000010'),
  1::bigint, 'one row is stored');
select ok((select m.client_id = '7e000000-0000-4000-8000-0000000000c2' and m.trainer_id = '7e000000-0000-4000-8000-0000000000a1'
             and m.send_at = '2099-01-01T08:00:00Z'::timestamptz and m.sent_at is null
           from public.coaching_scheduled_messages m where m.created_operation_id = '2970e000-0000-4000-8000-000000000010'),
  'the row names the client and the trainer of the relationship, the send time and no sent_at');

-- T-020: the same operation id stores one row.
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000010', :r2, '  ' || tap.marker(1) || ' Salut  ', '2099-01-01T08:00:00Z'),
  (select r from s1), 'T-020 the same operation id answers the first result');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000a1'), 1::bigint, 'T-020 the retry stored no second row');
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000010', :r2, 'Alt text', '2099-01-01T08:00:00Z') #>> '{error,kind}',
  'operation_conflict', 'T-020 the same id with another body is operation_conflict');

-- Who may not schedule: denied and missing answer the same (T-187).
select is(tap.sched(:c2, '2970e000-0000-4000-8000-000000000020', :r2, 'x', '2099-01-01T08:00:00Z') #> '{error}', '{"kind": "denied"}'::jsonb,
  'T-187 the client of the relationship cannot schedule');
select is(tap.sched(:t2, '2970e000-0000-4000-8000-000000000021', :r2, 'x', '2099-01-01T08:00:00Z') #> '{error}', '{"kind": "denied"}'::jsonb,
  'T-187 another trainer cannot schedule on the relationship');
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000022', :missing, 'x', '2099-01-01T08:00:00Z') #> '{error}', '{"kind": "denied"}'::jsonb,
  'T-187 a missing relationship answers the same denied');
select is(tap.sched(:c4, '2970e000-0000-4000-8000-000000000023', :r4, 'x', '2099-01-01T08:00:00Z'),
  tap.sched(:c4, '2970e000-0000-4000-8000-000000000024', :missing, 'x', '2099-01-01T08:00:00Z'),
  'T-187 denied and missing are one and the same answer');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000a1'), 1::bigint, 'the refused schedules stored nothing');
select is((select count(*) from public.coaching_scheduled_messages where trainer_id <> '7e000000-0000-4000-8000-0000000000a1'), 0::bigint,
  'no row was stored for any other account');

-- Refusals: values.
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000030', :r2, '   ', '2099-01-01T08:00:00Z') #> '{error}',
  '{"kind": "invalid", "field": "body", "code": "empty"}'::jsonb, 'a blank body is invalid');
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000031', :r2, null, '2099-01-01T08:00:00Z') #>> '{error,code}', 'empty', 'a null body is invalid');
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000032', :r2, 'x', null) #> '{error}',
  '{"kind": "invalid", "field": "sendAt", "code": "required"}'::jsonb, 'a missing send time is invalid');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000a1'), 1::bigint, 'the invalid schedules stored nothing');

-- Reads: the trainer reads the message; the client, another trainer and anon read none (T-010, T-013).
select is(tap.call(:t, 'select to_jsonb(count(*)) from public.coaching_scheduled_messages'), '1'::jsonb, 'the trainer reads the message she wrote');
select is(tap.call(:c2, 'select to_jsonb(count(*)) from public.coaching_scheduled_messages'), '0'::jsonb, 'T-010 the client reads no scheduled message');
select is(tap.call(:t2, 'select to_jsonb(count(*)) from public.coaching_scheduled_messages'), '0'::jsonb, 'T-013 another trainer reads no scheduled message');
select is(tap.call(:c4, 'select to_jsonb(count(*)) from public.coaching_scheduled_messages'), '0'::jsonb, 'T-013 another client reads no scheduled message');
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.coaching_scheduled_messages') ->> 'sqlstate', '42501', 'T-013 anon reads no scheduled message');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'public.coaching_scheduled_messages', 'INSERT, UPDATE, DELETE, TRUNCATE')),
  'T-017 client roles hold no write grant on the table');
select is(tap.as_role('authenticated', :t, $$ with u as (update public.coaching_scheduled_messages set body = 'direct' returning 1)
  select to_jsonb(count(*)) from u $$) ->> 'sqlstate', '42501', 'T-017 a direct update is refused');

-- Edit.
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000040', tap.msg_id(tap.marker(1) || ' Salut'), 1, ' Mesaj nou ', '2099-02-01T09:30:00Z')
          #> '{value,body}', '"Mesaj nou"'::jsonb, 'the author edits the body');
select is((select jsonb_build_array(revision, send_at = '2099-02-01T09:30:00Z'::timestamptz, sent_at)
           from public.coaching_scheduled_messages where body = 'Mesaj nou'), '[2, true, null]'::jsonb,
  'the edit moves the send time and stores revision 2');
select ok((select edited_at is not null from public.coaching_scheduled_messages where body = 'Mesaj nou'), 'the edit sets edited_at');
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000040', tap.msg_id('Mesaj nou'), 1, ' Mesaj nou ', '2099-02-01T09:30:00Z') #>> '{value,revision}', '2',
  'T-020 the same operation id returns the first edit');
select is((select revision from public.coaching_scheduled_messages where body = 'Mesaj nou'), 2, 'T-020 the replay added no revision');
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000041', tap.msg_id('Mesaj nou'), 1, 'Alt text', '2099-02-01T09:30:00Z') #>> '{error,kind}',
  'stale_revision', 'a stale base revision is stale_revision');
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000042', tap.msg_id('Mesaj nou'), 1, 'Alt text', '2099-02-01T09:30:00Z') #>> '{error,current,body}',
  'Mesaj nou', 'the stale answer carries the current message');
select is(tap.sedit(:c2, '2970e000-0000-4000-8000-000000000043', tap.msg_id('Mesaj nou'), 2, 'Client', '2099-02-01T09:30:00Z') #> '{error}',
  '{"kind": "denied"}'::jsonb, 'T-187 the client cannot edit');
select is(tap.sedit(:t2, '2970e000-0000-4000-8000-000000000044', tap.msg_id('Mesaj nou'), 2, 'Alt antrenor', '2099-02-01T09:30:00Z') #> '{error}',
  '{"kind": "denied"}'::jsonb, 'T-187 another trainer cannot edit');
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000045', '7e7e0000-0000-4000-8000-0000000000ee', 2, 'x', '2099-02-01T09:30:00Z') #> '{error}',
  '{"kind": "denied"}'::jsonb, 'T-187 a missing message answers the same denied');
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000046', tap.msg_id('Mesaj nou'), 2, '  ', '2099-02-01T09:30:00Z') #>> '{error,code}', 'empty',
  'an edit to a blank body is invalid');
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000047', tap.msg_id('Mesaj nou'), 2, 'x', null) #>> '{error,field}', 'sendAt', 'an edit with no send time is invalid');
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000048', tap.msg_id('Mesaj nou'), null, 'x', '2099-02-01T09:30:00Z') #>> '{error,field}', 'baseRevision',
  'an edit with no base revision is invalid');
select is((select body from public.coaching_scheduled_messages where created_operation_id = '2970e000-0000-4000-8000-000000000010'), 'Mesaj nou',
  'the refused edits changed nothing');

-- Dispatch: due messages of three relationships; the relationship r2 ends before the claim.
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000050', :r3, 'due-1', '2020-01-01T08:00:00Z') #>> '{ok}', 'true', 'a message already due is scheduled on r3');
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000051', :r4, 'due-2', '2020-01-02T08:00:00Z') #>> '{ok}', 'true', 'a message already due is scheduled on r4');
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000052', :r2, 'due-ended', '2020-01-03T08:00:00Z') #>> '{ok}', 'true', 'a message already due is scheduled on r2');
select is(tap.dispatch(0), '[]'::jsonb, 'a limit of 0 claims nothing');
select is((select count(*) from public.coaching_scheduled_messages where sent_at is not null), 0::bigint, 'nothing is marked sent yet');

do $end$
declare c text;
begin
  select conname into c from pg_constraint where conrelid = 'public.consent_relationships'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) like '%state%';
  execute format('alter table public.consent_relationships drop constraint %I', c);
  update public.consent_relationships set state = 'ended' where id = '7e7e0000-0000-4000-8000-0000000000c2';
end $end$;

select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000053', :r2, 'after-end', '2099-03-01T08:00:00Z') #> '{error}', '{"kind": "denied"}'::jsonb,
  'a relationship that is no longer accepted takes no new message');
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000054', tap.msg_id('Mesaj nou'), 2, 'dupa final', '2099-03-01T08:00:00Z') #> '{error}',
  '{"kind": "denied"}'::jsonb, 'and its messages can no longer be edited');
select is(tap.call(:t, 'select to_jsonb(count(*)) from public.coaching_scheduled_messages'), '2'::jsonb,
  'and the trainer no longer reads its messages (only the two of r3 and r4)');

select is(tap.ids_of(tap.dispatch(1)), 'due-1', 'a dispatch with limit 1 claims the earliest due message of an accepted relationship');
select is((select jsonb_build_array(revision, claimed_at is not null, sent_at is null) from public.coaching_scheduled_messages where body = 'due-1'), '[2, true, true]'::jsonb,
  'the claim sets claimed_at, not sent_at, and adds a revision');
create temp table d2 as select tap.dispatch() as v;
select is(tap.ids_of((select v from d2)), 'due-2', 'a second call claims only the other due message, never due-1 again');
select is((select (v #> '{0}') - 'id' - 'claimedAt' from d2), '{"body": "due-2", "clientId": "7e000000-0000-4000-8000-0000000000c4",
  "trainerId": "7e000000-0000-4000-8000-0000000000a1", "relationshipId": "7e7e0000-0000-4000-8000-0000000000c4"}'::jsonb,
  'the claimed message carries body, client, trainer and relationship for the channel');
select is(tap.dispatch(), '[]'::jsonb, 'a third call within the lease returns nothing: the claim happens once');
select is((select jsonb_build_array(count(*) filter (where claimed_at is not null), count(*) filter (where sent_at is not null))
  from public.coaching_scheduled_messages), '[2, 0]'::jsonb, 'two messages are claimed and none is marked sent');
select is((select claimed_at from public.coaching_scheduled_messages where body = 'due-ended'), null, 'a due message of an ended relationship is not claimed');
select is((select claimed_at from public.coaching_scheduled_messages where body = 'Mesaj nou'), null, 'a message not yet due is not claimed');

-- Not once claimed.
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000060', tap.msg_id('due-1'), 2, 'schimbat', '2099-03-01T08:00:00Z') #> '{error}',
  '{"kind": "invalid", "field": "sentAt", "code": "already_sent"}'::jsonb, 'a message cannot be edited once claimed');
select is((select body from public.coaching_scheduled_messages where created_operation_id = '2970e000-0000-4000-8000-000000000050'), 'due-1',
  'the refused edit changed nothing');

-- The dispatch function is not an API function.
select is(tap.as_role('authenticated', :t, 'select private.coaching_dispatch_due_messages()') ->> 'sqlstate', '42501',
  'a signed-in trainer cannot run the dispatch');
select is(tap.as_role('anon', null, 'select private.coaching_dispatch_due_messages()') ->> 'sqlstate', '42501', 'anon cannot run the dispatch');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_function_privilege(r, 'private.coaching_dispatch_due_messages(integer)', 'execute')),
  'API roles hold no execute right on the dispatch function');

-- T-181: nothing is logged or written to the event log (the body is trainer text).
select is((select (count(*) - coalesce((select sum(n) from base_events), 0))::bigint from public.measurement_events), 0::bigint, 'T-181 no function wrote an event');
select ok(not exists (select 1 from public.measurement_events where attrs::text like '%' || tap.marker(1) || '%'), 'T-181 no event carries the body');

-- At least one shared category (after T-181: a grant change writes its own event). C4 shares both at first.
create function tap.grant4(p_category text, p_state text, p_version int) returns text language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c4', format('select public.consent_change_grant(gen_random_uuid(),
    ''7e7e0000-0000-4000-8000-0000000000c4'', %L, %L, %s)', p_category, p_state, p_version)) #>> '{ok}' $$;
select is(tap.grant4('workouts', 'not_shared', 1), 'true', 'precondition: C4 stops sharing workouts');
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000070', :r4, 'cat-due', '2020-01-04T08:00:00Z') #>> '{ok}', 'true',
  'one shared category is enough to schedule');
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000071', :r4, 'cat-later', '2099-01-01T08:00:00Z') #>> '{ok}', 'true',
  'precondition: a later message is scheduled');
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000072', tap.msg_id('cat-later'), 1, 'cat-later-2', '2099-01-02T08:00:00Z')
  #>> '{value,revision}', '2', 'and enough to edit');
select is(tap.grant4('nutrition', 'not_shared', 1), 'true', 'precondition: C4 stops sharing nutrition, so nothing is shared');
select is(tap.sched(:t, '2970e000-0000-4000-8000-000000000073', :r4, 'cat-none', '2099-01-01T08:00:00Z') #> '{error}',
  '{"kind": "denied"}'::jsonb, 'with nothing shared a schedule is denied');
select is(tap.msg_id('cat-none'), null, 'and stores nothing');
select is(tap.sedit(:t, '2970e000-0000-4000-8000-000000000074', tap.msg_id('cat-later-2'), 2, 'cat-none', '2099-01-02T08:00:00Z')
  #> '{error}', '{"kind": "denied"}'::jsonb, 'with nothing shared an edit is denied');
select is(tap.dispatch(), '[]'::jsonb, 'with nothing shared a due message is not dispatched');
select is((select jsonb_build_array(revision, claimed_at, sent_at) from public.coaching_scheduled_messages where body = 'cat-due'),
  '[1, null, null]'::jsonb, 'and stays unclaimed and unsent');
select is(tap.grant4('nutrition', 'shared', 2), 'true', 'precondition: C4 shares nutrition again');
select is(tap.ids_of(tap.dispatch()), 'cat-due', 'the due message is dispatched once a category is shared again');
select is(tap.dispatch(), '[]'::jsonb, 'and only once within the lease');

-- T-186 and T-199.
select ok(not exists (select 1 from pg_proc p where p.oid in ('public.coaching_schedule_message(uuid,uuid,text,timestamptz)'::regprocedure,
    'public.coaching_edit_scheduled_message(uuid,uuid,integer,text,timestamptz)'::regprocedure,
    'private.coaching_dispatch_due_messages(integer)'::regprocedure) and not ('search_path=""' = any (coalesce(p.proconfig, '{}')))),
  'T-186 the commands and the dispatch set a fixed search path');
select ok(exists (select 1 from pg_indexes where indexname = 'coaching_scheduled_messages_relationship')
      and exists (select 1 from pg_indexes where indexname = 'coaching_scheduled_messages_trainer')
      and exists (select 1 from pg_indexes where indexname = 'coaching_scheduled_messages_due' and indexdef like '%sent_at IS NULL%'),
  'T-199 the relationship, trainer and due-unsent indexes exist');

select * from finish();
rollback;
