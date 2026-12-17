-- WS-20 (DP-05, owner decision 2026-12-14): durable state for continuous repository synchronization in the private
-- planning schema: webhook receipts (one per delivery id), immutable source snapshots, sync attempts and a single
-- current pointer that only moves forward. Additive and forward-only; earlier Workspace migrations are not edited.
-- This migration records and guards state only. It receives nothing: no function here calls the network, a webhook,
-- the GitHub API or an extension, and the webhook signing secret is stored nowhere in the database (the signature is
-- checked outside it, with a secret the caller holds, before any RPC below is called). The live webhook endpoint, the
-- GitHub App, the real secret and the deployed function stay open in G-129.
--
-- Access is owner-only: every RPC runs the owner guard first (workspace_private.require_owner, 20261213070000), the
-- tables are reachable by no API role, and each table has an owner policy. A service-only caller is not added: it
-- needs the deployed function that G-129 holds open.
--
-- Mirrors the pure model docs/research/dashboard/workspace/model/repository-sync.ts (WS-20). The pointer version is
-- (epoch, sequence), compared lexicographically, and only grows. `p_relation` is the caller's verified relation of the
-- candidate sha to the current pointer sha: same | ancestor | descendant | diverged. Arrival order decides nothing.

-- Webhook receipts (WS-AC-20-02): one per delivery id; the body digest tells a replay from a different body.
create table workspace_private.repository_receipt (
  owner_subject uuid not null,
  delivery_id text not null check (delivery_id = btrim(delivery_id) and char_length(delivery_id) between 1 and 200),
  repository text not null check (repository ~ '^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$'),
  sha text not null check (sha ~ '^[0-9a-f]{40}$'),
  body_digest bytea not null check (octet_length(body_digest) = 32),
  received_at timestamptz not null default now(),
  primary key (owner_subject, delivery_id)
);

-- Source snapshots (WS-AC-20-03): keyed by the exact 40-hex main sha, holding only the public projection and its
-- digest. Immutable: the executor has no update or delete grant, and a trigger refuses both for any other writer.
create table workspace_private.repository_snapshot (
  owner_subject uuid not null,
  sha text not null check (sha ~ '^[0-9a-f]{40}$'),
  repository text not null check (repository ~ '^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$'),
  content_digest bytea not null check (octet_length(content_digest) = 32),
  projection jsonb not null check (jsonb_typeof(projection) = 'object'),
  created_at timestamptz not null default now(),
  primary key (owner_subject, sha)
);

-- The one current pointer per owner (the owner is the only subject, so one row). `verified_at` is the last read that
-- confirmed the sha; the stale status is computed from it outside the database against an owner-set threshold.
create table workspace_private.repository_pointer (
  owner_subject uuid primary key,
  sha text not null check (sha ~ '^[0-9a-f]{40}$'),
  epoch integer not null check (epoch > 0),
  sequence bigint not null check (sequence >= 0),
  moved_at timestamptz not null,
  verified_at timestamptz not null,
  foreign key (owner_subject, sha) references workspace_private.repository_snapshot (owner_subject, sha)
);

-- Reconciliations of a force push: each explicit, approved move into a new epoch.
create table workspace_private.repository_reconciliation (
  owner_subject uuid not null,
  from_sha text not null check (from_sha ~ '^[0-9a-f]{40}$'),
  to_sha text not null check (to_sha ~ '^[0-9a-f]{40}$'),
  from_epoch integer not null,
  to_epoch integer not null,
  reconciled_at timestamptz not null default now(),
  primary key (owner_subject, to_epoch),
  check (to_epoch = from_epoch + 1),
  check (from_sha <> to_sha)
);

