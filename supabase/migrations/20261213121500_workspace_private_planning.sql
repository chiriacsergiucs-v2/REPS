-- DP-01: workspace planning is private and independent of journal tables.
create table workspace_private.source_revision (
  source_sha text primary key check (source_sha ~ '^[0-9a-f]{40}$'),
  snapshot_digest text not null check (snapshot_digest ~ '^[0-9a-f]{64}$'),
  schema_version smallint not null check (schema_version = 1),
  published_at timestamptz not null default now()
);
create table workspace_private.source_registry (
  source_sha text not null references workspace_private.source_revision,
  stable_key text not null,
  source_id text not null,
  kind text not null,
  fingerprint text not null check (fingerprint ~ '^[0-9a-f]{64}$'),
  primary key (source_sha, stable_key),
  unique (source_sha, source_id),
  check (source_id <> '' and kind <> '' and stable_key = kind || ':' || source_id)
);
create table workspace_private.planning_head (
  singleton boolean primary key default true check (singleton),
  source_sha text not null references workspace_private.source_revision,
  planning_revision bigint not null default 0 check (planning_revision >= 0)
);
create table workspace_private.planning_item (
  stable_key text primary key,
  source_sha text not null,
  item_revision bigint not null check (item_revision > 0),
  priority text check (priority in ('critical', 'high', 'medium', 'low')),
  outcome text check (outcome in ('approve', 'defer', 'reject', 'discuss')),
  rationale text check (char_length(rationale) <= 4000),
  note text check (char_length(note) <= 4000),
  updated_at timestamptz not null default now(),
  foreign key (source_sha, stable_key) references workspace_private.source_registry
);
create table workspace_private.planning_receipt (
  actor_subject uuid not null,
  operation_id uuid not null,
  request_digest bytea not null check (octet_length(request_digest) = 32),
  response jsonb not null,
  created_at timestamptz not null default now(),
  primary key (actor_subject, operation_id)
);
create table workspace_private.planning_history (
  planning_revision bigint not null,
  stable_key text not null,
  actor_subject uuid not null,
  operation_id uuid not null,
  source_sha text not null,
  fields text[] not null,
  created_at timestamptz not null default now(),
  primary key (planning_revision, stable_key),
  foreign key (source_sha, stable_key) references workspace_private.source_registry
);
create table workspace_private.legacy_import (
  export_digest bytea primary key check (octet_length(export_digest) = 32),
  original_export text not null,
  actor_subject uuid not null,
  operation_id uuid not null,
  source_sha text not null references workspace_private.source_revision,
  response jsonb not null,
  created_at timestamptz not null default now()
);

-- The non-login executor can operate only on planning data. Source publication and
-- owner binding remain operator actions. The executor may update only the head's revision.
grant select on workspace_private.source_registry, workspace_private.planning_head to workspace_executor;
grant update (planning_revision) on workspace_private.planning_head to workspace_executor;
grant select, insert, update on workspace_private.planning_item to workspace_executor;
grant select, insert on workspace_private.planning_receipt to workspace_executor;
grant insert on workspace_private.planning_history to workspace_executor;
grant select (export_digest, response), insert on workspace_private.legacy_import to workspace_executor;

do $$
declare relation text;
begin
  foreach relation in array array['source_revision', 'source_registry', 'planning_head', 'planning_item',
                                  'planning_receipt', 'planning_history', 'legacy_import'] loop
    execute format('alter table workspace_private.%I enable row level security', relation);
    execute format('revoke all on workspace_private.%I from public, anon, authenticated, service_role', relation);
    -- Privileges above still restrict each action, including on rows admitted by RLS.
    execute format('create policy workspace_executor_access on workspace_private.%I to workspace_executor using (true) with check (true)', relation);
  end loop;
end;
$$;

-- Only this narrow bridge runs with the migration role's auth schema access.
create function workspace_private.planning_actor()
returns uuid language sql stable security definer set search_path = ''
as $$
  select auth.uid()
$$;

create or replace function workspace_private.require_owner()
returns void language plpgsql security invoker set search_path = ''
as $$
declare caller_subject uuid := workspace_private.planning_actor();
begin
  if not exists (
    select 1 from workspace_private.owner_binding
    where subject = caller_subject and revoked_at is null
  ) then
    raise exception using errcode = '42501', message = 'Workspace access denied';
  end if;
end;
$$;

