-- Task 292 (PT-544; PF-119): places for the equipment profile, and an equipment list on exercises. Cites the strength
-- table pattern of Question 65. Forward-only (QG-10): 20261210000250_strength_equipment.sql is not edited.
-- Out (task): no exercise-to-equipment content and no seed list (Question 18 / OPEN-315: the library starts empty), no
-- screen. `equipment_needed` is a column only; no function writes it yet.
-- Owner-only: a location and its equipment are never shared with a trainer (policy on client_id, no can_read).
-- Compatibility (T-204): existing equipment rows keep `location_id` null and read and save exactly as before. The
-- previous primary key (client_id) becomes two partial unique indexes: one profile per client with no location, one
-- per client and location. The existing device reader takes the first row it is given; a client that saves a profile
-- for a place must be read with a location filter by the screen task that adds places.

create table public.strength_locations (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.identity_profiles (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) >= 1),
  name_key    text not null,
  created_at  timestamptz not null default now(),
  revision    integer not null default 1 check (revision >= 1),
  unique (client_id, name_key),                          -- owning column first: serves the owner's reads (T-199)
  unique (id, client_id)
);
alter table public.strength_locations enable row level security;
grant select on public.strength_locations to authenticated;
create policy strength_locations_owner on public.strength_locations for select to authenticated
  using (client_id = (select auth.uid()));

alter table public.strength_equipment add column id uuid not null default gen_random_uuid();
alter table public.strength_equipment drop constraint strength_equipment_pkey;
alter table public.strength_equipment add primary key (id);
alter table public.strength_equipment add column location_id uuid;
alter table public.strength_equipment add foreign key (location_id, client_id)
  references public.strength_locations (id, client_id) on delete cascade;   -- same owner; null location skips the key
create unique index strength_equipment_client_no_location on public.strength_equipment (client_id) where location_id is null;
create unique index strength_equipment_client_location on public.strength_equipment (client_id, location_id)
  where location_id is not null;

alter table public.strength_exercises
  add column equipment_needed text[] not null default '{}' check (array_position(equipment_needed, null) is null);

create function private.strength_location_json(l public.strength_locations) returns jsonb
language sql immutable set search_path = '' as
  $$ select jsonb_build_object('id', l.id, 'name', l.name, 'revision', l.revision) $$;

-- Create a location (same name key as an exercise: trimmed, NFC, lower-case): an existing key returns the existing one.
create function public.strength_create_location(p_operation_id uuid, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; l public.strength_locations;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_create_location', jsonb_build_object('name', p_name));
  if v_prior is not null then return v_prior; end if;

  v_name := private.strength_trim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  v_key := private.strength_name_key(v_name);
  select * into l from public.strength_locations where client_id = auth.uid() and name_key = v_key;
  if found then
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'location', private.strength_location_json(l), 'created', false)));
  end if;
  insert into public.strength_locations (client_id, name, name_key) values (auth.uid(), v_name, v_key)
  returning * into l;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'location', private.strength_location_json(l), 'created', true)));
end $$;

create or replace function private.strength_equipment_json(e public.strength_equipment) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('unit', e.unit, 'barMass', e.bar_mass::text, 'collarsCounted', e.collars_counted,
    'collarMass', e.collar_mass::text, 'platePairs', e.plate_pairs, 'revision', e.revision,
    'locationId', e.location_id)
$$;

