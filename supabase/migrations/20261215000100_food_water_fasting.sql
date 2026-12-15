-- food_water_entries and food_fasts (WP-093, WP-094; F-091 Water tracking, F-092 Intermittent fasting). Source:
-- docs/flow-04/data-model.md §4.4 (water and fasting tables), contracts C-FO-13..C-FO-21, ADR-025, D-477, D-478.
-- Owner-only: no trainer policy and no can_read call exist on either table (AC-F091-05, AC-F092-05). Reads go through
-- row-level security; writes go only through the commands below, each with an operation receipt (ADR-025).

create table public.food_water_entries (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  journal_date         date not null,
  amount_ml            bigint not null check (amount_ml > 0),                                     -- whole ml, no upper bound
  entry_zone           text not null,
  recorded_at          timestamptz not null default now(),
  deleted_at           timestamptz,
  revision             integer not null default 1 check (revision >= 1),
  created_operation_id uuid not null unique
);
alter table public.food_water_entries enable row level security;
create index food_water_entries_client_day on public.food_water_entries (client_id, journal_date)
  where deleted_at is null;
grant select on public.food_water_entries to authenticated;
create policy food_water_entries_owner on public.food_water_entries
  for select to authenticated using (client_id = (select auth.uid()));

-- Owner-only total per day, summed from live entries (AC-F091-01, AC-F091-02).
create view public.food_water_day_totals with (security_invoker = true) as
  select journal_date, sum(amount_ml)::bigint as total_ml, count(*) as entry_count
  from public.food_water_entries
  where client_id = (select auth.uid()) and deleted_at is null
  group by journal_date;
grant select on public.food_water_day_totals to authenticated;

create table public.food_fasts (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  started_at           timestamptz not null,
  ended_at             timestamptz,
  revision             integer not null default 1 check (revision >= 1),
  created_at           timestamptz not null default now(),
  created_operation_id uuid not null unique,
  check (ended_at is null or ended_at >= started_at)
);
alter table public.food_fasts enable row level security;
create index food_fasts_client_start on public.food_fasts (client_id, started_at desc);
create unique index food_fasts_one_open on public.food_fasts (client_id) where ended_at is null;  -- AC-F092-02
grant select on public.food_fasts to authenticated;
create policy food_fasts_owner on public.food_fasts
  for select to authenticated using (client_id = (select auth.uid()));

-- The WaterEntry and Fast values of the contracts (camelCase).
create function private.water_json(w public.food_water_entries) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('id', w.id, 'clientId', w.client_id, 'journalDate', w.journal_date,
    'amountMl', w.amount_ml, 'entryZone', w.entry_zone, 'deletedAt', w.deleted_at, 'revision', w.revision);
$$;
create function private.fast_json(f public.food_fasts) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('id', f.id, 'clientId', f.client_id, 'startedAt', f.started_at,
    'endedAt', f.ended_at, 'revision', f.revision);
$$;

