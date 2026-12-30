-- Coaching plan commands (Task 1020; F-011 Trainer-authored plans and assignments). Sources: ADR-009 (authorization in
-- the database), ADR-010 (idempotent commands), ADR-012 (errors are values), ADR-044 (coaching is not gated by health
-- consent). Tables and access rules are 20261231830000. Forward-only and additive (QG-10).
--
-- A plan is its trainer's: only the trainer saves, deletes and assigns it. Assigning needs an accepted relationship and
-- nothing more; a plan gives no journal access, so nothing here reads or writes a grant.

-- The plan with the content of its latest version.
create function private.coaching_plan_json(p public.coaching_plans) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'revision', p.revision, 'version', v.version,
    'content', v.content, 'createdAt', p.created_at, 'updatedAt', p.updated_at)
    from public.coaching_plan_versions v
   where v.plan_id = p.id
   order by v.version desc limit 1;
$$;
revoke execute on function private.coaching_plan_json(public.coaching_plans) from public, anon, authenticated;

-- savePlan. A create has no `planId`; an edit names it and the `baseRevision` seen. An edit adds a version only when
-- the content differs from the latest one. Only the keys of the plan model are stored.
create function public.coaching_save_plan(p_operation_id uuid, p_plan jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_exercises jsonb; e jsonb; v_exercise text; v_key text; v_max integer; v_number numeric;
  v_item jsonb; v_items jsonb := '[]'::jsonb; v_content jsonb; v_id uuid; cur public.coaching_plans;
  v_version integer; v_latest jsonb;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_decimal constant text := '^[0-9]{1,6}(\.[0-9]{1,3})?$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_save_plan', coalesce(p_plan, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(coalesce(p_plan->>'name', ''));
  if char_length(v_name) not between 1 and 200 then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'name', 'code', case when v_name = '' then 'required' else 'too_long' end)));
  end if;

  v_exercises := p_plan#>'{content,exercises}';
  if jsonb_typeof(v_exercises) is distinct from 'array' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"exercises","code":"required"}'));
  end if;
  if jsonb_array_length(v_exercises) not between 1 and 50 then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object('field', 'exercises',
      'code', case when jsonb_array_length(v_exercises) = 0 then 'required' else 'too_long' end)));
  end if;
  for e in select x.value from jsonb_array_elements(v_exercises) with ordinality x order by x.ordinality loop
    v_exercise := btrim(coalesce(e->>'name', ''));
    if char_length(v_exercise) not between 1 and 200 then
      return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
        'field', 'exercises', 'code', case when v_exercise = '' then 'required' else 'too_long' end)));
    end if;
    v_item := jsonb_build_object('name', v_exercise);
    foreach v_key in array array['sets', 'reps'] loop
      v_max := case v_key when 'sets' then 100 else 1000 end;
      v_number := null;
      if jsonb_typeof(e->v_key) = 'number' then v_number := (e->>v_key)::numeric; end if;
      if v_number is null or v_number <> trunc(v_number) or v_number not between 1 and v_max then
        return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object('field', v_key,
          'code', case when e->>v_key is null then 'required' else 'invalid' end)));
      end if;
      v_item := v_item || jsonb_build_object(v_key, v_number::integer);
    end loop;
    if e->>'loadKg' is not null then
      if jsonb_typeof(e->'loadKg') <> 'string' or e->>'loadKg' !~ v_decimal then
        return private.op_finish(p_operation_id, private.err('invalid', '{"field":"loadKg","code":"invalid"}'));
      end if;
      v_item := v_item || jsonb_build_object('loadKg', e->>'loadKg');
    end if;
    v_items := v_items || jsonb_build_array(v_item);
  end loop;
  v_content := jsonb_build_object('exercises', v_items);
  if p_plan#>>'{content,note}' is not null then
    if jsonb_typeof(p_plan#>'{content,note}') <> 'string' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"note","code":"invalid"}'));
    end if;
    if char_length(p_plan#>>'{content,note}') > 2000 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"note","code":"too_long"}'));
    end if;
    v_content := v_content || jsonb_build_object('note', p_plan#>>'{content,note}');
  end if;

  if p_plan->>'planId' is null then
    insert into public.coaching_plans (trainer_id, name) values (auth.uid(), v_name) returning * into cur;
    insert into public.coaching_plan_versions (plan_id, version, trainer_id, content)
    values (cur.id, 1, cur.trainer_id, v_content);
  else
    if p_plan->>'planId' ~* v_uuid then v_id := (p_plan->>'planId')::uuid; end if;
    select * into cur from public.coaching_plans where id = v_id and trainer_id = auth.uid() for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision::text is distinct from p_plan->>'baseRevision' then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.coaching_plan_json(cur))));
    end if;
    update public.coaching_plans set name = v_name, updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
    select version, content into v_version, v_latest from public.coaching_plan_versions
     where plan_id = cur.id order by version desc limit 1;
    if v_latest is distinct from v_content then
      insert into public.coaching_plan_versions (plan_id, version, trainer_id, content)
      values (cur.id, coalesce(v_version, 0) + 1, cur.trainer_id, v_content);
    end if;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.coaching_plan_json(cur)));
