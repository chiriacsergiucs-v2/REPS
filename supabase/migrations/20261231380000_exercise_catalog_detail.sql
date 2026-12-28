-- The exercise catalog is shown (F-007 Exercise library). Source: the owner's request of 2026-12-28 to show the stored
-- instructions, type, muscles and illustrations (docs/data-sources.md). ADR-009, ADR-012, PA-003. Forward-only and
-- additive (QG-10). An own exercise remembers the catalog row it was picked from.

alter table public.strength_exercises
  add column catalog_exercise_id uuid references public.strength_exercise_catalog (id) on delete set null;
create index strength_exercises_catalog on public.strength_exercises (catalog_exercise_id)
  where catalog_exercise_id is not null;

-- Backfill: only a name that is exactly one catalog row's name (the name key of D-416).
update public.strength_exercises e set catalog_exercise_id = m.id
  from (select private.strength_name_key(c.name) as name_key, (array_agg(c.id))[1] as id
          from public.strength_exercise_catalog c group by 1 having count(*) = 1) m
 where e.name_key = m.name_key and e.catalog_exercise_id is null;

create or replace view public.strength_my_exercises with (security_invoker = true) as
  select id, name, revision, equipment_needed, catalog_exercise_id from public.strength_exercises
   where client_id = (select auth.uid());

-- C-ST-02 takes the optional catalog row. The old two-argument function is replaced, not overloaded, so a call without
-- the new argument still resolves; its stored operation payload is unchanged, so a resent command replays.
drop function public.strength_create_exercise(uuid, text);

create function public.strength_create_exercise(p_operation_id uuid, p_name text, p_catalog_exercise_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; e public.strength_exercises;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_create_exercise', jsonb_build_object('name', p_name)
    || case when p_catalog_exercise_id is null then '{}'::jsonb
            else jsonb_build_object('catalog_exercise_id', p_catalog_exercise_id) end);
  if v_prior is not null then return v_prior; end if;

  v_name := private.strength_trim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then                                                        -- F-007 E1
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if p_catalog_exercise_id is not null
     and not exists (select 1 from public.strength_exercise_catalog where id = p_catalog_exercise_id) then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"catalogExerciseId","code":"not_found"}'));
  end if;
  v_key := private.strength_name_key(v_name);
  select * into e from public.strength_exercises where client_id = auth.uid() and name_key = v_key;
  if not found then
    insert into public.strength_exercises (client_id, name, name_key, catalog_exercise_id)
    values (auth.uid(), v_name, v_key, p_catalog_exercise_id)
    on conflict (client_id, name_key) do nothing returning * into e;
    if found then
      return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
        'exercise', private.strength_exercise_json(e), 'created', true)));
    end if;
  end if;
  -- The name exists (D-309). An exercise without a catalog row takes the picked one; no other field changes.
  update public.strength_exercises set catalog_exercise_id = p_catalog_exercise_id
   where client_id = auth.uid() and name_key = v_key and catalog_exercise_id is null
     and p_catalog_exercise_id is not null;
  select * into e from public.strength_exercises where client_id = auth.uid() and name_key = v_key;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'exercise', private.strength_exercise_json(e), 'created', false)));
end $$;

-- One catalog exercise with its illustrations; null when no row has the id. Runs as the caller, so the select policies
-- of the catalog and its images decide (PA-003).
create function public.strength_get_catalog_exercise(p_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'source', c.source, 'equipment', to_jsonb(c.equipment),
    'muscles', to_jsonb(c.muscles), 'secondaryMuscles', to_jsonb(c.secondary_muscles), 'category', c.category,
    'difficulty', c.difficulty, 'mechanic', c.mechanic, 'force', c.force, 'instructions', to_jsonb(c.instructions),
    'instructionsReviewed', c.instructions_reviewed,
    'images', coalesce((
      select jsonb_agg(jsonb_build_object('base64', translate(encode(i.bytes, 'base64'), E'\n', ''),
               'licence', i.licence, 'attribution', i.attribution, 'sourceUrl', i.source_url) order by i.position)
        from public.strength_exercise_images i
       where i.source = c.source and i.source_code = c.source_code), '[]'::jsonb))
    from public.strength_exercise_catalog c
   where c.id = p_id;
$$;

-- Exposed functions of this file (§4.8, D-438): last statements of the file.
grant execute on function public.strength_create_exercise(uuid, text, uuid) to authenticated;
grant execute on function public.strength_get_catalog_exercise(uuid) to authenticated;