create function workspace_private.planning_response(p_item workspace_private.planning_item)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object('key', p_item.stable_key, 'revision', p_item.item_revision,
    'priority', p_item.priority, 'outcome', p_item.outcome, 'rationale', p_item.rationale,
    'note', p_item.note, 'updatedAt', p_item.updated_at)
$$;

create function workspace_private.preview_legacy(p_source_sha text, p_revision bigint, p_original text)
returns jsonb language plpgsql stable set search_path = ''
as $$
declare
  envelope json;
  entries json;
  classified jsonb;
  digest text;
begin
  if p_original is null or octet_length(p_original) > 1048576 then
    raise exception using errcode = '22023', message = 'invalid_export';
  end if;
  begin
    envelope := p_original::json;
    -- Force escape decoding here while keeping the original JSON for duplicate detection.
    perform p_original::jsonb;
  exception when data_exception then
    raise exception using errcode = '22023', message = 'invalid_export';
  end;
  if json_typeof(envelope) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'invalid_export';
  end if;
  if exists (select from json_each(envelope) where key = 'v') then
    if envelope->>'v' is distinct from '1' or (select count(*) from json_each(envelope) where key = 'v') <> 1 then
      raise exception using errcode = '22023', message = 'invalid_export';
    end if;
  elsif ((envelope->>'head') ~ '^[0-9a-f]{7,40}$' and json_typeof(envelope->'exportedAt') = 'string') is distinct from true then
    raise exception using errcode = '22023', message = 'invalid_export';
  end if;
  if (select count(*) from json_each(envelope) where key = 'decisions') <> 1 then
    raise exception using errcode = '22023', message = 'invalid_export';
  end if;
  entries := envelope->'decisions';
  if json_typeof(entries) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'invalid_export';
  end if;
  if (select count(*) from json_each(entries)) > 1000 then
    raise exception using errcode = '22023', message = 'invalid_export';
  end if;

  -- Legacy exports do not attest the positional mapping. Preserve order records in
  -- the original export and never map them using today's queue.
  with candidate as (
    select e.key as legacy_key, e.value as raw, r.stable_key, r.kind,
      count(*) over (partition by r.stable_key) as target_count
    from json_each(entries) e
    left join workspace_private.source_registry r on r.source_sha = p_source_sha
      and (r.source_id = e.key or r.stable_key = e.key)
  ), disposition as (
    select legacy_key, stable_key, raw,
      case
        when legacy_key like 'order:%' then 'unproven_order'
        when stable_key is null then 'unknown_key'
        when target_count > 1 then 'ambiguous_target'
        when kind <> 'decision' then 'incompatible_kind'
        when json_typeof(raw) is distinct from 'object' then 'invalid_record'
        when (select count(*) from json_each(raw)) <> (select count(distinct key) from json_each(raw))
          then 'invalid_record'
        when exists (select from json_each(raw) e where e.key not in ('d', 'n')) then 'unknown_fields'
        when (raw->>'d') is null and nullif(raw->>'n', '') is null then 'empty_record'
        when raw->>'d' is not null and (raw->>'d') not in ('approve', 'defer', 'reject', 'discuss')
          then 'invalid_record'
        when raw->>'n' is not null and (json_typeof(raw->'n') <> 'string' or char_length(raw->>'n') > 4000)
          then 'invalid_record'
        when exists (select from workspace_private.planning_item i where i.stable_key = candidate.stable_key)
          then 'already_saved'
        else null
      end as reason
    from candidate
  )
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'legacyKey', legacy_key, 'key', stable_key, 'reason', reason,
    'outcome', case when reason is null then raw->>'d' end,
    'rationale', case when reason is null then raw->>'n' end
  )) order by legacy_key collate "C", stable_key collate "C", reason collate "C"), '[]'::jsonb)
  into classified from disposition;

  digest := encode(sha256(convert_to(jsonb_build_array(
    1, p_source_sha, p_revision, encode(sha256(convert_to(p_original, 'UTF8')), 'hex'), classified
  )::text, 'UTF8')), 'hex');
  return jsonb_build_object('revision', p_source_sha, 'planningRevision', p_revision,
    'confirmation', digest, 'records', classified);
end;
$$;

