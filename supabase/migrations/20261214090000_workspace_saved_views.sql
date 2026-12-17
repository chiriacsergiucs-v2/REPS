-- WS-15 (DP-04, owner decision 2026-12-14): saved Workspace views and the owner's synchronized preferences in the
-- private planning schema. Additive and forward-only; earlier Workspace migrations are not edited. Live activation stays
-- separate (G-117).
--
-- A row is either a named saved view (versioned query: filters, sorts, groups, columns; density; preferences) or the
-- owner's single preferences row (density and preferences, no query). The query is stored as the client sent it,
-- with its query schema version, so a field a later client no longer knows is kept and shown as suspended there
-- (WS-AC-15-03), never dropped here.
create table workspace_private.saved_view (
  view_id uuid primary key,
  owner_subject uuid not null,
  kind text not null check (kind in ('view', 'preferences')),
  name text check (name = btrim(name) and char_length(name) between 1 and 80),
  query_version smallint check (query_version >= 1),
  query jsonb check (jsonb_typeof(query) = 'object' and octet_length(query::text) <= 16384),
  density text not null check (density in ('compact', 'comfortable')),
  preferences jsonb not null default '{}'::jsonb
    check (jsonb_typeof(preferences) = 'object' and octet_length(preferences::text) <= 4096),
  revision bigint not null check (revision > 0),
  deleted_at timestamptz,
  updated_at timestamptz not null default now(),
  check (case kind
    when 'view' then name is not null and query_version is not null and query is not null
    else name is null and query_version is null and query is null and deleted_at is null end)
);
-- One preferences row per owner, and view names unique per owner among views that are not deleted.
create unique index saved_view_one_preferences on workspace_private.saved_view (owner_subject)
  where kind = 'preferences';
create unique index saved_view_active_name on workspace_private.saved_view (owner_subject, lower(name))
  where kind = 'view' and deleted_at is null;

alter table workspace_private.saved_view enable row level security;
revoke all on workspace_private.saved_view from public, anon, authenticated, service_role;
-- The executor never deletes: a removed view is marked deleted (the generic WS-T-SEC-01 sweep checks this).
grant select, insert, update on workspace_private.saved_view to workspace_executor;
-- Owner-only rows: the executor sees and writes only the calling subject's rows, on top of the owner guard each
-- RPC runs first (workspace_private.require_owner, 20261213070000).
create policy workspace_executor_owner_rows on workspace_private.saved_view to workspace_executor
  using (owner_subject = (select workspace_private.planning_actor()))
  with check (owner_subject = (select workspace_private.planning_actor()));

create function workspace_private.saved_view_response(p_view workspace_private.saved_view)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object('id', p_view.view_id, 'kind', p_view.kind, 'name', p_view.name,
    'queryVersion', p_view.query_version, 'query', p_view.query, 'density', p_view.density,
    'preferences', p_view.preferences, 'revision', p_view.revision, 'deleted', p_view.deleted_at is not null,
    'updatedAt', p_view.updated_at)
$$;

create function public.workspace_list_views(p_version smallint)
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
  return jsonb_build_object('asOf', statement_timestamp(),
    'views', (select coalesce(jsonb_agg(workspace_private.saved_view_response(v)
        order by v.kind, lower(v.name) collate "C", v.view_id), '[]'::jsonb)
      from workspace_private.saved_view v where v.owner_subject = actor and v.deleted_at is null));
end;
$$;

