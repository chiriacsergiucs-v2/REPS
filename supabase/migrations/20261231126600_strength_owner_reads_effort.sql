-- Audit P1-46: the owner's session reads return the perceived effort of each set (`effort`, 1 to 10, or null when unrated),
-- as the trainer reads already do (20261227010000). Each body is the latest one with only `effort` added: the json helper
-- and get_session (20261224010000), the list without a limit (same file), the limited list and the per-exercise list
-- (20261231093200). Authorization is unchanged. Forward-only (QG-10); create or replace keeps the grants.

create or replace function private.strength_session_json(p_session_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
    'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
    'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
        'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text, 'loadUnit', t.load_unit,
        'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison,
        'groupId', t.group_id, 'isWarmup', t.is_warmup, 'effort', t.effort) order by t.position)
      from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
      where t.session_id = s.id), '[]'::jsonb))
  from public.strength_sessions s where s.id = p_session_id;
$$;

create or replace function public.strength_list_sessions(p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.session_date desc, x.confirmed_at desc), '[]'::jsonb)
  from (
    select s.session_date, s.confirmed_at,
      jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
        'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
        'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
            'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text,
            'loadUnit', t.load_unit, 'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison,
            'groupId', t.group_id, 'isWarmup', t.is_warmup, 'effort', t.effort)
            order by t.position)
          from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
          where t.session_id = s.id), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.client_id = (select auth.uid()) and s.deleted_at is null
      and (p_from is null or s.session_date >= p_from) and (p_to is null or s.session_date <= p_to)
  ) x;
$$;

create or replace function public.strength_get_session(p_session_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
    'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
    'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
        'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text, 'loadUnit', t.load_unit,
        'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison,
        'groupId', t.group_id, 'isWarmup', t.is_warmup, 'effort', t.effort) order by t.position)
      from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
      where t.session_id = s.id), '[]'::jsonb))
  from public.strength_sessions s
  where s.id = p_session_id and s.client_id = (select auth.uid()) and s.deleted_at is null;
$$;

create or replace function public.strength_list_sessions(p_from date, p_to date, p_limit integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when p_limit < 0 then
    jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'invalid', 'field', 'limit', 'code', 'negative'))
  else (
  select coalesce(jsonb_agg(x.j order by x.session_date desc, x.confirmed_at desc), '[]'::jsonb)
  from (
    select s.session_date, s.confirmed_at,
      jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
        'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
        'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
            'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text,
            'loadUnit', t.load_unit, 'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison,
            'groupId', t.group_id, 'isWarmup', t.is_warmup, 'effort', t.effort)
            order by t.position)
          from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
          where t.session_id = s.id), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.client_id = (select auth.uid()) and s.deleted_at is null
      and (p_from is null or s.session_date >= p_from) and (p_to is null or s.session_date <= p_to)
    order by s.session_date desc, s.confirmed_at desc
    limit case when p_limit >= 0 then p_limit end      -- a negative value never reaches LIMIT (2201W)
  ) x) end;
$$;

create or replace function public.strength_list_exercise_sessions(p_exercise_id uuid, p_limit integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when p_limit < 0 then
    jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'invalid', 'field', 'limit', 'code', 'negative'))
  else (
  select coalesce(jsonb_agg(x.j order by x.session_date desc, x.confirmed_at desc), '[]'::jsonb)
  from (
    select s.session_date, s.confirmed_at,
      jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
        'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
        'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
            'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text,
            'loadUnit', t.load_unit, 'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison,
            'groupId', t.group_id, 'isWarmup', t.is_warmup, 'effort', t.effort)
            order by t.position)
          from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
          where t.session_id = s.id and t.exercise_id = p_exercise_id), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.client_id = (select auth.uid()) and s.deleted_at is null
      and exists (select 1 from public.strength_sets t
        where t.session_id = s.id and t.client_id = s.client_id and t.exercise_id = p_exercise_id)
    order by s.session_date desc, s.confirmed_at desc
    limit case when p_limit >= 0 then p_limit end      -- a negative value never reaches LIMIT (2201W)
  ) x) end;
$$;