create function public.workspace_get_planning(
  p_version smallint, p_source_sha text, p_keys text[], p_planning_revision bigint default null
)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare head workspace_private.planning_head;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  if p_version is distinct from 1 or p_keys is null or cardinality(p_keys) > 100 or
    exists (select from unnest(p_keys) k where k is null or char_length(k) > 128) then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  select * into head from workspace_private.planning_head;
  if head.source_sha is null or p_source_sha is distinct from head.source_sha then
    raise exception using errcode = '22023', message = 'stale_source';
  end if;
  if p_planning_revision is not null and p_planning_revision <> head.planning_revision then
    raise exception using errcode = '22023', message = 'stale_revision';
  end if;
  return jsonb_build_object(
    'revision', head.source_sha, 'planningRevision', head.planning_revision,
    'asOf', statement_timestamp(),
    'reconciliationKeys', (select coalesce(jsonb_agg(i.stable_key order by i.stable_key), '[]'::jsonb)
      from workspace_private.planning_item i
      join workspace_private.source_registry prior on prior.source_sha = i.source_sha and prior.stable_key = i.stable_key
      left join workspace_private.source_registry r on r.source_sha = head.source_sha and r.stable_key = i.stable_key
      where i.stable_key = any(p_keys) and r.fingerprint is distinct from prior.fingerprint),
    'items', (select coalesce(jsonb_agg(workspace_private.planning_response(i) order by i.stable_key), '[]'::jsonb)
      from workspace_private.planning_item i join workspace_private.source_registry r
        on r.source_sha = head.source_sha and r.stable_key = i.stable_key
      join workspace_private.source_registry prior on prior.source_sha = i.source_sha and prior.stable_key = i.stable_key
      where i.stable_key = any(p_keys) and r.fingerprint = prior.fingerprint)
  );
end;
$$;

