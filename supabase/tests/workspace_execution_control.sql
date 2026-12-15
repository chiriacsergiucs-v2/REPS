-- WS-23 execution control (WS-T-23, WS-T-23-01..06, WS-T-OPS-03, WS-T-OPS-06; WS-T-SEC-01, WS-T-02-01..04): table
-- privileges and owner-only RLS, owner intent receipts (bound, expiring, single-use), the unique active-run lock across
-- packages and providers, idempotent operation ids, ambiguous acknowledgement, lease and fence, and cancellation that
-- stays pending until confirmed. Nothing here dispatches: the functions only record and guard state.
-- 20261214140000_workspace_execution_control.sql.
begin;
\ir _helpers.psql
select plan(57);
grant workspace_executor to postgres with set true;

-- Typed rejection code of one call, as in workspace_saved_views.sql: the SQLSTATE, plus the message for the typed 22023
-- codes and the guard's 42501 denial (no row content).
create function tap.ws_call(p_sub uuid, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_sub::text, ''), true);
  set local role authenticated;
  begin
    execute p_sql;
    v := 'ok';
  exception when others then
    v := case when sqlstate in ('22023', '42501') then sqlstate || ':' || sqlerrm else sqlstate end;
  end;
  reset role;
  return v;
end $$;
create function tap.ws_value(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql)
$$;

select ok((select bool_and(relrowsecurity) from pg_class
             where oid in ('workspace_private.execution_intent'::regclass, 'workspace_private.execution_run'::regclass)),
  'WS-T-SEC-01 the receipt and run tables have row-level security enabled');
select is_empty(
  $$ select r.rolname || ' ' || t.relname || ' ' || v.p
     from (values ('anon'), ('authenticated'), ('service_role')) r(rolname)
     cross join (values ('execution_intent'), ('execution_run')) t(relname)
     cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) v(p)
     where has_table_privilege(r.rolname, 'workspace_private.' || t.relname, v.p)
        or (v.p <> 'DELETE' and has_any_column_privilege(r.rolname, 'workspace_private.' || t.relname, v.p)) $$,
  'WS-T-SEC-01 API roles hold no privilege on receipts or runs');
select is_empty(
  $$ select t.relname from (values ('execution_intent'), ('execution_run')) t(relname)
     where has_table_privilege('workspace_executor', 'workspace_private.' || t.relname, 'DELETE') $$,
  'WS-T-SEC-01 the executor deletes no receipt and no run');
select is_empty(
  $$ select c.relname from pg_class c
     where c.oid in ('workspace_private.execution_intent'::regclass, 'workspace_private.execution_run'::regclass)
       and ((select count(*) from pg_policy p where p.polrelid = c.oid) <> 1
         or not exists (select from pg_policy p where p.polrelid = c.oid
              and pg_get_expr(p.polqual, p.polrelid) like '(owner_subject = ( SELECT workspace_private.planning_actor()%'
              and pg_get_expr(p.polwithcheck, p.polrelid) like '(owner_subject = ( SELECT workspace_private.planning_actor()%')) $$,
  'WS-T-SEC-01 the only policy on each table admits the calling subject''s rows');
select is_empty(
  $$ select r.rolname || ' ' || f from (values ('anon'), ('service_role')) r(rolname)
     cross join (values ('public.workspace_record_execution_intent(smallint,uuid,jsonb)'),
                        ('public.workspace_claim_execution(smallint,uuid,uuid,integer)'),
                        ('public.workspace_take_execution_lease(smallint,uuid,integer)'),
                        ('public.workspace_apply_execution_event(smallint,uuid,bigint,text)')) s(f)
     where has_function_privilege(r.rolname, f, 'EXECUTE') $$,
  'WS-T-02-01 the execution-control RPCs are not executable by anonymous or service roles');
