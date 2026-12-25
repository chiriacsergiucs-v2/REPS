-- Audit P1-76: two Workspace commands raised on a retry of a call that had succeeded. A repeated reconciliation
-- (invalid_request) and a repeated `dispatched` settle (invalid_transition) now answer as success. Bodies are copied
-- from 20261215090000_workspace_repository_sync.sql and 20261215120000_workspace_wp_request.sql. The functions belong
-- to workspace_executor, so they are replaced as that role; the membership is restored after. Forward-only (QG-10).

do $$
declare
  executor_create boolean := has_schema_privilege('workspace_executor', 'public', 'CREATE');
  direct record;
begin
  select m.set_option, m.inherit_option into direct from pg_auth_members m
    where m.roleid = 'workspace_executor'::regrole and m.member = current_user::regrole
    order by m.set_option desc limit 1;
  if direct.set_option is distinct from true then
    execute format('grant workspace_executor to %I with set true', current_user);
  end if;
  if not executor_create then grant create on schema public to workspace_executor; end if;
  -- Kept for the restore block below, which runs after `reset role`.
  perform set_config('reps.restore', jsonb_build_object('create', executor_create, 'set', direct.set_option)::text, true);
end;
$$;
set local role workspace_executor;

create or replace function public.workspace_reconcile_repository_pointer(p_version smallint, p_sha text, p_sequence bigint)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  current_pointer workspace_private.repository_pointer;
  moved workspace_private.repository_pointer;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_sha is null or (p_sha !~ '^[0-9a-f]{40}$' or p_sha ~ '^0{40}$') or p_sequence is null
     or p_sequence < 0 then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.repository_sync:' || actor::text, 0));
  select * into current_pointer from workspace_private.repository_pointer where owner_subject = actor for update;
  if not found then
    raise exception using errcode = '22023', message = 'pointer_missing';
  end if;
  if not exists (select from workspace_private.repository_snapshot where owner_subject = actor and sha = p_sha) then
    raise exception using errcode = '22023', message = 'snapshot_missing';
  end if;
  if p_sha = current_pointer.sha then
    -- A repeat of the reconciliation that set the current pointer answers its result again; nothing moves.
    if exists (select from workspace_private.repository_reconciliation
               where owner_subject = actor and to_sha = p_sha and to_epoch = current_pointer.epoch) then
      return workspace_private.repository_pointer_response(current_pointer, 'reconciled');
    end if;
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  update workspace_private.repository_pointer
    set sha = p_sha, epoch = epoch + 1, sequence = p_sequence, moved_at = greatest(moved_at, statement_timestamp()),
        verified_at = greatest(verified_at, statement_timestamp())
    where owner_subject = actor returning * into moved;
  insert into workspace_private.repository_reconciliation (owner_subject, from_sha, to_sha, from_epoch, to_epoch)
  values (actor, current_pointer.sha, p_sha, current_pointer.epoch, moved.epoch);
  return workspace_private.repository_pointer_response(moved, 'reconciled');
end;
$$;

create or replace function public.workspace_settle_wp_request(p_version smallint, p_operation_id uuid, p_outcome text,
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
  -- A repeat of the settle that made it dispatched answers the request again, without another attempt.
  if v_row.status = 'dispatched' and p_outcome = 'dispatched' and v_row.detail is not distinct from p_detail then
    return workspace_private.wp_request_response(v_row, true);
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

reset role;
do $$
declare restore jsonb := current_setting('reps.restore')::jsonb;
begin
  if not (restore->>'create')::boolean then revoke create on schema public from workspace_executor; end if;
  if restore->>'set' is null then
    execute format('revoke workspace_executor from %I', current_user);
  elsif not (restore->>'set')::boolean then
    execute format('grant workspace_executor to %I with set false', current_user);
  end if;
end;
$$;
