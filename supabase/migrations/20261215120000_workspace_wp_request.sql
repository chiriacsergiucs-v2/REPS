-- WS-24 (ADR-023 accepted by the owner 2026-12-15): the owner's on-demand request to turn one approved plan task
-- (PT-###) into a work package. One row per request: the owner's verbatim approval text, the published source sha it
-- was made against, and the dispatch outcome the workspace-approve function records. Additive and forward-only;
-- earlier Workspace migrations are not edited.
--
-- The rows are owner bookkeeping, not evidence: the function settles them with the owner's own token, so the owner can
-- also settle one by hand. Evidence of what happened is the workflow run and the draft pull request on GitHub. No
-- function here calls GitHub, reads a secret or dispatches anything.

create table workspace_private.wp_request (
  owner_subject uuid not null,
  operation_id uuid not null,
  task_key text not null check (task_key ~ '^PT-[0-9]{3}$'),
  approval_text text not null check (approval_text = btrim(approval_text)
    and char_length(approval_text) between 1 and 500 and approval_text !~ '[[:cntrl:]]'),
  source_sha text not null check (source_sha ~ '^[0-9a-f]{40}$'),
  request_digest bytea not null check (octet_length(request_digest) = 32),
  status text not null check (status in ('requested', 'dispatched', 'dispatch_failed', 'ambiguous')),
  detail text check (detail is null or detail ~ '^[a-z_]{1,40}$'),
  attempts integer not null default 0 check (attempts >= 0),
  -- Wall-clock time, so two requests in one transaction still list in order.
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (owner_subject, operation_id)
);
-- One live request per task on the whole environment: a second click on the same task cannot open a second pull
-- request. A definite dispatch failure frees the task for a new request.
create unique index wp_request_one_live_per_task on workspace_private.wp_request (task_key)
  where status <> 'dispatch_failed';

alter table workspace_private.wp_request enable row level security;
revoke all on workspace_private.wp_request from public, anon, authenticated, service_role;
-- The executor never deletes: a request keeps its last outcome.
grant select, insert, update on workspace_private.wp_request to workspace_executor;
create policy workspace_executor_owner_rows on workspace_private.wp_request to workspace_executor
  using (owner_subject = (select workspace_private.planning_actor()))
  with check (owner_subject = (select workspace_private.planning_actor()));

create function workspace_private.wp_request_response(p_row workspace_private.wp_request, p_replayed boolean)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object('operationId', p_row.operation_id, 'taskKey', p_row.task_key,
    'approvalText', p_row.approval_text, 'sourceSha', p_row.source_sha, 'status', p_row.status,
    'detail', p_row.detail, 'attempts', p_row.attempts, 'createdAt', p_row.created_at,
    'updatedAt', p_row.updated_at, 'replayed', p_replayed)
$$;

-- Records the owner's request. Idempotent per operation id: the same body returns the stored row (replayed), another
-- body under the same id is operation_conflict. Typed refusals: invalid_request, invalid_wp_request,
-- already_requested (a live request for the same task exists).
create function public.workspace_request_wp(p_version smallint, p_operation_id uuid, p_request jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  prior workspace_private.wp_request;
  created workspace_private.wp_request;
  request_digest bytea;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_operation_id is null or p_request is null
     or jsonb_typeof(p_request) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  if exists (select from jsonb_object_keys(p_request) k where k <> all (array['taskKey', 'approvalText', 'sourceSha']))
     or exists (select from unnest(array['taskKey', 'approvalText', 'sourceSha']) k
       where jsonb_typeof(p_request->k) is distinct from 'string')
     or (p_request->>'taskKey') !~ '^PT-[0-9]{3}$'
     or (p_request->>'sourceSha') !~ '^[0-9a-f]{40}$'
     or (p_request->>'approvalText') is distinct from btrim(p_request->>'approvalText')
     or char_length(p_request->>'approvalText') not between 1 and 500
     or (p_request->>'approvalText') ~ '[[:cntrl:]]' then
    raise exception using errcode = '22023', message = 'invalid_wp_request';
  end if;
  request_digest := sha256(convert_to(jsonb_build_array('request_wp', p_version, p_operation_id, p_request)::text,
    'UTF8'));

  -- Serialize the owner's requests, so a double click and a concurrent tab see one another.
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.wp_request', 0));
  select * into prior from workspace_private.wp_request where owner_subject = actor and operation_id = p_operation_id;
  if found then
    if prior.request_digest <> request_digest then
      raise exception using errcode = '22023', message = 'operation_conflict';
    end if;
    return workspace_private.wp_request_response(prior, true);
  end if;
  begin
    insert into workspace_private.wp_request (owner_subject, operation_id, task_key, approval_text, source_sha,
      request_digest, status)
    values (actor, p_operation_id, p_request->>'taskKey', p_request->>'approvalText', p_request->>'sourceSha',
      request_digest, 'requested')
    returning * into created;
  exception when unique_violation then
    raise exception using errcode = '22023', message = 'already_requested';
  end;
  return workspace_private.wp_request_response(created, false);
end;
$$;

-- Records the outcome of one dispatch attempt. `dispatch_failed` (GitHub refused) and `ambiguous` (no answer) may be
-- followed by another attempt on the same operation id. `dispatched` is final except for one move: the owner, having
-- seen the workflow run fail or be cancelled without a pull request, releases it as `dispatch_failed` with detail
-- `run_failed`, which frees the task and lets the same operation id be dispatched again. Typed refusals:
-- invalid_request, request_missing, invalid_transition, already_requested.
create function public.workspace_settle_wp_request(p_version smallint, p_operation_id uuid, p_outcome text,
  p_detail text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  v_row workspace_private.wp_request;
  settled workspace_private.wp_request;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_operation_id is null
     or p_outcome is null or p_outcome <> all (array['dispatched', 'dispatch_failed', 'ambiguous'])
     or (p_detail is not null and p_detail !~ '^[a-z_]{1,40}$') then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.wp_request', 0));
  select * into v_row from workspace_private.wp_request
    where owner_subject = actor and operation_id = p_operation_id for update;
  if not found then
    raise exception using errcode = '22023', message = 'request_missing';
  end if;
  if v_row.status = 'dispatched'
     and not (p_outcome = 'dispatch_failed' and p_detail is not distinct from 'run_failed') then
    raise exception using errcode = '22023', message = 'invalid_transition';
  end if;
  begin
    update workspace_private.wp_request
      set status = p_outcome, detail = p_detail, attempts = attempts + 1, updated_at = statement_timestamp()
      where owner_subject = actor and operation_id = p_operation_id
      returning * into settled;
  exception when unique_violation then
    -- A failed request came back to life while another request for the same task is live.
    raise exception using errcode = '22023', message = 'already_requested';
  end;
  return workspace_private.wp_request_response(settled, false);
end;
$$;

-- The owner's requests, newest first (at most 100), for the status shown next to each task.
create function public.workspace_list_wp_requests(p_version smallint)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  return coalesce((select jsonb_agg(workspace_private.wp_request_response(r, false) order by r.created_at desc)
    from (select * from workspace_private.wp_request where owner_subject = actor
          order by created_at desc limit 100) r), '[]'::jsonb);
end;
$$;

-- Owned by the non-login executor, as the earlier Workspace RPCs (20261214140000): the definer rights are the
-- executor's, never the migration role's.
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
    'public.workspace_request_wp(smallint,uuid,jsonb)',
    'public.workspace_settle_wp_request(smallint,uuid,text,text)',
    'public.workspace_list_wp_requests(smallint)'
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
revoke all on function workspace_private.wp_request_response(workspace_private.wp_request, boolean)
  from public, anon, authenticated, service_role;
grant execute on function workspace_private.wp_request_response(workspace_private.wp_request, boolean)
  to workspace_executor;