select ok(exists (select from pg_indexes where schemaname = 'workspace_private' and tablename = 'execution_run'
                    and indexname = 'execution_run_one_active' and indexdef like 'CREATE UNIQUE INDEX%(true)%WHERE%'),
  'WS-T-23-02 the active-run lock is a unique partial index with a constant key');

-- Fixture: one bound owner and one unrelated account.
select tap.new_account('5d7c2b1e-0000-4000-8000-0000000000f1', 'ws-exec-owner@example.test');
select tap.new_account('5d7c2b1e-0000-4000-8000-0000000000f2', 'ws-exec-other@example.test');
insert into workspace_private.owner_binding (subject) values ('5d7c2b1e-0000-4000-8000-0000000000f1');

\set owner '''5d7c2b1e-0000-4000-8000-0000000000f1'''
\set other '''5d7c2b1e-0000-4000-8000-0000000000f2'''
\set rec 'select public.workspace_record_execution_intent(1::smallint, '
\set claim 'select public.workspace_claim_execution(1::smallint, '
\set lease 'select public.workspace_take_execution_lease(1::smallint, '
\set event 'select public.workspace_apply_execution_event(1::smallint, '
\set op1 '''00000000-0000-4000-8000-0000000000a1'''
\set op2 '''00000000-0000-4000-8000-0000000000a2'''
\set op3 '''00000000-0000-4000-8000-0000000000a3'''
\set op4 '''00000000-0000-4000-8000-0000000000a4'''
\set run1 '''00000000-0000-4000-8000-0000000000b1'''
\set run2 '''00000000-0000-4000-8000-0000000000b2'''
\set run3 '''00000000-0000-4000-8000-0000000000b3'''
\set b1 '''{"packageKey":"WP-044","provider":"provider-a","baseSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","previewDigest":"digest-1","budgetPolicyId":"budget-1","planReference":"plan-1","expiresAt":"2099-01-01T00:00:00Z"}'''
\set b2 '''{"packageKey":"WP-045","provider":"provider-b","baseSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","previewDigest":"digest-1","budgetPolicyId":"budget-1","planReference":"plan-1","expiresAt":"2099-01-01T00:00:00Z"}'''
\set b3 '''{"packageKey":"WP-046","provider":"provider-a","baseSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","previewDigest":"digest-1","budgetPolicyId":"budget-1","planReference":"plan-1","expiresAt":"2099-01-01T00:00:00Z"}'''
\set b4 '''{"packageKey":"WP-047","provider":"provider-b","baseSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","previewDigest":"digest-1","budgetPolicyId":"budget-1","planReference":"plan-1","expiresAt":"2099-01-01T00:00:00Z"}'''
\set bchanged '''{"packageKey":"WP-044","provider":"provider-a","baseSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","previewDigest":"digest-1","budgetPolicyId":"budget-1","planReference":"plan-1","expiresAt":"2099-06-01T00:00:00Z"}'''
\set bunbound '''{"packageKey":"WP-044","provider":"provider-a","baseSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","budgetPolicyId":"budget-1","planReference":"plan-1","expiresAt":"2099-01-01T00:00:00Z"}'''
\set bextra '''{"packageKey":"WP-044","provider":"provider-a","baseSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","previewDigest":"digest-1","budgetPolicyId":"budget-1","planReference":"plan-1","expiresAt":"2099-01-01T00:00:00Z","owner":"x"}'''
\set bpast '''{"packageKey":"WP-048","provider":"provider-a","baseSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","previewDigest":"digest-1","budgetPolicyId":"budget-1","planReference":"plan-1","expiresAt":"2020-01-01T00:00:00Z"}'''

select is(tap.ws_call(null, :'rec' || :'op1' || ', ' || :'b1' || '::jsonb)'), '42501:Workspace access denied',
  'WS-T-02-01 an anonymous caller cannot record an intent');
select is(tap.ws_call(:other, :'rec' || :'op1' || ', ' || :'b1' || '::jsonb)'), '42501:Workspace access denied',
  'WS-T-02-02 a stranger cannot record an intent');