-- Creates (expected revision 0), replaces or, with a null view, deletes one saved view; idempotent per operation id
-- with the same receipts as the planning commands. A stale expected revision is a typed conflict, never a merge.
create function public.workspace_save_view(
  p_version smallint, p_operation_id uuid, p_view_id uuid, p_expected_revision bigint, p_view jsonb
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  prior workspace_private.saved_view;
  saved workspace_private.saved_view;
  receipt workspace_private.planning_receipt;
  request_digest bytea;
  response jsonb;
  v_kind text;
  allowed text[];
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_operation_id is null or p_view_id is null or p_expected_revision is null
     or p_expected_revision < 0 or (p_view is not null and jsonb_typeof(p_view) is distinct from 'object') then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  if p_view is not null then
    v_kind := p_view->>'kind';
    allowed := case v_kind
      when 'view' then array['kind', 'name', 'queryVersion', 'query', 'density', 'preferences']
      when 'preferences' then array['kind', 'density', 'preferences'] end;
    if allowed is null
       or exists (select from jsonb_object_keys(p_view) k where k <> all (allowed))
       or exists (select from unnest(allowed) k where not p_view ? k)
       or jsonb_typeof(p_view->'density') is distinct from 'string'
       or (p_view->>'density') not in ('compact', 'comfortable')
       or jsonb_typeof(p_view->'preferences') is distinct from 'object'
       or octet_length((p_view->'preferences')::text) > 4096 then
      raise exception using errcode = '22023', message = 'invalid_view';
    end if;
    if v_kind = 'view' and (
         jsonb_typeof(p_view->'name') is distinct from 'string'
         or (p_view->>'name') is distinct from btrim(p_view->>'name')
         or char_length(p_view->>'name') not between 1 and 80
         or jsonb_typeof(p_view->'queryVersion') is distinct from 'number'
         or (p_view->>'queryVersion') !~ '^[1-9][0-9]{0,3}$'
         or jsonb_typeof(p_view->'query') is distinct from 'object'
         or octet_length((p_view->'query')::text) > 16384
         or (select count(*) from jsonb_object_keys(p_view->'query')) > 40
         or exists (select from jsonb_each(p_view->'query') q
           where char_length(q.key) not between 1 and 64 or jsonb_typeof(q.value) is distinct from 'array'
             or jsonb_array_length(q.value) not between 1 and 50
             or exists (select from jsonb_array_elements(q.value) e
               where jsonb_typeof(e) is distinct from 'string' or char_length(e #>> '{}') > 200))) then
      raise exception using errcode = '22023', message = 'invalid_view';
    end if;
  end if;
  request_digest := sha256(convert_to(jsonb_build_array('save_view', p_version, p_view_id, p_expected_revision,
    p_view)::text, 'UTF8'));

  -- Serialize the owner's view commands, so a retried operation, names and the preferences row stay consistent.
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.saved_view:' || actor::text, 0));
  select * into receipt from workspace_private.planning_receipt
    where actor_subject = actor and operation_id = p_operation_id;
  if found then
    if receipt.request_digest <> request_digest then
      raise exception using errcode = '22023', message = 'operation_conflict';
    end if;
    return receipt.response;
  end if;

  select * into prior from workspace_private.saved_view where view_id = p_view_id and owner_subject = actor;
  if p_expected_revision <> coalesce(prior.revision, 0) then
    raise exception using errcode = '22023', message = 'stale_revision';
  end if;
  if prior.deleted_at is not null or (prior.view_id is null and p_view is null)
     or (prior.view_id is not null and p_view is not null and prior.kind <> v_kind)
     or (p_view is null and prior.kind = 'preferences') then
    raise exception using errcode = '22023', message = 'invalid_key';
  end if;
  if v_kind = 'preferences' and exists (select from workspace_private.saved_view
       where owner_subject = actor and kind = 'preferences' and view_id <> p_view_id) then
    -- Another device created the preferences row first: read it and retry on its revision.
    raise exception using errcode = '22023', message = 'stale_revision';
  end if;
  if v_kind = 'view' and exists (select from workspace_private.saved_view
       where owner_subject = actor and kind = 'view' and deleted_at is null and view_id <> p_view_id
         and lower(name) = lower(p_view->>'name')) then
    raise exception using errcode = '22023', message = 'duplicate_name';
  end if;

  if p_view is null then
    update workspace_private.saved_view set deleted_at = statement_timestamp(), revision = revision + 1,
      updated_at = statement_timestamp() where view_id = p_view_id returning * into saved;
  elsif prior.view_id is null then
    -- A view id held by another subject is invisible here and fails the primary key: no row of theirs is touched,
    -- and the caller gets the same typed invalid_key as for any id it cannot use (QG-15).
    begin
      insert into workspace_private.saved_view (view_id, owner_subject, kind, name, query_version, query, density,
        preferences, revision, updated_at)
      values (p_view_id, actor, v_kind, p_view->>'name', (p_view->>'queryVersion')::smallint, p_view->'query',
        p_view->>'density', p_view->'preferences', 1, statement_timestamp())
      returning * into saved;
    exception when unique_violation then
      raise exception using errcode = '22023', message = 'invalid_key';
    end;
  else
    update workspace_private.saved_view set name = p_view->>'name',
      query_version = (p_view->>'queryVersion')::smallint, query = p_view->'query', density = p_view->>'density',
      preferences = p_view->'preferences', revision = revision + 1, updated_at = statement_timestamp()
    where view_id = p_view_id returning * into saved;
  end if;
  response := jsonb_build_object('view', workspace_private.saved_view_response(saved));
  insert into workspace_private.planning_receipt (actor_subject, operation_id, request_digest, response)
    values (actor, p_operation_id, request_digest, response);
  return response;
end;
$$;

-- Same ownership and grant pattern as the other Workspace RPCs (20261213121500, 20261213160000).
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
    'public.workspace_list_views(smallint)',
    'public.workspace_save_view(smallint,uuid,uuid,bigint,jsonb)'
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
revoke all on function workspace_private.saved_view_response(workspace_private.saved_view)
  from public, anon, authenticated, service_role;
grant execute on function workspace_private.saved_view_response(workspace_private.saved_view) to workspace_executor;
