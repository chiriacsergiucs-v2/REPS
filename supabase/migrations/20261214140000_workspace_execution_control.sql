-- WS-23 (DP-06, owner decision 2026-12-14): durable control state for the execution orchestrator in the private
-- planning schema: owner intent receipts, the single global active-run lock, and the lease and fence of each run.
-- Additive and forward-only; earlier Workspace migrations are not edited. This migration records and guards state
-- only. It dispatches nothing: no function here calls a provider, starts a workflow or reads a secret, and nothing is
-- scheduled. ADR-023 and the security review (G-116) still gate any real dispatch; live activation stays separate
-- (G-117, G-141).
--
-- Mirrors the pure model docs/research/dashboard/workspace/model/execution-orchestrator.ts (WS-23): a receipt is bound
-- to a preview digest, budget policy and plan reference, expires and is single-use; at most one run is active on the
-- whole environment whatever the provider; a repeated operation id returns the run it made; a lease carries a fence
-- that only grows and a callback must present the current one.

-- Owner intent receipts (WS-AC-23-01). One per operation id; the request digest makes a replay idempotent and a
-- different body under the same id a typed conflict.
create table workspace_private.execution_intent (
  owner_subject uuid not null,
  operation_id uuid not null,
  package_key text not null check (package_key = btrim(package_key) and char_length(package_key) between 1 and 64),
  provider text not null check (provider = btrim(provider) and char_length(provider) between 1 and 64),
  base_sha text not null check (base_sha ~ '^[0-9a-f]{40}$'),
  preview_digest text not null check (preview_digest = btrim(preview_digest) and char_length(preview_digest) between 1 and 200),
  budget_policy_id text not null check (budget_policy_id = btrim(budget_policy_id) and char_length(budget_policy_id) between 1 and 200),
  plan_reference text not null check (plan_reference = btrim(plan_reference) and char_length(plan_reference) between 1 and 200),
  request_digest bytea not null check (octet_length(request_digest) = 32),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (owner_subject, operation_id)
);

-- One row per run: the active-package lock, the lease and the fence together, so a claim is one atomic insert.
-- `status` mirrors RUN_STATUSES of the model; ambiguous and cancel_pending are active until resolved.
create table workspace_private.execution_run (
  run_id uuid primary key,
  owner_subject uuid not null,
  operation_id uuid not null,
  package_key text not null check (package_key = btrim(package_key) and char_length(package_key) between 1 and 64),
  provider text not null check (provider = btrim(provider) and char_length(provider) between 1 and 64),
  base_sha text not null check (base_sha ~ '^[0-9a-f]{40}$'),
  status text not null check (status in
    ('starting', 'ambiguous', 'running', 'cancel_pending', 'succeeded', 'failed', 'cancelled')),
  fence bigint not null check (fence > 0),
  lease_expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (owner_subject, operation_id) references workspace_private.execution_intent (owner_subject, operation_id),
  unique (owner_subject, operation_id)
);
-- The lock (WS-AC-23-02, WS-AC-OPS-03): at most one active run on the whole environment, across providers and
-- packages. A constant key over the active statuses makes a second active row fail at the index, not in client code.
create unique index execution_run_one_active on workspace_private.execution_run ((true))
  where status in ('starting', 'ambiguous', 'running', 'cancel_pending');

alter table workspace_private.execution_intent enable row level security;
alter table workspace_private.execution_run enable row level security;
revoke all on workspace_private.execution_intent, workspace_private.execution_run
  from public, anon, authenticated, service_role;
-- The executor never deletes: a receipt is marked consumed and a run keeps its terminal status.
grant select, insert, update on workspace_private.execution_intent, workspace_private.execution_run
  to workspace_executor;
-- Owner-only rows, on top of the owner guard each RPC runs first (workspace_private.require_owner, 20261213070000).
create policy workspace_executor_owner_rows on workspace_private.execution_intent to workspace_executor
  using (owner_subject = (select workspace_private.planning_actor()))
  with check (owner_subject = (select workspace_private.planning_actor()));