select is(tap.ws_call(:other, :'claim' || :'op1' || ', ' || :'run1' || ', 600)'), '42501:Workspace access denied',
  'WS-T-02-02 a stranger cannot claim a run');
select is(tap.ws_call(:other, :'lease' || :'run1' || ', 600)'), '42501:Workspace access denied',
  'WS-T-02-02 a stranger cannot take a lease');
select is(tap.ws_call(null, :'event' || :'run1' || ', 1, ''acknowledged'')'), '42501:Workspace access denied',
  'WS-T-02-01 an anonymous caller cannot apply an event');
select is((select count(*)::int from workspace_private.execution_intent)
        + (select count(*)::int from workspace_private.execution_run), 0,
  'WS-T-02-02 denied calls leave no receipt and no run');

-- WS-T-23-01: the owner intent receipt.
select is(tap.ws_call(:owner, :'rec' || :'op1' || ', ' || :'bunbound' || '::jsonb)'), '22023:invalid_intent',
  'WS-T-23-01 a receipt without a preview digest binding is rejected');
select is(tap.ws_call(:owner, :'rec' || :'op1' || ', ' || :'bextra' || '::jsonb)'), '22023:invalid_intent',
  'WS-T-23-01 a receipt with an unknown field is rejected');
select is(tap.ws_call(:owner, :'rec' || :'op1' || ', ' || :'bpast' || '::jsonb)'), '22023:intent_expired',
  'WS-T-23-01 a receipt that is already expired is rejected');
select is(tap.ws_call(:owner, :'claim' || :'op1' || ', ' || :'run1' || ', 600)'), '22023:intent_missing',
  'WS-T-23-01 no run starts without a receipt');
select is(tap.ws_call(:owner, :'rec' || :'op1' || ', ' || :'b1' || '::jsonb)'), 'ok',
  'WS-T-23-01 the owner records a bound, unexpired receipt');
select is(tap.ws_value(:owner, :'rec' || :'op1' || ', ' || :'b1' || '::jsonb)')->'value'->>'replayed', 'true',
  'WS-T-23-03 recording the same receipt again is an idempotent replay');
select is(tap.ws_call(:owner, :'rec' || :'op1' || ', ' || :'bchanged' || '::jsonb)'), '22023:operation_conflict',
  'WS-T-23-03 another body under the same operation id is a conflict');
select is(tap.ws_call(:owner, :'claim' || :'op1' || ', ' || :'run1' || ', 5)'), '22023:invalid_request',
  'WS-T-OPS-06 a lease outside the approved bounds is rejected');

-- WS-T-23: the claim is a state transition (starting, fence 1) that consumes the receipt.
select is(tap.ws_value(:owner, :'claim' || :'op1' || ', ' || :'run1' || ', 600)')->'value'->>'status', 'starting',
  'WS-T-23 the owner claims the run as a state transition only');
select is((select fence from workspace_private.execution_run where run_id = '00000000-0000-4000-8000-0000000000b1'),
  1::bigint, 'WS-T-23-05 the first lease carries fence 1');
select ok((select consumed_at is not null from workspace_private.execution_intent
             where operation_id = '00000000-0000-4000-8000-0000000000a1'),
  'WS-T-23-01 the receipt is consumed by the claim (single use)');
select is(tap.ws_value(:owner, :'claim' || :'op1' || ', ' || :'run2' || ', 600)')->'value'->>'runId',
  '00000000-0000-4000-8000-0000000000b1',
  'WS-T-23-03 a repeated operation id returns the run it made, not a second one');
select is((select count(*)::int from workspace_private.execution_run), 1,
  'WS-T-OPS-03 repeated starts of one operation leave one run');