end $$;

-- deletePlan. Its versions and assignments go with it (the versions' trigger refuses updates only).
create function public.coaching_delete_plan(p_operation_id uuid, p_plan_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_delete_plan', jsonb_build_object('planId', p_plan_id));
  if v_prior is not null then return v_prior; end if;
  delete from public.coaching_plans where id = p_plan_id and trainer_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('planId', p_plan_id)));
end $$;

-- assignPlan: the latest version, to one client whose relationship with the caller is accepted. Each call is one more
-- workout.
create function public.coaching_assign_plan(p_operation_id uuid, p_plan_id uuid, p_client_id uuid, p_due_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_version integer; r public.consent_relationships; a public.coaching_plan_assignments;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_assign_plan',
    jsonb_build_object('planId', p_plan_id, 'clientId', p_client_id, 'dueDate', p_due_date));
  if v_prior is not null then return v_prior; end if;
  perform 1 from public.coaching_plans where id = p_plan_id and trainer_id = auth.uid() for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  select * into r from public.consent_relationships
   where client_id = p_client_id and trainer_id = auth.uid() and state = 'accepted' for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if p_due_date is null or not isfinite(p_due_date) then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'dueDate', 'code', case when p_due_date is null then 'required' else 'invalid' end)));
  end if;
  select max(version) into v_version from public.coaching_plan_versions where plan_id = p_plan_id;
  insert into public.coaching_plan_assignments (plan_id, version, relationship_id, client_id, trainer_id,
    original_due_date, due_date)
  values (p_plan_id, v_version, r.id, r.client_id, r.trainer_id, p_due_date, p_due_date)
  returning * into a;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('id', a.id, 'planId', a.plan_id,
    'version', a.version, 'relationshipId', a.relationship_id, 'clientId', a.client_id,
    'originalDueDate', a.original_due_date, 'dueDate', a.due_date, 'countedWeek', a.counted_week,
    'assignedAt', a.assigned_at)));
end $$;

-- unassignPlan: by the assignment's trainer while the relationship is accepted.
create function public.coaching_unassign_plan(p_operation_id uuid, p_assignment_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_unassign_plan',
    jsonb_build_object('assignmentId', p_assignment_id));
  if v_prior is not null then return v_prior; end if;
  perform 1 from public.coaching_plan_assignments a
    join public.consent_relationships r on r.id = a.relationship_id and r.state = 'accepted'
   where a.id = p_assignment_id and a.trainer_id = auth.uid()
     for share of r;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  delete from public.coaching_plan_assignments where id = p_assignment_id and trainer_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('assignmentId', p_assignment_id)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.coaching_save_plan(uuid, jsonb) to authenticated;
grant execute on function public.coaching_delete_plan(uuid, uuid) to authenticated;
grant execute on function public.coaching_assign_plan(uuid, uuid, uuid, date) to authenticated;
grant execute on function public.coaching_unassign_plan(uuid, uuid) to authenticated;
