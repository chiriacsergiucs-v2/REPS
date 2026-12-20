-- Task 768 (PF-119): equipment tags of places and of exercises. Cites the strength table pattern of Question 65.
-- Forward-only (QG-10): 20261222040400_strength_locations.sql is not edited.
-- Out (task, Question 18 / OPEN-315): no tag list is seeded or invented; the vocabulary is whatever the owner types
-- (free text), the library starts empty. No screen.
-- Owner-only: the tags of a place are never shared with a trainer (the strength_locations policy has no can_read).
-- Tag rule (matches `filterByEquipment`, Task 293, which compares tags exactly as stored): a tag is stored trimmed
-- (the same white space set as the device `trim`), NFC-normalized and lower-case, i.e. `private.strength_name_key`; so
-- "  Bar " and "bar" are one tag. Tags are de-duplicated, keep the order first typed, and an empty tag is refused.

alter table public.strength_locations
  add column equipment_tags text[] not null default '{}' check (array_position(equipment_tags, null) is null);

-- The owner's exercise list now also returns the needed equipment (a column appended; `strength_exercises.equipment_needed`
-- came with Task 292 and nothing wrote it).
create or replace view public.strength_my_exercises with (security_invoker = true) as
  select id, name, revision, equipment_needed from public.strength_exercises where client_id = (select auth.uid());

-- The normalized tag list of a jsonb array of strings: null when the input is not valid (not an array, a non-string
-- member, or an empty tag after normalization).
create function private.strength_equipment_tags(p_tags jsonb) returns text[]
language plpgsql immutable set search_path = '' as $$
declare v_out text[] := '{}'; v_item jsonb; v_tag text;
begin
  if jsonb_typeof(p_tags) is distinct from 'array' then return null; end if;
  for v_item in select * from jsonb_array_elements(p_tags) loop
    if jsonb_typeof(v_item) <> 'string' then return null; end if;
    v_tag := private.strength_name_key(v_item #>> '{}');
    if v_tag = '' then return null; end if;
    if not (v_tag = any (v_out)) then v_out := v_out || v_tag; end if;
  end loop;
  return v_out;
end $$;

-- Set the equipment tags of one of the caller's places (replaces the list). Optimistic on the place revision.
create function public.strength_set_location_equipment(p_operation_id uuid, p_location_id uuid, p_base_revision integer,
  p_tags jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_tags text[]; l public.strength_locations;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_location_equipment', jsonb_build_object(
    'location_id', p_location_id, 'base_revision', p_base_revision, 'tags', p_tags));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_tags := private.strength_equipment_tags(p_tags);
  if v_tags is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tags","code":"invalid"}'));
  end if;
  select * into l from public.strength_locations where id = p_location_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if l.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', l.revision,
      'current', private.strength_location_json(l) || jsonb_build_object('equipmentTags', to_jsonb(l.equipment_tags)))));
  end if;
  update public.strength_locations set equipment_tags = v_tags, revision = revision + 1
   where id = l.id returning * into l;
  return private.op_finish(p_operation_id, private.ok(
    private.strength_location_json(l) || jsonb_build_object('equipmentTags', to_jsonb(l.equipment_tags))));
end $$;

-- Set the equipment one of the caller's exercises needs (replaces the list). Optimistic on the exercise revision.
create function public.strength_set_exercise_equipment(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
  p_tags jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_tags text[]; e public.strength_exercises;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_exercise_equipment', jsonb_build_object(
    'exercise_id', p_exercise_id, 'base_revision', p_base_revision, 'tags', p_tags));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_tags := private.strength_equipment_tags(p_tags);
  if v_tags is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tags","code":"invalid"}'));
  end if;
  select * into e from public.strength_exercises where id = p_exercise_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if e.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', e.revision,
      'current', private.strength_exercise_json(e) || jsonb_build_object('equipmentNeeded', to_jsonb(e.equipment_needed)))));
  end if;
  update public.strength_exercises set equipment_needed = v_tags, revision = revision + 1
   where id = e.id returning * into e;
  return private.op_finish(p_operation_id, private.ok(
    private.strength_exercise_json(e) || jsonb_build_object('equipmentNeeded', to_jsonb(e.equipment_needed))));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_set_location_equipment(uuid, uuid, integer, jsonb) to authenticated;
grant execute on function public.strength_set_exercise_equipment(uuid, uuid, integer, jsonb) to authenticated;
