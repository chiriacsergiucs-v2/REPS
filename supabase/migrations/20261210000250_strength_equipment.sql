-- strength_equipment (WP-047; F-051). Source: docs/flow-04/data-model.md §4.5 (strength_equipment,
-- strength_save_equipment), BR-034, D-331. The client's own bar, collars and plate pairs, saved for the next
-- confirmation only (AC-F051-05). No default bar mass and no default plate set (D-331, BR-034): every value is typed by
-- the client. One unit for every mass (TV-031). Owner-only; never shared with trainers.
-- Plate masses are stored as canonical decimal strings inside plate_pairs ({"mass": "2.5", "pairs": 1}) so that no
-- value passes through a binary float (D-408); the function checks each element.

create table public.strength_equipment (
  client_id        uuid primary key references public.identity_profiles (id) on delete cascade,
  unit             text not null check (unit in ('kg', 'lb')),
  bar_mass         numeric not null check (bar_mass > 0),
  collars_counted  boolean not null,
  collar_mass      numeric check (collar_mass >= 0),
  plate_pairs      jsonb not null check (jsonb_typeof(plate_pairs) = 'array'),       -- element shape checked in function
  revision         integer not null default 1 check (revision >= 1),
  updated_at       timestamptz not null default now(),
  check (collars_counted = (collar_mass is not null))
);
alter table public.strength_equipment enable row level security;
grant select on public.strength_equipment to authenticated;
create policy strength_equipment_owner on public.strength_equipment for select to authenticated
  using (client_id = (select auth.uid()));                                          -- F-051 never shared, T-152

create function private.strength_equipment_json(e public.strength_equipment) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('unit', e.unit, 'barMass', e.bar_mass::text, 'collarsCounted', e.collars_counted,
    'collarMass', e.collar_mass::text, 'platePairs', e.plate_pairs, 'revision', e.revision)
$$;

-- C-ST-19 saveEquipment: base revision 0 = no row yet; one unit (TV-031), bar > 0, collar mass iff counted, each pair
-- {mass > 0, pairs >= 1} (data-model.md §4.5).
create function public.strength_save_equipment(p_operation_id uuid, p_base_revision integer, p_equipment jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; e public.strength_equipment; v_current integer; v_pair jsonb;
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

  select * into e from public.strength_equipment where client_id = auth.uid() for update;
  v_current := case when found then e.revision else 0 end;
  if v_current is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', v_current,
      'current', case when v_current = 0 then null else private.strength_equipment_json(e) end)));
  end if;
  insert into public.strength_equipment (client_id, unit, bar_mass, collars_counted, collar_mass, plate_pairs)
  values (auth.uid(), p_equipment->>'unit', (p_equipment->>'barMass')::numeric,
          (p_equipment->>'collarsCounted')::boolean,
          case when (p_equipment->>'collarsCounted')::boolean then (p_equipment->>'collarMass')::numeric end,
          (select jsonb_agg(jsonb_build_object('mass', x->>'mass', 'pairs', (x->>'pairs')::int))
             from jsonb_array_elements(p_equipment->'platePairs') x))
  on conflict (client_id) do update
    set unit = excluded.unit, bar_mass = excluded.bar_mass, collars_counted = excluded.collars_counted,
        collar_mass = excluded.collar_mass, plate_pairs = excluded.plate_pairs,
        revision = public.strength_equipment.revision + 1, updated_at = now()
  returning * into e;
  return private.op_finish(p_operation_id, private.ok(private.strength_equipment_json(e)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_save_equipment(uuid, integer, jsonb) to authenticated;
