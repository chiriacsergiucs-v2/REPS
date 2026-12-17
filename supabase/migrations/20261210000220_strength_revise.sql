-- strength_revise (WP-042; F-018, F-004). Source: docs/flow-04/data-model.md §4.5 (strength_resume_set,
-- strength_revise_session, strength_set_session_deleted), §6.2 (stale edits, D-344, D-406), §6.5
-- (strength_purge_deleted), FLOW 03 D-343, D-347, D-350.
-- Deviation from §4.5, recorded in the WP-042 report: the reads return decimals as canonical strings (D-408), so the
-- resume read returns jsonb, and the session list and one-session reads are invoker functions (row-level security
-- decides) instead of client-side joins over three tables. The session reads hide soft-deleted sessions (D-347).

-- C-ST-11 part (b) of BR-016: the highest-order set of the exercise in the most recent confirmed session (D-350, D-420).
-- Owner only. Imported sets with unknown components prefill as recorded (D-346); only sets that never became sets
-- (unresolved import rows, BR-038..BR-040) are absent, because they are not in strength_sets at all.
create function public.strength_resume_set(p_exercise_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('sessionId', s.id, 'sessionDate', s.session_date, 'loadValue', t.load_value::text,
    'loadUnit', t.load_unit, 'reps', t.reps)
  from public.strength_sessions s
  join public.strength_sets t on t.session_id = s.id
  where s.client_id = (select auth.uid()) and s.deleted_at is null and t.exercise_id = p_exercise_id
  order by s.session_date desc, s.confirmed_at desc, t.position desc               -- D-350, D-420
  limit 1;
$$;

-- C-ST-12 listSessions (own): live sessions between two civil dates (null = open end), newest first (D-350).
create function public.strength_list_sessions(p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.session_date desc, x.confirmed_at desc), '[]'::jsonb)
  from (
    select s.session_date, s.confirmed_at,
      jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
        'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
        'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
            'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text,
            'loadUnit', t.load_unit, 'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison)
            order by t.position)
          from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
          where t.session_id = s.id), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.client_id = (select auth.uid()) and s.deleted_at is null
      and (p_from is null or s.session_date >= p_from) and (p_to is null or s.session_date <= p_to)
  ) x;
$$;

-- C-ST-13 getSession (own): null when absent, deleted or not readable (D-424: indistinguishable).
create function public.strength_get_session(p_session_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
    'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
    'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
        'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text, 'loadUnit', t.load_unit,
        'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison) order by t.position)
      from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
      where t.session_id = s.id), '[]'::jsonb))
  from public.strength_sessions s
  where s.id = p_session_id and s.client_id = (select auth.uid()) and s.deleted_at is null;
$$;

-- C-ST-09 reviseWorkoutSession (D-343, D-344, D-406, D-347, BR-018, BR-020, TV-023, TV-037, AC-F018-06, AC-F045-03).
-- p_session: {sessionDate, sets: [full ordered list]}. Sets whose id is absent are deleted, present ones updated, new
-- ids inserted; excluded_from_comparison of existing sets is kept. Zero sets: delete the session instead (D-347).
create function public.strength_revise_session(p_operation_id uuid, p_session_id uuid, p_base_revision integer,
  p_session jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; s public.strength_sessions; v_bad int; v_date date;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_revise_session', jsonb_build_object(
    'session_id', p_session_id, 'base_revision', p_base_revision, 'session', p_session));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then                                             -- D-431, TV-037
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into s from public.strength_sessions
   where id = p_session_id and client_id = auth.uid() and deleted_at is null for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;   -- BR-046
  if s.revision is distinct from p_base_revision then                         -- BR-020, TV-023
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', s.revision, 'current', private.strength_session_json(s.id))));
  end if;
  if jsonb_typeof(p_session) is distinct from 'object' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sets","code":"required"}'));
  end if;
  if jsonb_typeof(p_session->'sets') = 'array' and jsonb_array_length(p_session->'sets') = 0 then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"sets","code":"delete_session_instead"}'));   -- D-347, AC-F018-08
  end if;
  v_date := private.strength_civil_date(p_session->>'sessionDate');
  if v_date is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sessionDate","code":"not_a_date"}'));
  end if;
  v_bad := private.strength_invalid_set(auth.uid(), p_session->'sets');
  if v_bad is not null then
    return private.op_finish(p_operation_id,
      private.err('invalid', jsonb_build_object('field', 'sets', 'code', 'invalid_set', 'position', v_bad)));
  end if;
  if exists (select 1 from public.strength_sets t, jsonb_array_elements(p_session->'sets') x
             where t.id = (x->>'id')::uuid and t.session_id <> s.id) then  -- a set of another session
    return private.op_finish(p_operation_id, private.err('operation_conflict'));
  end if;

  delete from public.strength_sets t where t.session_id = s.id
    and not exists (select 1 from jsonb_array_elements(p_session->'sets') x where (x->>'id')::uuid = t.id);
  update public.strength_sets t set exercise_id = (x->>'exerciseId')::uuid, position = (x->>'position')::int,
         load_value = (x->>'loadValue')::numeric, load_unit = x->>'loadUnit', reps = (x->>'reps')::int
    from jsonb_array_elements(p_session->'sets') x
   where t.session_id = s.id and t.id = (x->>'id')::uuid;
  insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps)
  select (x->>'id')::uuid, s.id, s.client_id, (x->>'exerciseId')::uuid, (x->>'position')::int,
         (x->>'loadValue')::numeric, x->>'loadUnit', (x->>'reps')::int
    from jsonb_array_elements(p_session->'sets') x
   where not exists (select 1 from public.strength_sets t where t.id = (x->>'id')::uuid);
  update public.strength_sessions set session_date = v_date, revision = revision + 1, updated_at = now()
   where id = s.id;
  return private.op_finish(p_operation_id, private.ok(private.strength_session_json(s.id)));
end $$;

-- C-ST-10 deleteWorkoutSession / undoDeleteWorkoutSession (D-342, D-347, D-407): soft delete or restore; revision + 1.
-- Notes and comments read the session, so they leave and return with it (coaching policies, WP-055/WP-057).
create function public.strength_set_session_deleted(p_operation_id uuid, p_session_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; s public.strength_sessions;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_session_deleted', jsonb_build_object(
    'session_id', p_session_id, 'base_revision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;
  select * into s from public.strength_sessions where id = p_session_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if s.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', s.revision, 'current', private.strength_session_json(s.id))));
  end if;
  update public.strength_sessions
     set deleted_at = case when p_deleted then now() end, revision = revision + 1, updated_at = now()
   where id = s.id;
  return private.op_finish(p_operation_id, private.ok(private.strength_session_json(s.id)));
end $$;

-- Operator purge of soft-deleted sessions (data-model.md §6.5); the period is OPEN-314 with OPEN-403, so nothing is
-- scheduled. Sets cascade. Not executable by API roles (D-436).
create function private.strength_purge_deleted(p_older_than interval) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.strength_sessions where deleted_at < now() - p_older_than;
  get diagnostics n = row_count;
  return n;
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_resume_set(uuid) to authenticated;
grant execute on function public.strength_list_sessions(date, date) to authenticated;
grant execute on function public.strength_get_session(uuid) to authenticated;
grant execute on function public.strength_revise_session(uuid, uuid, integer, jsonb) to authenticated;
grant execute on function public.strength_set_session_deleted(uuid, uuid, integer, boolean) to authenticated;