-- Sync attempts: a webhook or a periodic repair, with its outcome, idempotent per attempt id.
create table workspace_private.repository_attempt (
  owner_subject uuid not null,
  attempt_id uuid not null,
  kind text not null check (kind in ('webhook', 'repair')),
  outcome text not null check (outcome in ('initial', 'advanced', 'duplicate', 'stale', 'reconcile_required')),
  sha text not null check (sha ~ '^[0-9a-f]{40}$'),
  created_at timestamptz not null default now(),
  primary key (owner_subject, attempt_id)
);

create function workspace_private.repository_snapshot_immutable() returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception using errcode = '22023', message = 'snapshot_immutable';
end;
$$;
create trigger repository_snapshot_immutable before update or delete on workspace_private.repository_snapshot
  for each row execute function workspace_private.repository_snapshot_immutable();
create trigger repository_snapshot_no_truncate before truncate on workspace_private.repository_snapshot
  for each statement execute function workspace_private.repository_snapshot_immutable();

-- Defence in depth for the pointer, whatever writes it: the version (epoch, sequence) never decreases and the sha
-- never changes without it growing.
create function workspace_private.repository_pointer_forward() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.owner_subject <> old.owner_subject then
    raise exception using errcode = '22023', message = 'pointer_owner_immutable';
  end if;
  if (new.epoch, new.sequence) < (old.epoch, old.sequence)
     or ((new.epoch, new.sequence) = (old.epoch, old.sequence) and new.sha <> old.sha)
     or new.verified_at < old.verified_at then
    raise exception using errcode = '22023', message = 'pointer_backwards';
  end if;
  return new;
end;
$$;
create trigger repository_pointer_forward before update on workspace_private.repository_pointer
  for each row execute function workspace_private.repository_pointer_forward();

alter table workspace_private.repository_receipt enable row level security;
alter table workspace_private.repository_snapshot enable row level security;
alter table workspace_private.repository_pointer enable row level security;
alter table workspace_private.repository_reconciliation enable row level security;
alter table workspace_private.repository_attempt enable row level security;
revoke all on workspace_private.repository_receipt, workspace_private.repository_snapshot,
  workspace_private.repository_pointer, workspace_private.repository_reconciliation,
  workspace_private.repository_attempt from public, anon, authenticated, service_role;
-- Receipts, reconciliations and attempts are appended; a snapshot is inserted once; only the pointer is updated.
-- The executor never deletes.
grant select, insert on workspace_private.repository_receipt, workspace_private.repository_snapshot,
  workspace_private.repository_reconciliation, workspace_private.repository_attempt to workspace_executor;
grant select, insert, update on workspace_private.repository_pointer to workspace_executor;
-- Owner-only rows, on top of the owner guard each RPC runs first.
create policy workspace_executor_owner_rows on workspace_private.repository_receipt to workspace_executor
  using (owner_subject = (select workspace_private.planning_actor()))
  with check (owner_subject = (select workspace_private.planning_actor()));
create policy workspace_executor_owner_rows on workspace_private.repository_snapshot to workspace_executor
  using (owner_subject = (select workspace_private.planning_actor()))
  with check (owner_subject = (select workspace_private.planning_actor()));
create policy workspace_executor_owner_rows on workspace_private.repository_pointer to workspace_executor
  using (owner_subject = (select workspace_private.planning_actor()))
  with check (owner_subject = (select workspace_private.planning_actor()));
create policy workspace_executor_owner_rows on workspace_private.repository_reconciliation to workspace_executor
  using (owner_subject = (select workspace_private.planning_actor()))
  with check (owner_subject = (select workspace_private.planning_actor()));
create policy workspace_executor_owner_rows on workspace_private.repository_attempt to workspace_executor
  using (owner_subject = (select workspace_private.planning_actor()))
  with check (owner_subject = (select workspace_private.planning_actor()));

create function workspace_private.repository_pointer_response(p_pointer workspace_private.repository_pointer,
  p_outcome text)
returns jsonb language sql stable set search_path = ''
as $$
  select jsonb_build_object('sha', p_pointer.sha, 'epoch', p_pointer.epoch, 'sequence', p_pointer.sequence,
    'movedAt', p_pointer.moved_at, 'verifiedAt', p_pointer.verified_at, 'outcome', p_outcome)