create policy workspace_executor_owner_rows on workspace_private.execution_run to workspace_executor
  using (owner_subject = (select workspace_private.planning_actor()))
  with check (owner_subject = (select workspace_private.planning_actor()));

create function workspace_private.execution_run_response(p_run workspace_private.execution_run, p_replayed boolean)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object('runId', p_run.run_id, 'operationId', p_run.operation_id,
    'packageKey', p_run.package_key, 'provider', p_run.provider, 'baseSha', p_run.base_sha,
    'status', p_run.status, 'fence', p_run.fence, 'leaseExpiresAt', p_run.lease_expires_at,
    'replayed', p_replayed)
$$;

-- Records the owner's intent to run one package (WS-AC-23-01). Bound to the preview digest, budget policy and plan
-- reference; expires in the future; never consumed here. Idempotent per operation id: the same body returns the same
-- receipt, a different body is operation_conflict.
create function public.workspace_record_execution_intent(p_version smallint, p_operation_id uuid, p_intent jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  prior workspace_private.execution_intent;
  request_digest bytea;
  v_expires timestamptz;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_operation_id is null or p_intent is null
     or jsonb_typeof(p_intent) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  if exists (select from jsonb_object_keys(p_intent) k where k <> all (array['packageKey', 'provider', 'baseSha',
       'previewDigest', 'budgetPolicyId', 'planReference', 'expiresAt']))
     or exists (select from unnest(array['packageKey', 'provider', 'baseSha', 'previewDigest', 'budgetPolicyId',
       'planReference', 'expiresAt']) k where jsonb_typeof(p_intent->k) is distinct from 'string')
     or (p_intent->>'baseSha') !~ '^[0-9a-f]{40}$'
     or exists (select from unnest(array['packageKey', 'provider']) k
       where (p_intent->>k) is distinct from btrim(p_intent->>k) or char_length(p_intent->>k) not between 1 and 64)
     or exists (select from unnest(array['previewDigest', 'budgetPolicyId', 'planReference']) k
       where (p_intent->>k) is distinct from btrim(p_intent->>k) or char_length(p_intent->>k) not between 1 and 200)
     or (p_intent->>'expiresAt') !~ '^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})$' then
    raise exception using errcode = '22023', message = 'invalid_intent';
  end if;
  begin
    v_expires := (p_intent->>'expiresAt')::timestamptz;
  exception when others then
    raise exception using errcode = '22023', message = 'invalid_intent';
  end;
  request_digest := sha256(convert_to(jsonb_build_array('record_execution_intent', p_version, p_operation_id,
    p_intent)::text, 'UTF8'));

  perform pg_advisory_xact_lock(hashtextextended('workspace_private.execution:' || actor::text, 0));
  select * into prior from workspace_private.execution_intent
    where owner_subject = actor and operation_id = p_operation_id;
  if found then
    if prior.request_digest <> request_digest then
      raise exception using errcode = '22023', message = 'operation_conflict';
    end if;
    return jsonb_build_object('operationId', prior.operation_id, 'expiresAt', prior.expires_at,
      'consumed', prior.consumed_at is not null, 'replayed', true);
  end if;
  if v_expires <= statement_timestamp() then
    raise exception using errcode = '22023', message = 'intent_expired';
  end if;
  insert into workspace_private.execution_intent (owner_subject, operation_id, package_key, provider, base_sha,
    preview_digest, budget_policy_id, plan_reference, request_digest, expires_at)
  values (actor, p_operation_id, p_intent->>'packageKey', p_intent->>'provider', p_intent->>'baseSha',
    p_intent->>'previewDigest', p_intent->>'budgetPolicyId', p_intent->>'planReference', request_digest, v_expires);
  return jsonb_build_object('operationId', p_operation_id, 'expiresAt', v_expires, 'consumed', false,
    'replayed', false);
end;
$$;

-- Claims the single active-run lock for one operation: a state transition that creates the run as `starting` with
-- fence 1, consumes the receipt (single use) and holds a lease. It launches nothing. Typed refusals: intent_missing,
-- intent_expired, intent_consumed, locked (any other active run, on any provider), invalid_key (a run id
-- already used), invalid_request. A repeated
-- operation id returns the run it made (replayed) and never a second one (WS-AC-23-03). Server-side eligibility
-- (WS-21) is not decided here: that wiring is open (G-141).
create function public.workspace_claim_execution(p_version smallint, p_operation_id uuid, p_run_id uuid,
  p_lease_seconds integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  receipt workspace_private.execution_intent;
  prior workspace_private.execution_run;
  claimed workspace_private.execution_run;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_operation_id is null or p_run_id is null or p_lease_seconds is null
     or p_lease_seconds not between 30 and 3600 then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  -- Serialize the owner's execution commands, so repeated and concurrent starts see one another.
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.execution:' || actor::text, 0));
  select * into prior from workspace_private.execution_run where owner_subject = actor and operation_id = p_operation_id;
  if found then
    return workspace_private.execution_run_response(prior, true);
  end if;
  select * into receipt from workspace_private.execution_intent
    where owner_subject = actor and operation_id = p_operation_id for update;
  if not found then
    raise exception using errcode = '22023', message = 'intent_missing';
  end if;
  if receipt.consumed_at is not null then
    raise exception using errcode = '22023', message = 'intent_consumed';
  end if;
  if receipt.expires_at <= statement_timestamp() then
    raise exception using errcode = '22023', message = 'intent_expired';
  end if;
  if exists (select from workspace_private.execution_run where run_id = p_run_id) then
    raise exception using errcode = '22023', message = 'invalid_key';
  end if;
  begin
    insert into workspace_private.execution_run (run_id, owner_subject, operation_id, package_key, provider, base_sha,
      status, fence, lease_expires_at, updated_at)
    values (p_run_id, actor, p_operation_id, receipt.package_key, receipt.provider, receipt.base_sha, 'starting', 1,
      statement_timestamp() + make_interval(secs => p_lease_seconds), statement_timestamp())
    returning * into claimed;
  exception when unique_violation then
    -- The partial unique index: another run is active (a run id held by another subject is invisible here and
    -- fails the primary key the same typed way).
    raise exception using errcode = '22023', message = 'locked';
  end;
  update workspace_private.execution_intent set consumed_at = statement_timestamp()
    where owner_subject = actor and operation_id = p_operation_id;
  return workspace_private.execution_run_response(claimed, false);
end;
$$;

-- Takes a new lease on an active run once the earlier one has run out; the fence grows by one so the earlier holder's
-- callbacks are stale (WS-AC-23-05). Typed refusals: invalid_key, run_closed, lease_held.
create function public.workspace_take_execution_lease(p_version smallint, p_run_id uuid, p_lease_seconds integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  current_run workspace_private.execution_run;
  renewed workspace_private.execution_run;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_run_id is null or p_lease_seconds is null
     or p_lease_seconds not between 30 and 3600 then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.execution:' || actor::text, 0));
  select * into current_run from workspace_private.execution_run
    where run_id = p_run_id and owner_subject = actor for update;
  if not found then
    raise exception using errcode = '22023', message = 'invalid_key';
  end if;
  if current_run.status not in ('starting', 'ambiguous', 'running', 'cancel_pending') then
    raise exception using errcode = '22023', message = 'run_closed';
  end if;
  if current_run.lease_expires_at > statement_timestamp() then
    raise exception using errcode = '22023', message = 'lease_held';
  end if;
  update workspace_private.execution_run set fence = fence + 1, updated_at = statement_timestamp(),
    lease_expires_at = statement_timestamp() + make_interval(secs => p_lease_seconds)
    where run_id = p_run_id returning * into renewed;
  return workspace_private.execution_run_response(renewed, false);
end;
$$;

-- Applies one event to a run under the fence (a provider callback or a reconciliation). A lower fence is a delayed
-- or stale callback (stale_fence); a higher one was never issued (invalid_fence); an expired lease is lease_expired.
-- An ambiguous acknowledgement is resolved only by a reconciliation event, and cancellation stays cancel_pending
-- until cancel_confirmed (WS-AC-23-04, WS-AC-OPS-06).
create function public.workspace_apply_execution_event(p_version smallint, p_run_id uuid, p_fence bigint, p_event text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  current_run workspace_private.execution_run;
  next_status text;
  updated workspace_private.execution_run;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_run_id is null or p_fence is null or p_fence < 1 or p_event is null
     or p_event <> all (array['acknowledged', 'ambiguous', 'reconciled_running', 'reconciled_not_started',
       'succeeded', 'failed', 'cancel_requested', 'cancel_confirmed']) then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.execution:' || actor::text, 0));
  select * into current_run from workspace_private.execution_run
    where run_id = p_run_id and owner_subject = actor for update;
  if not found then
    raise exception using errcode = '22023', message = 'invalid_key';
  end if;
  if p_fence < current_run.fence then
    raise exception using errcode = '22023', message = 'stale_fence';
  end if;
  if p_fence > current_run.fence then
    raise exception using errcode = '22023', message = 'invalid_fence';
  end if;
  if current_run.lease_expires_at <= statement_timestamp() then
    raise exception using errcode = '22023', message = 'lease_expired';
  end if;
  next_status := case current_run.status
    when 'starting' then case p_event when 'acknowledged' then 'running' when 'ambiguous' then 'ambiguous'
      when 'failed' then 'failed' when 'cancel_requested' then 'cancel_pending' end
    when 'ambiguous' then case p_event when 'reconciled_running' then 'running'
      when 'reconciled_not_started' then 'failed' when 'cancel_requested' then 'cancel_pending' end
    when 'running' then case p_event when 'succeeded' then 'succeeded' when 'failed' then 'failed'
      when 'cancel_requested' then 'cancel_pending' end
    when 'cancel_pending' then case p_event when 'cancel_confirmed' then 'cancelled' when 'succeeded' then 'succeeded'
      when 'failed' then 'failed' end
  end;
  if next_status is null then
    raise exception using errcode = '22023', message = 'invalid_transition';
  end if;
  update workspace_private.execution_run set status = next_status, updated_at = statement_timestamp()
    where run_id = p_run_id returning * into updated;
  return workspace_private.execution_run_response(updated, false);
end;
$$;

-- Same ownership and grant pattern as the other Workspace RPCs (20261213121500, 20261214090000).
do $$
declare
  signature text;
  executor_create boolean := has_schema_privilege('workspace_executor', 'public', 'CREATE');
  direct_set boolean;
begin
  select m.set_option into direct_set from pg_auth_members m
    where m.roleid = 'workspace_executor'::regrole and m.member = current_user::regrole
    order by m.set_option desc limit 1;
  if direct_set is distinct from true then
    execute format('grant workspace_executor to %I with set true', current_user);
  end if;
  if not executor_create then grant create on schema public to workspace_executor; end if;
  foreach signature in array array[
    'public.workspace_record_execution_intent(smallint,uuid,jsonb)',
    'public.workspace_claim_execution(smallint,uuid,uuid,integer)',
    'public.workspace_take_execution_lease(smallint,uuid,integer)',
    'public.workspace_apply_execution_event(smallint,uuid,bigint,text)'
  ] loop
    execute format('alter function %s owner to workspace_executor', signature);
    execute format('revoke all on function %s from public, anon, authenticated, service_role', signature);
    execute format('grant execute on function %s to authenticated', signature);
  end loop;
  if not executor_create then revoke create on schema public from workspace_executor; end if;
  if direct_set is null then
    execute format('revoke workspace_executor from %I', current_user);
  elsif not direct_set then
    execute format('grant workspace_executor to %I with set false', current_user);
  end if;
end;
$$;
revoke all on function workspace_private.execution_run_response(workspace_private.execution_run, boolean)
  from public, anon, authenticated, service_role;
grant execute on function workspace_private.execution_run_response(workspace_private.execution_run, boolean)
  to workspace_executor;