-- WS-T-23-02 and WS-T-OPS-03: one active run on the whole environment, across providers.
select is(tap.ws_call(:owner, :'rec' || :'op2' || ', ' || :'b2' || '::jsonb)'), 'ok',
  'WS-T-23-02 a second receipt, for another package and provider, is recorded');
select is(tap.ws_call(:owner, :'claim' || :'op2' || ', ' || :'run2' || ', 600)'), '22023:locked',
  'WS-T-23-02 a second active run, on another provider, is refused while one is active');
select ok((select consumed_at is null from workspace_private.execution_intent
             where operation_id = '00000000-0000-4000-8000-0000000000a2'),
  'WS-T-23-02 a refused claim does not consume its receipt');
select throws_ok(
  $$ insert into workspace_private.execution_run (run_id, owner_subject, operation_id, package_key, provider,
       base_sha, status, fence, lease_expires_at)
     values ('00000000-0000-4000-8000-0000000000b2', '5d7c2b1e-0000-4000-8000-0000000000f1',
       '00000000-0000-4000-8000-0000000000a2', 'WP-045', 'provider-b', repeat('a', 40), 'running', 1,
       now() + interval '1 hour') $$,
  '23505', null, 'WS-T-23-02 a second active row fails the unique index, whatever writes it');

-- WS-T-23-05: lease and fence.
select is(tap.ws_call(:owner, :'lease' || :'run1' || ', 600)'), '22023:lease_held',
  'WS-T-23-05 a lease still held cannot be taken again');
update workspace_private.execution_run set lease_expires_at = now() - interval '1 second';
select is(tap.ws_call(:owner, :'event' || :'run1' || ', 1, ''acknowledged'')'), '22023:lease_expired',
  'WS-T-23-05 a callback after the lease ran out is refused');
select is(tap.ws_value(:owner, :'lease' || :'run1' || ', 600)')->'value'->>'fence', '2',
  'WS-T-23-05 a new lease takes a higher fence');
select is(tap.ws_call(:owner, :'event' || :'run1' || ', 1, ''acknowledged'')'), '22023:stale_fence',
  'WS-T-23-05 the earlier holder''s delayed callback is rejected');
select is(tap.ws_call(:owner, :'event' || :'run1' || ', 3, ''acknowledged'')'), '22023:invalid_fence',
  'WS-T-23-05 a fence that was never issued is rejected');
select is((select status from workspace_private.execution_run where run_id = '00000000-0000-4000-8000-0000000000b1'),
  'starting', 'WS-T-23-05 rejected callbacks change nothing');
select is(tap.ws_call(:owner, :'event' || :'run1' || ', 2, ''sync'')'), '22023:invalid_request',
  'WS-T-23-06 a sync is not a run event');
select is(tap.ws_call(:owner, :'event' || :'run1' || ', 2, ''acknowledged'')'), 'ok',
  'WS-T-23-05 the current holder''s callback is accepted');

-- WS-T-OPS-06: cancellation stays pending, and keeps the lock, until it is confirmed.
select is(tap.ws_call(:owner, :'event' || :'run1' || ', 2, ''cancel_confirmed'')'), '22023:invalid_transition',
  'WS-T-OPS-06 a cancellation is not confirmed before it is requested');
select is(tap.ws_value(:owner, :'event' || :'run1' || ', 2, ''cancel_requested'')')->'value'->>'status', 'cancel_pending',
  'WS-T-OPS-06 a requested cancellation is pending');
select is(tap.ws_call(:owner, :'claim' || :'op2' || ', ' || :'run2' || ', 600)'), '22023:locked',
  'WS-T-OPS-06 a pending cancellation still holds the lock');
select is(tap.ws_value(:owner, :'event' || :'run1' || ', 2, ''cancel_confirmed'')')->'value'->>'status', 'cancelled',
  'WS-T-OPS-06 only the confirmation ends it as cancelled');
select is(tap.ws_call(:owner, :'event' || :'run1' || ', 2, ''succeeded'')'), '22023:invalid_transition',
  'WS-T-OPS-06 a closed run takes no more events');