create function public.workspace_mutate_planning(
  p_version smallint, p_operation_id uuid, p_source_sha text, p_key text,
  p_expected_revision bigint, p_patch jsonb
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
  if p_version is distinct from 1 or p_operation_id is null or p_key is null or char_length(p_key) > 128 or
     p_expected_revision is null or p_expected_revision < 0 or jsonb_typeof(p_patch) is distinct from 'object' or
     p_patch = '{}'::jsonb then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  if exists (select from jsonb_each(p_patch) e
    where e.key not in ('priority', 'outcome', 'rationale', 'note')
    or jsonb_typeof(e.value) not in ('string', 'null')
    or char_length(e.value #>> '{}') > 4000) then
    raise exception using errcode = '22023', message = 'invalid_patch';
  end if;
  if (p_patch->>'priority') not in ('critical', 'high', 'medium', 'low') or
     (p_patch->>'outcome') not in ('approve', 'defer', 'reject', 'discuss') then
    raise exception using errcode = '22023', message = 'invalid_patch';
  end if;
  request_digest := sha256(convert_to(jsonb_build_array('mutate', p_version, p_source_sha, p_key,
    p_expected_revision, p_patch)::text, 'UTF8'));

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
  if not found or (registry.kind <> 'decision' and p_patch ?| array['outcome', 'rationale']) then
    raise exception using errcode = '22023', message = 'invalid_key';
  end if;
  select * into prior from workspace_private.planning_item where stable_key = p_key;
  if prior.item_revision is not null and not exists (
    select from workspace_private.source_registry r where r.source_sha = prior.source_sha
      and r.stable_key = p_key and r.fingerprint = registry.fingerprint
  ) then
    raise exception using errcode = '22023', message = 'stale_source';
  end if;
  if p_expected_revision <> coalesce(prior.item_revision, 0) then
    raise exception using errcode = '22023', message = 'stale_revision';
  end if;

  update workspace_private.planning_head set planning_revision = planning_revision + 1 where singleton returning * into head;
  insert into workspace_private.planning_item (
    stable_key, source_sha, item_revision, priority, outcome, rationale, note, updated_at
  ) values (p_key, p_source_sha, head.planning_revision,
    case when p_patch ? 'priority' then p_patch->>'priority' else prior.priority end,
    case when p_patch ? 'outcome' then p_patch->>'outcome' else prior.outcome end,
    case when p_patch ? 'rationale' then p_patch->>'rationale' else prior.rationale end,
    case when p_patch ? 'note' then p_patch->>'note' else prior.note end, statement_timestamp()
  ) on conflict (stable_key) do update set source_sha = excluded.source_sha, item_revision = excluded.item_revision,
    priority = excluded.priority, outcome = excluded.outcome, rationale = excluded.rationale, note = excluded.note,
    updated_at = excluded.updated_at
  returning * into saved;
  insert into workspace_private.planning_history (planning_revision, stable_key, actor_subject, operation_id, source_sha, fields)
    values (head.planning_revision, p_key, actor, p_operation_id, p_source_sha, array(select jsonb_object_keys(p_patch)));
  response := jsonb_build_object('revision', p_source_sha, 'planningRevision', head.planning_revision,
    'item', workspace_private.planning_response(saved));
  insert into workspace_private.planning_receipt (actor_subject, operation_id, request_digest, response)
    values (actor, p_operation_id, request_digest, response);
  return response;
end;
$$;

create function public.workspace_preview_legacy(p_version smallint, p_source_sha text, p_original text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare head workspace_private.planning_head;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  if p_version is distinct from 1 then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  select * into head from workspace_private.planning_head;
  if head.source_sha is null or p_source_sha is distinct from head.source_sha then
    raise exception using errcode = '22023', message = 'stale_source';
  end if;
  return workspace_private.preview_legacy(head.source_sha, head.planning_revision, p_original);
end;
$$;

create function public.workspace_import_legacy(
  p_version smallint, p_operation_id uuid, p_source_sha text, p_original text, p_confirmation text
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  head workspace_private.planning_head;
  receipt workspace_private.planning_receipt;
  prior_response jsonb;
  preview jsonb;
  entry jsonb;
  request_digest bytea;
  v_export_digest bytea;
  response jsonb;
  imported integer := 0;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_operation_id is null or p_original is null or octet_length(p_original) > 1048576
    or p_confirmation is null or p_confirmation !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  v_export_digest := sha256(convert_to(p_original, 'UTF8'));
  request_digest := sha256(convert_to(jsonb_build_array('import', p_version, p_source_sha,
    encode(v_export_digest, 'hex'), p_confirmation)::text, 'UTF8'));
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
  select i.response into prior_response from workspace_private.legacy_import i where i.export_digest = v_export_digest;
  if found then
    response := prior_response;
  else
    preview := workspace_private.preview_legacy(p_source_sha, head.planning_revision, p_original);
    if p_confirmation is distinct from preview->>'confirmation' then
      raise exception using errcode = '22023', message = 'stale_preview';
    end if;
    if exists (select from jsonb_array_elements(preview->'records') r where not (r ? 'reason')) then
      update workspace_private.planning_head set planning_revision = planning_revision + 1 where singleton returning * into head;
    end if;
    for entry in select value from jsonb_array_elements(preview->'records') where not (value ? 'reason') loop
      insert into workspace_private.planning_item (stable_key, source_sha, item_revision, outcome, rationale, updated_at)
        values (entry->>'key', p_source_sha, head.planning_revision, entry->>'outcome', entry->>'rationale', statement_timestamp());
      insert into workspace_private.planning_history (planning_revision, stable_key, actor_subject, operation_id, source_sha, fields)
        values (head.planning_revision, entry->>'key', actor, p_operation_id, p_source_sha, array['outcome', 'rationale']);
      imported := imported + 1;
    end loop;
    response := jsonb_build_object('revision', p_source_sha, 'planningRevision', head.planning_revision,
      'imported', imported, 'quarantined', jsonb_array_length(preview->'records') - imported);
    insert into workspace_private.legacy_import (export_digest, original_export, actor_subject, operation_id, source_sha, response)
      values (v_export_digest, p_original, actor, p_operation_id, p_source_sha, response);
  end if;
  insert into workspace_private.planning_receipt (actor_subject, operation_id, request_digest, response)
    values (actor, p_operation_id, request_digest, response);
  return response;
end;
$$;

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
    'public.workspace_get_planning(smallint,text,text[],bigint)',
    'public.workspace_mutate_planning(smallint,uuid,text,text,bigint,jsonb)',
    'public.workspace_preview_legacy(smallint,text,text)',
    'public.workspace_import_legacy(smallint,uuid,text,text,text)'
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
revoke all on function workspace_private.planning_actor(),
  workspace_private.planning_response(workspace_private.planning_item),
  workspace_private.preview_legacy(text,bigint,text) from public, anon, authenticated, service_role;
grant execute on function workspace_private.planning_actor(),
  workspace_private.planning_response(workspace_private.planning_item),
  workspace_private.preview_legacy(text,bigint,text) to workspace_executor;
