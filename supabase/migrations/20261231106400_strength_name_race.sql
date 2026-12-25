-- Audit P1-72: a name taken by a concurrent call raised a raw 23505, mapped to `operation_conflict`. Create now
-- answers the existing row (`created: false`) and rename answers `name_taken`, as their read-first paths do.
-- Bodies are copied from 20261231091800_typed_bounds.sql. Same signatures; create or replace keeps the grants.
-- Forward-only (QG-10).

create or replace function public.strength_create_exercise(p_operation_id uuid, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; e public.strength_exercises;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_create_exercise', jsonb_build_object('name', p_name));
  if v_prior is not null then return v_prior; end if;

  v_name := private.strength_trim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then                                                        -- F-007 E1
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  v_key := private.strength_name_key(v_name);
  select * into e from public.strength_exercises where client_id = auth.uid() and name_key = v_key;
  if found then
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'exercise', private.strength_exercise_json(e), 'created', false)));
  end if;
  insert into public.strength_exercises (client_id, name, name_key) values (auth.uid(), v_name, v_key)
  on conflict (client_id, name_key) do nothing returning * into e;
  if not found then                                              -- another call took the name after the read above
    select * into e from public.strength_exercises where client_id = auth.uid() and name_key = v_key;
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'exercise', private.strength_exercise_json(e), 'created', false)));
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'exercise', private.strength_exercise_json(e), 'created', true)));
end $$;

create or replace function public.strength_rename_exercise(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
  p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; e public.strength_exercises; v_other uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_rename_exercise', jsonb_build_object(
    'exercise_id', p_exercise_id, 'base_revision', p_base_revision, 'name', p_name));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_name := private.strength_trim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  select * into e from public.strength_exercises where id = p_exercise_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if e.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', e.revision, 'current', private.strength_exercise_json(e))));
  end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  v_key := private.strength_name_key(v_name);
  select id into v_other from public.strength_exercises
   where client_id = auth.uid() and name_key = v_key and id <> e.id;
  if found then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'name', 'code', 'name_taken', 'existingId', v_other)));
  end if;
  begin
    update public.strength_exercises set name = v_name, name_key = v_key, revision = revision + 1
     where id = e.id returning * into e;
  exception when unique_violation then                           -- another call took the name after the read above
    select id into v_other from public.strength_exercises
     where client_id = auth.uid() and name_key = v_key and id <> e.id;
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'name', 'code', 'name_taken', 'existingId', v_other)));
  end;
  return private.op_finish(p_operation_id, private.ok(private.strength_exercise_json(e)));
end $$;

create or replace function public.strength_create_location(p_operation_id uuid, p_name text)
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
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  v_key := private.strength_name_key(v_name);
  select * into l from public.strength_locations where client_id = auth.uid() and name_key = v_key;
  if found then
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'location', private.strength_location_json(l), 'created', false)));
  end if;
  insert into public.strength_locations (client_id, name, name_key) values (auth.uid(), v_name, v_key)
  on conflict (client_id, name_key) do nothing returning * into l;
  if not found then                                              -- another call took the name after the read above
    select * into l from public.strength_locations where client_id = auth.uid() and name_key = v_key;
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'location', private.strength_location_json(l), 'created', false)));
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'location', private.strength_location_json(l), 'created', true)));
end $$;