$$;

-- Records one verified webhook delivery by its delivery id (WS-AC-20-02). The same id and body digest is a replay and
-- changes nothing; the same id with another digest is delivery_conflict. The signature is not checked here and no
-- secret exists here: the caller records only a delivery it has already authenticated.
create function public.workspace_record_repository_delivery(p_version smallint, p_delivery_id text, p_receipt jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  prior workspace_private.repository_receipt;
  v_digest bytea;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_delivery_id is null or p_delivery_id is distinct from btrim(p_delivery_id)
     or char_length(p_delivery_id) not between 1 and 200 or p_receipt is null
     or jsonb_typeof(p_receipt) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  -- p_receipt is known to be an object here, so jsonb_object_keys is safe; each check is its own statement.
  if exists (select from jsonb_object_keys(p_receipt) k where k <> all (array['repository', 'sha', 'bodyDigest'])) then
    raise exception using errcode = '22023', message = 'invalid_delivery';
  end if;
  if exists (select from unnest(array['repository', 'sha', 'bodyDigest']) k
       where jsonb_typeof(p_receipt->k) is distinct from 'string') then
    raise exception using errcode = '22023', message = 'invalid_delivery';
  end if;
  if (p_receipt->>'repository') !~ '^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$'
     or (p_receipt->>'sha') !~ '^[0-9a-f]{40}$' or (p_receipt->>'sha') ~ '^0{40}$'
     or (p_receipt->>'bodyDigest') !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = '22023', message = 'invalid_delivery';
  end if;
  v_digest := decode(p_receipt->>'bodyDigest', 'hex');
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.repository_sync:' || actor::text, 0));
  select * into prior from workspace_private.repository_receipt
    where owner_subject = actor and delivery_id = p_delivery_id;
  if found then
    if prior.body_digest <> v_digest or prior.repository <> p_receipt->>'repository' or prior.sha <> p_receipt->>'sha' then
      raise exception using errcode = '22023', message = 'delivery_conflict';
    end if;
    return jsonb_build_object('deliveryId', p_delivery_id, 'receivedAt', prior.received_at, 'replayed', true);
  end if;
  insert into workspace_private.repository_receipt (owner_subject, delivery_id, repository, sha, body_digest)
  values (actor, p_delivery_id, p_receipt->>'repository', p_receipt->>'sha', v_digest) returning * into prior;
  return jsonb_build_object('deliveryId', p_delivery_id, 'receivedAt', prior.received_at, 'replayed', false);
end;
$$;

-- Stores one immutable snapshot of the public projection at an exact main sha (WS-AC-20-03, WS-AC-20-05). The same
-- sha and digest is a replay; the same sha with other content is snapshot_immutable. A projection with a field outside
-- the public item allowlist is invalid_content: private data is refused here as well as stripped by the model.
create function public.workspace_record_repository_snapshot(p_version smallint, p_sha text, p_repository text,
  p_content_digest text, p_projection jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  prior workspace_private.repository_snapshot;
  v_digest bytea;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_sha is null or (p_sha !~ '^[0-9a-f]{40}$' or p_sha ~ '^0{40}$') or p_repository is null
     or p_repository !~ '^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$' or p_content_digest is null
     or p_content_digest !~ '^[0-9a-f]{64}$' or p_projection is null then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  -- Each step runs only when the earlier ones passed, so jsonb_object_keys and jsonb_array_elements are reached only
  -- on an object and an array. The limits mirror MAX_ITEMS and the 500-character field bound of the model.
  if jsonb_typeof(p_projection) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'invalid_content';
  end if;
  if exists (select from jsonb_object_keys(p_projection) k where k <> 'items') then
    raise exception using errcode = '22023', message = 'invalid_content';
  end if;
  if jsonb_typeof(p_projection->'items') is distinct from 'array' or jsonb_array_length(p_projection->'items') > 5000 then
    raise exception using errcode = '22023', message = 'invalid_content';
  end if;
  if exists (select from jsonb_array_elements(p_projection->'items') i where jsonb_typeof(i) is distinct from 'object') then
    raise exception using errcode = '22023', message = 'invalid_content';
  end if;
  if exists (select from jsonb_array_elements(p_projection->'items') i, jsonb_object_keys(i) k
       where k <> all (array['id', 'title', 'status', 'phase'])) then
    raise exception using errcode = '22023', message = 'invalid_content';
  end if;
  if exists (select from jsonb_array_elements(p_projection->'items') i
       where case when jsonb_typeof(i->'id') = 'string' and jsonb_typeof(i->'title') = 'string'
                  then char_length(i->>'id') not between 1 and 500 or char_length(i->>'title') not between 1 and 500
                       or (i ? 'status' and (jsonb_typeof(i->'status') is distinct from 'string'
                                             or char_length(i->>'status') not between 1 and 500))
                       or (i ? 'phase' and (jsonb_typeof(i->'phase') is distinct from 'string'
                                            or char_length(i->>'phase') not between 1 and 500))
                  else true end)
     or (select count(*) <> count(distinct i->>'id') from jsonb_array_elements(p_projection->'items') i) then
    raise exception using errcode = '22023', message = 'invalid_content';
  end if;
  v_digest := decode(p_content_digest, 'hex');
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.repository_sync:' || actor::text, 0));
  select * into prior from workspace_private.repository_snapshot where owner_subject = actor and sha = p_sha;
  if found then
    if prior.content_digest <> v_digest or prior.repository <> p_repository then
      raise exception using errcode = '22023', message = 'snapshot_immutable';
    end if;
    return jsonb_build_object('sha', p_sha, 'createdAt', prior.created_at, 'replayed', true);
  end if;
  insert into workspace_private.repository_snapshot (owner_subject, sha, repository, content_digest, projection)
  values (actor, p_sha, p_repository, v_digest, p_projection) returning * into prior;
  return jsonb_build_object('sha', p_sha, 'createdAt', prior.created_at, 'replayed', false);
end;
$$;

-- Moves the current pointer by the ordering rule of the model (WS-AC-20-03, WS-AC-OPS-01). The row is locked, so two
-- moves cannot interleave. Outcomes: initial (no pointer yet), advanced (a descendant with a higher sequence), duplicate
-- (the same sha: only verified_at moves), stale (an ancestor: nothing moves) and reconcile_required (diverged history:
-- nothing moves). Typed refusals: snapshot_missing, invalid_ordering, invalid_request.
create function public.workspace_advance_repository_pointer(p_version smallint, p_sha text, p_sequence bigint,
  p_relation text)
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
     or p_sequence < 0 or p_relation is null
     or p_relation <> all (array['same', 'ancestor', 'descendant', 'diverged']) then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.repository_sync:' || actor::text, 0));
  if not exists (select from workspace_private.repository_snapshot where owner_subject = actor and sha = p_sha) then
    raise exception using errcode = '22023', message = 'snapshot_missing';
  end if;
  select * into current_pointer from workspace_private.repository_pointer where owner_subject = actor for update;
  if not found then
    insert into workspace_private.repository_pointer (owner_subject, sha, epoch, sequence, moved_at, verified_at)
    values (actor, p_sha, 1, p_sequence, statement_timestamp(), statement_timestamp()) returning * into moved;
    return workspace_private.repository_pointer_response(moved, 'initial');
  end if;
  if p_relation = 'same' then
    if p_sha <> current_pointer.sha or p_sequence <> current_pointer.sequence then
      raise exception using errcode = '22023', message = 'invalid_ordering';
    end if;
    update workspace_private.repository_pointer set verified_at = greatest(verified_at, statement_timestamp())
      where owner_subject = actor returning * into moved;
    return workspace_private.repository_pointer_response(moved, 'duplicate');
  end if;
  if p_sha = current_pointer.sha then
    raise exception using errcode = '22023', message = 'invalid_ordering';
  end if;
  if p_relation = 'ancestor' then
    return workspace_private.repository_pointer_response(current_pointer, 'stale');
  end if;
  if p_relation = 'diverged' then
    return workspace_private.repository_pointer_response(current_pointer, 'reconcile_required');
  end if;
  if p_sequence <= current_pointer.sequence then
    raise exception using errcode = '22023', message = 'invalid_ordering';
  end if;
  update workspace_private.repository_pointer
    set sha = p_sha, sequence = p_sequence, moved_at = greatest(moved_at, statement_timestamp()),
        verified_at = greatest(verified_at, statement_timestamp())
    where owner_subject = actor returning * into moved;
  return workspace_private.repository_pointer_response(moved, 'advanced');
end;
$$;

-- The explicit, approved answer to reconcile_required (a force push): the pointer moves to a stored snapshot in the
-- next epoch with the sequence given, and the move is recorded. The version still grows because the epoch does.
-- Typed refusals: pointer_missing, snapshot_missing, invalid_request.
create function public.workspace_reconcile_repository_pointer(p_version smallint, p_sha text, p_sequence bigint)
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

-- Records one sync attempt (a webhook or a periodic repair) with its outcome. Idempotent per attempt id: the same
-- body returns the first record, another body under the same id is operation_conflict.
create function public.workspace_record_repository_attempt(p_version smallint, p_attempt_id uuid, p_kind text,
  p_outcome text, p_sha text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid;
  prior workspace_private.repository_attempt;
begin
  perform workspace_private.require_owner();
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  actor := workspace_private.planning_actor();
  if p_version is distinct from 1 or p_attempt_id is null or p_kind is null
     or p_kind <> all (array['webhook', 'repair']) or p_outcome is null
     or p_outcome <> all (array['initial', 'advanced', 'duplicate', 'stale', 'reconcile_required'])
     or p_sha is null or (p_sha !~ '^[0-9a-f]{40}$' or p_sha ~ '^0{40}$') then
    raise exception using errcode = '22023', message = 'invalid_request';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('workspace_private.repository_sync:' || actor::text, 0));
  select * into prior from workspace_private.repository_attempt where owner_subject = actor and attempt_id = p_attempt_id;
  if found then
    if prior.kind <> p_kind or prior.outcome <> p_outcome or prior.sha <> p_sha then
      raise exception using errcode = '22023', message = 'operation_conflict';
    end if;
    return jsonb_build_object('attemptId', p_attempt_id, 'outcome', prior.outcome, 'replayed', true);
  end if;
  insert into workspace_private.repository_attempt (owner_subject, attempt_id, kind, outcome, sha)
  values (actor, p_attempt_id, p_kind, p_outcome, p_sha);
  return jsonb_build_object('attemptId', p_attempt_id, 'outcome', p_outcome, 'replayed', false);
end;
$$;

-- Same ownership and grant pattern as the other Workspace RPCs (20261213121500, 20261214090000, 20261214140000).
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
    'public.workspace_record_repository_delivery(smallint,text,jsonb)',
    'public.workspace_record_repository_snapshot(smallint,text,text,text,jsonb)',
    'public.workspace_advance_repository_pointer(smallint,text,bigint,text)',
    'public.workspace_reconcile_repository_pointer(smallint,text,bigint)',
    'public.workspace_record_repository_attempt(smallint,uuid,text,text,text)'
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
revoke all on function workspace_private.repository_pointer_response(workspace_private.repository_pointer, text)
  from public, anon, authenticated, service_role;
grant execute on function workspace_private.repository_pointer_response(workspace_private.repository_pointer, text)
  to workspace_executor;
revoke all on function workspace_private.repository_snapshot_immutable(), workspace_private.repository_pointer_forward()
  from public, anon, authenticated, service_role;
