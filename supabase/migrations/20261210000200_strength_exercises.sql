-- strength_exercises (WP-040; F-007). Source: docs/flow-04/data-model.md §4.5 (strength_exercises, the exercise commands)
-- and §2 (revisions, D-431). The library starts empty (D-309, OPEN-315: no seed content). The name key is
-- lower(NFC(trim(name))) (D-416); the device computes the same key (C-ST-26, parity vectors in the SQL tests).
-- Reads are owner-only now; the trainer read of an exercise name through a readable set (D-433) is added by the package
-- that builds trainer reads (WP-059) as a forward policy change, so client_id is the owner column it keys on.

create table public.strength_exercises (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.identity_profiles (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) >= 1),            -- upper bound OPEN-401
  name_key    text not null,
  created_at  timestamptz not null default now(),
  revision    integer not null default 1 check (revision >= 1),
  unique (client_id, name_key),                                               -- D-309, AC-F007-02
  unique (id, client_id)
);
alter table public.strength_exercises enable row level security;
grant select on public.strength_exercises to authenticated;
create policy strength_exercises_owner on public.strength_exercises for select to authenticated
  using (client_id = (select auth.uid()));

-- D-416: the one name key, used by create, rename and (later) import.
create function private.strength_name_key(p_name text) returns text language sql immutable set search_path = '' as
  $$ select lower(normalize(btrim(p_name), NFC)) $$;

create function private.strength_exercise_json(e public.strength_exercises) returns jsonb
language sql immutable set search_path = '' as
  $$ select jsonb_build_object('id', e.id, 'name', e.name, 'revision', e.revision) $$;

-- C-ST-02 createExercise (AC-F007-01, AC-F007-02): an existing name key returns the existing exercise (D-309).
create function public.strength_create_exercise(p_operation_id uuid, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; e public.strength_exercises;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_create_exercise', jsonb_build_object('name', p_name));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then                                                        -- F-007 E1
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  v_key := private.strength_name_key(v_name);
  select * into e from public.strength_exercises where client_id = auth.uid() and name_key = v_key;
  if found then
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'exercise', private.strength_exercise_json(e), 'created', false)));
  end if;
  insert into public.strength_exercises (client_id, name, name_key) values (auth.uid(), v_name, v_key)
  returning * into e;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'exercise', private.strength_exercise_json(e), 'created', true)));
end $$;

-- C-ST-03 renameExercise (AC-F007-03): the id stays, so every set keeps pointing at it; a name key used by another
-- exercise of the client is invalid (name_taken); the base revision is mandatory (D-431).
create function public.strength_rename_exercise(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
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
  v_name := btrim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  select * into e from public.strength_exercises where id = p_exercise_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if e.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', e.revision, 'current', private.strength_exercise_json(e))));
  end if;
  v_key := private.strength_name_key(v_name);
  select id into v_other from public.strength_exercises
   where client_id = auth.uid() and name_key = v_key and id <> e.id;
  if found then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'name', 'code', 'name_taken', 'existingId', v_other)));
  end if;
  update public.strength_exercises set name = v_name, name_key = v_key, revision = revision + 1
   where id = e.id returning * into e;
  return private.op_finish(p_operation_id, private.ok(private.strength_exercise_json(e)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_create_exercise(uuid, text) to authenticated;
grant execute on function public.strength_rename_exercise(uuid, uuid, integer, text) to authenticated;