-- C-ST-19 saveEquipment with an optional `locationId` in p_equipment: the base revision is that of the profile of the
-- named place (0 = no row yet for it). Everything else is as in 20261210000250.
create or replace function public.strength_save_equipment(p_operation_id uuid, p_base_revision integer, p_equipment jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; e public.strength_equipment; v_current integer; v_pair jsonb; v_loc uuid;
  v_dec constant text := '^(0|[1-9][0-9]*)(\.[0-9]*[1-9])?$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_save_equipment', jsonb_build_object(
    'base_revision', p_base_revision, 'equipment', p_equipment));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if jsonb_typeof(p_equipment) is distinct from 'object' or coalesce(p_equipment->>'unit', '') not in ('kg', 'lb') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"unit","code":"required"}'));
  end if;
  if coalesce(p_equipment->>'barMass', '') !~ v_dec or (p_equipment->>'barMass')::numeric <= 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"barMass","code":"not_positive"}'));
  end if;
  if jsonb_typeof(p_equipment->'collarsCounted') is distinct from 'boolean'
     or ((p_equipment->>'collarsCounted')::boolean and coalesce(p_equipment->>'collarMass', '') !~ v_dec)
     or (not (p_equipment->>'collarsCounted')::boolean and jsonb_typeof(p_equipment->'collarMass') <> 'null'
         and p_equipment ? 'collarMass') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"collarMass","code":"invalid"}'));
  end if;
  if jsonb_typeof(p_equipment->'platePairs') is distinct from 'array'
     or jsonb_array_length(p_equipment->'platePairs') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"platePairs","code":"required"}'));
  end if;
  for v_pair in select * from jsonb_array_elements(p_equipment->'platePairs') loop
    if jsonb_typeof(v_pair) <> 'object' or coalesce(v_pair->>'mass', '') !~ v_dec
       or (v_pair->>'mass')::numeric <= 0 or coalesce(v_pair->>'pairs', '') !~ '^[0-9]{1,6}$'
       or (v_pair->>'pairs')::int < 1 or (select count(*) from jsonb_object_keys(v_pair)) <> 2 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"platePairs","code":"invalid"}'));
    end if;
  end loop;

  -- Optional place of this profile (Task 292): absent or null = the profile with no location (older clients).
  if p_equipment ? 'locationId' and jsonb_typeof(p_equipment->'locationId') <> 'null' then
    if jsonb_typeof(p_equipment->'locationId') <> 'string'
       or (p_equipment->>'locationId') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"locationId","code":"invalid"}'));
    end if;
    v_loc := (p_equipment->>'locationId')::uuid;
    if not exists (select 1 from public.strength_locations where id = v_loc and client_id = auth.uid()) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"locationId","code":"not_found"}'));
    end if;
  end if;

  -- One writer per client: the profile rows no longer have the client as primary key, so the insert-or-update that
  -- `on conflict (client_id)` made atomic is serialized here instead.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('strength_save_equipment:' || auth.uid()::text, 0));
  select * into e from public.strength_equipment
   where client_id = auth.uid() and location_id is not distinct from v_loc for update;
  v_current := case when found then e.revision else 0 end;
  if v_current is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', v_current,
      'current', case when v_current = 0 then null else private.strength_equipment_json(e) end)));
  end if;
  if v_current > 0 then
    update public.strength_equipment
       set unit = p_equipment->>'unit', bar_mass = (p_equipment->>'barMass')::numeric,
           collars_counted = (p_equipment->>'collarsCounted')::boolean,
           collar_mass = case when (p_equipment->>'collarsCounted')::boolean then (p_equipment->>'collarMass')::numeric end,
           plate_pairs = (select jsonb_agg(jsonb_build_object('mass', x->>'mass', 'pairs', (x->>'pairs')::int))
                            from jsonb_array_elements(p_equipment->'platePairs') x),
           revision = revision + 1, updated_at = now()
     where id = e.id
    returning * into e;
  else
    insert into public.strength_equipment (client_id, location_id, unit, bar_mass, collars_counted, collar_mass, plate_pairs)
    values (auth.uid(), v_loc, p_equipment->>'unit', (p_equipment->>'barMass')::numeric,
            (p_equipment->>'collarsCounted')::boolean,
            case when (p_equipment->>'collarsCounted')::boolean then (p_equipment->>'collarMass')::numeric end,
            (select jsonb_agg(jsonb_build_object('mass', x->>'mass', 'pairs', (x->>'pairs')::int))
               from jsonb_array_elements(p_equipment->'platePairs') x))
    returning * into e;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.strength_equipment_json(e)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_create_location(uuid, text) to authenticated;
grant execute on function public.strength_save_equipment(uuid, integer, jsonb) to authenticated;
