-- body_calorie_targets (Task 429; ADR-059, body domain). Owner-only: no trainer policy and no can_read call (ADR-025).
-- A row is a proposal until the owner accepts or declines it; no command changes a decided row, so a later proposal
-- leaves the accepted target as it is. Reads need current health consent (ADR-044); writes go only through the three
-- commands below, each with an operation receipt. The body_ prefix already puts them behind the consent gate (ADR-028,
-- private.health_consent_subject). Forward-only (QG-10).

create table public.body_calorie_targets (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  effective_from       date not null check (isfinite(effective_from)),
  value                numeric not null check (value > 0 and value < 'infinity'::numeric),
  unit                 text not null check (unit in ('kcal', 'kJ')),
  source               text not null check (source in ('manual', 'suggested')),
  proposed_at          timestamptz not null default now(),
  accepted_at          timestamptz,
  declined_at          timestamptz,
  revision             integer not null default 1 check (revision >= 1),
  created_operation_id uuid not null unique,
  check (accepted_at is null or declined_at is null)
);
alter table public.body_calorie_targets enable row level security;
create index body_calorie_targets_client on public.body_calorie_targets (client_id, effective_from desc);
grant select on public.body_calorie_targets to authenticated;
create policy body_calorie_targets_owner on public.body_calorie_targets
  for select to authenticated using (client_id = (select auth.uid()) and (select exists (
    select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- The target on the wire (camelCase); the decimal crosses as text.
create function private.body_calorie_target_json(t public.body_calorie_targets) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'clientId', t.client_id, 'effectiveFrom', t.effective_from,
    'value', trim_scale(t.value)::text, 'unit', t.unit, 'source', t.source, 'proposedAt', t.proposed_at,
    'acceptedAt', t.accepted_at, 'declinedAt', t.declined_at, 'revision', t.revision);
$$;

-- Adds a proposal. Nothing is accepted here, whatever the source. No value is rounded or clamped (ADR-012).
create function public.body_propose_calorie_target(p_operation_id uuid, p_target jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.body_calorie_targets; v_value numeric;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'body_propose_calorie_target', jsonb_build_object('target', p_target));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_target->>'value', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"value","code":"positive"}'));
  end if;
  v_value := (p_target->>'value')::numeric;
  if v_value <= 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"value","code":"positive"}'));
  end if;
  if coalesce(p_target->>'unit', '') not in ('kcal', 'kJ') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"unit","code":"unknown"}'));
  end if;
  if coalesce(p_target->>'source', '') not in ('manual', 'suggested') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"source","code":"unknown"}'));
  end if;
  if p_target->>'effectiveFrom' is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"required"}'));
  end if;
  if (p_target->>'effectiveFrom') !~ '^\d{4}-\d{2}-\d{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"invalid"}'));
  end if;

  insert into public.body_calorie_targets (client_id, effective_from, value, unit, source, created_operation_id)
  values (auth.uid(), (p_target->>'effectiveFrom')::date, v_value, p_target->>'unit', p_target->>'source',
    p_operation_id)
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.body_calorie_target_json(cur)));
end $$;

-- The shared step of accept and decline. It runs inside the caller's operation receipt.
create function private.body_decide_calorie_target(p_target_id uuid, p_base_revision integer, p_accept boolean)
returns jsonb language plpgsql set search_path = '' as $$
declare
  cur public.body_calorie_targets;
begin
  select * into cur from public.body_calorie_targets where id = p_target_id and client_id = auth.uid() for update;
  if not found then return private.err('not_found'); end if;
  if cur.revision <> p_base_revision then
    return private.err('stale_revision', jsonb_build_object('currentRevision', cur.revision,
      'current', private.body_calorie_target_json(cur)));
  end if;
  if cur.accepted_at is not null or cur.declined_at is not null then
    return private.err('invalid', '{"field":"targetId","code":"already_decided"}');
  end if;
  update public.body_calorie_targets set
    accepted_at = case when p_accept then now() end,
    declined_at = case when not p_accept then now() end,
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  return private.ok(private.body_calorie_target_json(cur));
end $$;

create function public.body_accept_calorie_target(p_operation_id uuid, p_target_id uuid, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'body_accept_calorie_target',
    jsonb_build_object('targetId', p_target_id, 'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;
  return private.op_finish(p_operation_id, private.body_decide_calorie_target(p_target_id, p_base_revision, true));
end $$;

create function public.body_decline_calorie_target(p_operation_id uuid, p_target_id uuid, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'body_decline_calorie_target',
    jsonb_build_object('targetId', p_target_id, 'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;
  return private.op_finish(p_operation_id, private.body_decide_calorie_target(p_target_id, p_base_revision, false));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.body_propose_calorie_target(uuid, jsonb) to authenticated;
grant execute on function public.body_accept_calorie_target(uuid, uuid, integer) to authenticated;
grant execute on function public.body_decline_calorie_target(uuid, uuid, integer) to authenticated;
