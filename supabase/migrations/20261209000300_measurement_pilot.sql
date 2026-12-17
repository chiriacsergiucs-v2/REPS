-- measurement_pilot (WP-028; F-013). Source: docs/flow-04/data-model.md §4.2 "0003_measurement_pilot" and
-- contracts.md C-ME-02 readPilotEvents, C-ME-03 freezePilot. Values are owner facts (OPEN-321): nothing is defaulted.
-- Written and read only by the pilot operator (service role or the provider's SQL console); no client policy. The
-- frame classifies events for evaluation and never gates access (reconciliation R-02).

create table public.measurement_pilot_settings (
  singleton     boolean primary key default true check (singleton),
  kickoff_date  date,
  pilot_zone    text,
  frozen_at     timestamptz
);
create table public.measurement_pilot_roster (
  account_id    uuid not null references public.identity_profiles (id) on delete cascade,
  role          text not null check (role in ('trainer', 'client')),
  added_at      timestamptz not null default now(),
  primary key (account_id, role)
);
create table public.measurement_pilot_pairings (
  trainer_id    uuid not null references public.identity_profiles (id) on delete cascade,
  client_id     uuid not null references public.identity_profiles (id) on delete cascade,
  added_at      timestamptz not null default now(),
  primary key (trainer_id, client_id),
  check (trainer_id <> client_id)
);
alter table public.measurement_pilot_settings enable row level security;
alter table public.measurement_pilot_roster   enable row level security;
alter table public.measurement_pilot_pairings enable row level security;

-- Freeze [B:722]: once frozen_at is set, nothing changes, except rows of an account that no longer exists, which leave
-- with the account deletion cascade (D-434).
create function private.forbid_after_freeze() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.measurement_pilot_settings where frozen_at is not null) then
    if tg_op = 'DELETE' then          -- nested: a row variable has only its own table's fields
      if tg_table_name = 'measurement_pilot_roster' then
        if not exists (select 1 from public.identity_profiles where id = old.account_id) then return old; end if;
      elsif tg_table_name = 'measurement_pilot_pairings' then
        if (select count(*) from public.identity_profiles where id in (old.trainer_id, old.client_id)) < 2 then
          return old;
        end if;
      end if;
    end if;
    raise exception 'pilot frame frozen: %', tg_table_name;
  end if;
  return coalesce(new, old);
end $$;
create trigger measurement_pilot_settings_freeze before update or delete on public.measurement_pilot_settings
  for each row when (old.frozen_at is not null) execute function private.forbid_after_freeze();
create trigger measurement_pilot_roster_freeze before insert or update or delete on public.measurement_pilot_roster
  for each row execute function private.forbid_after_freeze();
create trigger measurement_pilot_pairings_freeze before insert or update or delete on public.measurement_pilot_pairings
  for each row execute function private.forbid_after_freeze();

-- C-ME-03 freezePilot: the operator's sequence in one transaction (data-model.md §4.2): the roster and pairings given
-- here become the whole frame, kickoff date and zone are set, then frozen_at. Refused once frozen. Inputs:
--   p_roster   [{"accountId": uuid, "role": "trainer" | "client"}, ...]
--   p_pairings [{"trainerId": uuid, "clientId": uuid}, ...]
create function private.measurement_freeze_pilot(p_kickoff_date date, p_pilot_zone text, p_roster jsonb,
  p_pairings jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_frozen timestamptz;
begin
  if exists (select 1 from public.measurement_pilot_settings where frozen_at is not null) then
    return private.err('frozen');
  end if;
  if p_kickoff_date is null then
    return private.err('invalid', '{"field":"kickoffDate","code":"required"}');
  end if;
  if p_pilot_zone is null or not private.valid_zone(p_pilot_zone) then
    return private.err('invalid', '{"field":"pilotZone","code":"unknown_zone"}');
  end if;
  if jsonb_typeof(p_roster) is distinct from 'array' or exists (
       select 1 from jsonb_array_elements(p_roster) e
       where jsonb_typeof(e) <> 'object' or coalesce(e->>'role', '') not in ('trainer', 'client')
          or not exists (select 1 from public.identity_profiles p where p.id::text = e->>'accountId')) then
    return private.err('invalid', '{"field":"roster","code":"invalid_member"}');
  end if;
  if jsonb_typeof(p_pairings) is distinct from 'array' or exists (
       select 1 from jsonb_array_elements(p_pairings) e
       where jsonb_typeof(e) <> 'object' or e->>'trainerId' is not distinct from e->>'clientId'
          or not exists (select 1 from public.identity_profiles p where p.id::text = e->>'trainerId')
          or not exists (select 1 from public.identity_profiles p where p.id::text = e->>'clientId')) then
    return private.err('invalid', '{"field":"pairings","code":"invalid_pairing"}');
  end if;

  delete from public.measurement_pilot_roster;
  delete from public.measurement_pilot_pairings;
  insert into public.measurement_pilot_roster (account_id, role)
    select distinct (e->>'accountId')::uuid, e->>'role' from jsonb_array_elements(p_roster) e;
  insert into public.measurement_pilot_pairings (trainer_id, client_id)
    select distinct (e->>'trainerId')::uuid, (e->>'clientId')::uuid from jsonb_array_elements(p_pairings) e;
  insert into public.measurement_pilot_settings (singleton, kickoff_date, pilot_zone, frozen_at)
    values (true, p_kickoff_date, p_pilot_zone, now())
    on conflict (singleton) do update
      set kickoff_date = excluded.kickoff_date, pilot_zone = excluded.pilot_zone, frozen_at = excluded.frozen_at
    returning frozen_at into v_frozen;
  return private.ok(jsonb_build_object('frozenAt', v_frozen,
    'rosterCount', (select count(*) from public.measurement_pilot_roster),
    'pairingCount', (select count(*) from public.measurement_pilot_pairings)));
end $$;

-- C-ME-02 readPilotEvents: ids, types, times and whitelisted attributes, in insertion order. The operator exports CSV
-- from the provider's SQL console (ADR-016), for example:
--   \copy (select * from private.measurement_read_pilot_events()) to 'events.csv' csv header
create function private.measurement_read_pilot_events(p_from timestamptz default null,
  p_until timestamptz default null)
returns setof public.measurement_events language sql stable security definer set search_path = '' as $$
  select * from public.measurement_events
  where (p_from is null or occurred_at >= p_from) and (p_until is null or occurred_at < p_until)
  order by id;
$$;

-- Operator only (contracts.md C-ME-02, C-ME-03: service role); never an API client role (D-436).
grant usage on schema private to service_role;
grant execute on function private.measurement_freeze_pilot(date, text, jsonb, jsonb) to service_role;
grant execute on function private.measurement_read_pilot_events(timestamptz, timestamptz) to service_role;