-- C-FO-13 saveWaterEntry (AC-F091-01, AC-F091-03, AC-F091-04). The amount is a JSON number: whole millilitres above
-- zero, never rounded or clamped (TV rule of validateWaterAmount, C-FO-16).
create function public.food_save_water(p_operation_id uuid, p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_amount numeric; v_id uuid; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_water', coalesce(p_entry, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if jsonb_typeof(p_entry->'amountMl') is distinct from 'number' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"amountMl","code":"required"}'));
  end if;
  v_amount := (p_entry->>'amountMl')::numeric;
  if v_amount <= 0 or v_amount <> trunc(v_amount) or v_amount > 9007199254740991 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"amountMl","code":"whole_positive"}'));
  end if;
  if p_entry->>'journalDate' is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;
  perform (p_entry->>'journalDate')::date;                                                         -- 22007/22008 if not a date
  if not private.valid_zone(p_entry->>'entryZone') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;

  insert into public.food_water_entries (client_id, journal_date, amount_ml, entry_zone, created_operation_id)
  values (auth.uid(), (p_entry->>'journalDate')::date, v_amount::bigint, p_entry->>'entryZone', p_operation_id)
  returning id into v_id;
  select private.ok(private.water_json(w)) into v_result from public.food_water_entries w where w.id = v_id;
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-14 deleteWaterEntry: a soft delete restored by the same command (p_deleted = false), like food entries.
create function public.food_set_water_deleted(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_water_entries; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_water_deleted', jsonb_build_object('entryId', p_entry_id,
    'baseRevision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;

  select * into cur from public.food_water_entries where id = p_entry_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.water_json(cur))));
  end if;
  update public.food_water_entries set
    deleted_at = case when p_deleted then now() end,
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(private.water_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-17 startFast (AC-F092-01, AC-F092-02): one open fast per owner; a second start changes nothing.
create function public.food_start_fast(p_operation_id uuid, p_started_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_fasts; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_start_fast', jsonb_build_object('startedAt', p_started_at));
  if v_prior is not null then return v_prior; end if;
  if p_started_at is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"startedAt","code":"required"}'));
  end if;

  select * into cur from public.food_fasts where client_id = auth.uid() and ended_at is null;
  if found then
    return private.op_finish(p_operation_id, private.err('already_open', jsonb_build_object(
      'current', private.fast_json(cur))));
  end if;
  insert into public.food_fasts (client_id, started_at, created_operation_id)
  values (auth.uid(), p_started_at, p_operation_id)
  returning * into cur;
  v_result := private.ok(private.fast_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-18 endFast (AC-F092-03): the end is not before the start; an ended fast cannot be ended again.
create function public.food_end_fast(p_operation_id uuid, p_fast_id uuid, p_ended_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_fasts; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_end_fast', jsonb_build_object('fastId', p_fast_id,
    'endedAt', p_ended_at));
  if v_prior is not null then return v_prior; end if;
  if p_ended_at is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"endedAt","code":"required"}'));
  end if;

  select * into cur from public.food_fasts where id = p_fast_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.ended_at is not null then return private.op_finish(p_operation_id, private.err('not_open')); end if;
  if p_ended_at < cur.started_at then
    return private.op_finish(p_operation_id, private.err('end_before_start'));
  end if;
  update public.food_fasts set ended_at = p_ended_at, revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(private.fast_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-19 reviseFast (AC-F092-04): both instants are replaced under a base revision; reopening a finished fast while
-- another is open is refused by the same one-open rule.
create function public.food_revise_fast(p_operation_id uuid, p_fast_id uuid, p_base_revision integer,
  p_started_at timestamptz, p_ended_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_fasts; v_other public.food_fasts; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'food_revise_fast', jsonb_build_object('fastId', p_fast_id,
    'baseRevision', p_base_revision, 'startedAt', p_started_at, 'endedAt', p_ended_at));
  if v_prior is not null then return v_prior; end if;
  if p_started_at is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"startedAt","code":"required"}'));
  end if;

  select * into cur from public.food_fasts where id = p_fast_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.fast_json(cur))));
  end if;
  if p_ended_at is not null and p_ended_at < p_started_at then
    return private.op_finish(p_operation_id, private.err('end_before_start'));
  end if;
  if p_ended_at is null then
    select * into v_other from public.food_fasts
     where client_id = auth.uid() and ended_at is null and id <> cur.id;
    if found then
      return private.op_finish(p_operation_id, private.err('already_open', jsonb_build_object(
        'current', private.fast_json(v_other))));
    end if;
  end if;
  update public.food_fasts set started_at = p_started_at, ended_at = p_ended_at, revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(private.fast_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.food_save_water(uuid, jsonb) to authenticated;
grant execute on function public.food_set_water_deleted(uuid, uuid, integer, boolean) to authenticated;
grant execute on function public.food_start_fast(uuid, timestamptz) to authenticated;
grant execute on function public.food_end_fast(uuid, uuid, timestamptz) to authenticated;
grant execute on function public.food_revise_fast(uuid, uuid, integer, timestamptz, timestamptz) to authenticated;
