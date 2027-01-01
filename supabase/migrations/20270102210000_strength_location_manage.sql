-- Watercolor Locuri de antrenament (ADR-062): the drawn rename and delete of a training place (F-052).
-- Forward-only (QG-10). Owner-only, as every strength_locations command: another account's id answers not_found.
-- Deleting a place also deletes its saved equipment profile (foreign key `on delete cascade`, 20261222040400).

create function public.strength_rename_location(p_operation_id uuid, p_location_id uuid, p_base_revision integer,
  p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; l public.strength_locations;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_rename_location', jsonb_build_object(
    'location_id', p_location_id, 'base_revision', p_base_revision, 'name', p_name));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_name := private.strength_trim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}'));
  end if;
  select * into l from public.strength_locations where id = p_location_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if l.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', l.revision,
      'current', private.strength_location_json(l) || jsonb_build_object('equipmentTags', to_jsonb(l.equipment_tags)))));
  end if;
  v_key := private.strength_name_key(v_name);
  if exists (select 1 from public.strength_locations
              where client_id = auth.uid() and name_key = v_key and id <> l.id) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"duplicate"}'));
  end if;
  update public.strength_locations set name = v_name, name_key = v_key, revision = revision + 1
   where id = l.id returning * into l;
  return private.op_finish(p_operation_id, private.ok(
    private.strength_location_json(l) || jsonb_build_object('equipmentTags', to_jsonb(l.equipment_tags))));
end $$;

create function public.strength_delete_location(p_operation_id uuid, p_location_id uuid, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; l public.strength_locations;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_delete_location', jsonb_build_object(
    'location_id', p_location_id, 'base_revision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into l from public.strength_locations where id = p_location_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if l.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', l.revision,
      'current', private.strength_location_json(l) || jsonb_build_object('equipmentTags', to_jsonb(l.equipment_tags)))));
  end if;
  delete from public.strength_locations where id = l.id;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('id', l.id)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_rename_location(uuid, uuid, integer, text) to authenticated;
grant execute on function public.strength_delete_location(uuid, uuid, integer) to authenticated;
