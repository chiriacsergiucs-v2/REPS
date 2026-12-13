-- DP-01 additions (owner-approved 2026-12-13, PR #49 review): every saved planning value is retained per item
-- revision, and a saved item whose source fingerprint changed can be explicitly rebound to the active source.
-- Additive and forward-only; 20261213121500 is not edited.

-- History stores the affected field names; this table stores the full values of every item revision, so any
-- earlier priority, outcome, rationale or note can be reconstructed (FLOW 03 "revision history").
create table workspace_private.planning_item_version (
  stable_key text not null,
  item_revision bigint not null check (item_revision > 0),
  source_sha text not null,
  priority text,
  outcome text,
  rationale text,
  note text,
  recorded_at timestamptz not null,
  primary key (stable_key, item_revision)
);
alter table workspace_private.planning_item_version enable row level security;
revoke all on workspace_private.planning_item_version from public, anon, authenticated, service_role;
grant insert on workspace_private.planning_item_version to workspace_executor;
create policy workspace_executor_access on workspace_private.planning_item_version
  to workspace_executor using (true) with check (true);

create function workspace_private.record_item_version()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  insert into workspace_private.planning_item_version
    (stable_key, item_revision, source_sha, priority, outcome, rationale, note, recorded_at)
  values (new.stable_key, new.item_revision, new.source_sha, new.priority, new.outcome, new.rationale, new.note,
    new.updated_at);
  return null;
end;
$$;
revoke all on function workspace_private.record_item_version() from public, anon, authenticated, service_role;
grant execute on function workspace_private.record_item_version() to workspace_executor;
create trigger record_item_version after insert or update on workspace_private.planning_item
  for each row execute function workspace_private.record_item_version();

insert into workspace_private.planning_item_version
  (stable_key, item_revision, source_sha, priority, outcome, rationale, note, recorded_at)
select stable_key, item_revision, source_sha, priority, outcome, rationale, note, updated_at
from workspace_private.planning_item
on conflict do nothing;

-- Rebinds a saved item to the active source after its fingerprint changed, keeping its values. The key must still
-- exist in the active registry; a removed key stays archived. Idempotent per operation id like the other commands.
create function public.workspace_reconcile_planning(
  p_version smallint, p_operation_id uuid, p_source_sha text, p_key text
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  head workspace_private.planning_head;
  prior workspace_private.planning_item;
  saved workspace_private.planning_item;
  receipt workspace_private.planning_receipt;
  registry workspace_private.source_registry;
  request_digest bytea;
  response jsonb;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_operation_id is null or p_key is null or char_length(p_key) > 128 then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  request_digest := sha256(convert_to(jsonb_build_array('reconcile', p_version, p_source_sha, p_key)::text, 'UTF8'));

  select * into head from workspace_private.planning_head for update;
  select * into receipt from workspace_private.planning_receipt where actor_subject = actor and operation_id = p_operation_id;
  if found then
    if receipt.request_digest <> request_digest then
      raise exception using errcode = '22023', message = 'operation_conflict';
    end if;
    return receipt.response;
  end if;
  if head.source_sha is null or p_source_sha is distinct from head.source_sha then
    raise exception using errcode = '22023', message = 'stale_source';
  end if;
  select * into registry from workspace_private.source_registry where source_sha = head.source_sha and stable_key = p_key;
  select * into prior from workspace_private.planning_item where stable_key = p_key;
  if registry.stable_key is null or prior.stable_key is null then
    raise exception using errcode = '22023', message = 'invalid_key';
  end if;
  if exists (select from workspace_private.source_registry r where r.source_sha = prior.source_sha
               and r.stable_key = p_key and r.fingerprint = registry.fingerprint) then
    saved := prior;
  else
    update workspace_private.planning_head set planning_revision = planning_revision + 1 where singleton
      returning * into head;
    update workspace_private.planning_item set source_sha = head.source_sha, item_revision = head.planning_revision,
      updated_at = statement_timestamp() where stable_key = p_key returning * into saved;
    insert into workspace_private.planning_history
      (planning_revision, stable_key, actor_subject, operation_id, source_sha, fields)
      values (head.planning_revision, p_key, actor, p_operation_id, head.source_sha, array['source']);
  end if;
  response := jsonb_build_object('revision', head.source_sha, 'planningRevision', head.planning_revision,
    'item', workspace_private.planning_response(saved));
  insert into workspace_private.planning_receipt (actor_subject, operation_id, request_digest, response)
    values (actor, p_operation_id, request_digest, response);
  return response;
end;
$$;

-- Same ownership and grant pattern as the other Workspace RPCs (20261213121500).
do $$
declare
  signature text := 'public.workspace_reconcile_planning(smallint,uuid,text,text)';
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
  execute format('alter function %s owner to workspace_executor', signature);
  execute format('revoke all on function %s from public, anon, authenticated, service_role', signature);
  execute format('grant execute on function %s to authenticated', signature);
  if not executor_create then revoke create on schema public from workspace_executor; end if;
  if direct_set is null then
    execute format('revoke workspace_executor from %I', current_user);
  elsif not direct_set then
    execute format('grant workspace_executor to %I with set false', current_user);
  end if;
end;
$$;