-- WS-T-23-04 and WS-T-OPS-03: an ambiguous acknowledgement holds the lock until it is reconciled.
select is(tap.ws_call(:owner, :'claim' || :'op2' || ', ' || :'run2' || ', 600)'), 'ok',
  'WS-T-23-02 the lock is free once the run is cancelled');
select is(tap.ws_value(:owner, :'event' || :'run2' || ', 1, ''ambiguous'')')->'value'->>'status', 'ambiguous',
  'WS-T-23-04 a lost acknowledgement is recorded as ambiguous');
select is(tap.ws_call(:owner, :'rec' || :'op3' || ', ' || :'b3' || '::jsonb)'), 'ok',
  'WS-T-23-04 a third receipt is recorded');
select is(tap.ws_call(:owner, :'claim' || :'op3' || ', ' || :'run3' || ', 600)'), '22023:locked',
  'WS-T-23-04 an ambiguous run holds the lock: no other start until it is reconciled');
select is(tap.ws_call(:owner, :'event' || :'run2' || ', 1, ''reconciled_running'')'), 'ok',
  'WS-T-23-04 reconciliation finds it running');
select is(tap.ws_call(:owner, :'event' || :'run2' || ', 1, ''reconciled_not_started'')'), '22023:invalid_transition',
  'WS-T-23-04 a reconciliation event is valid only from ambiguous');
select is(tap.ws_call(:owner, :'event' || :'run2' || ', 1, ''succeeded'')'), 'ok', 'WS-T-23 the run succeeds');
select is(tap.ws_call(:owner, :'lease' || :'run2' || ', 600)'), '22023:run_closed',
  'WS-T-23-05 no lease is taken on a closed run');
select is(tap.ws_call(:owner, :'claim' || :'op3' || ', ' || :'run3' || ', 600)'), 'ok',
  'WS-T-23-02 the next owner-started run proceeds once the lock is free');

-- Receipts: expiry at claim time, and single use survives even when the run row is gone.
select is(tap.ws_call(:owner, :'rec' || :'op4' || ', ' || :'b4' || '::jsonb)'), 'ok', 'WS-T-23-01 a fourth receipt is recorded');
update workspace_private.execution_intent set expires_at = now() - interval '1 second'
  where operation_id = '00000000-0000-4000-8000-0000000000a4';
select is(tap.ws_call(:owner, :'claim' || :'op4' || ', gen_random_uuid(), 600)'), '22023:intent_expired',
  'WS-T-23-01 a receipt that expired before the claim does not start a run');
delete from workspace_private.execution_run where operation_id = '00000000-0000-4000-8000-0000000000a1';
select is(tap.ws_call(:owner, :'claim' || :'op1' || ', ' || :'run1' || ', 600)'), '22023:intent_consumed',
  'WS-T-23-01 a consumed receipt starts nothing again (single use)');

-- Owner binding: a revoked owner and a newly bound owner reach none of the earlier rows.
update workspace_private.owner_binding set revoked_at = now();
select is(tap.ws_call(:owner, :'claim' || :'op4' || ', gen_random_uuid(), 600)'), '42501:Workspace access denied',
  'WS-T-02-04 a revoked owner cannot claim');
update workspace_private.owner_binding set subject = '5d7c2b1e-0000-4000-8000-0000000000f2', revoked_at = null;
select is(tap.ws_call(:other, :'event' || :'run3' || ', 1, ''succeeded'')'), '22023:invalid_key',
  'WS-T-02-03 a newly bound owner cannot touch the earlier owner''s run');
select is(tap.ws_call(:other, :'claim' || :'op3' || ', gen_random_uuid(), 600)'), '22023:intent_missing',
  'WS-T-02-03 a newly bound owner has none of the earlier owner''s receipts');
select * from finish();
rollback;
