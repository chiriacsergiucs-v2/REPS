-- Task 237, 240 (PT-435, PT-438; PF-116, PF-117): the owner's session reads return the superset group and the warm-up flag
-- of each set, so the history shows groups and markers. Replaces, with the two fields added and nothing else changed,
-- private.strength_session_json (20261210000210; the answer of the save commands), public.strength_list_sessions and
-- public.strength_get_session (20261210000220). Forward-only (QG-10): the applied migrations are not edited.
-- Contract (C-ST-39): each set carries `groupId` (uuid or null) and `isWarmup` (boolean). The older client ignores the two
-- keys. Authorization is unchanged: the two invoker reads answer the caller's own rows by row-level security (BR-046), the
-- json helper is used only by the commands that checked ownership. The trainer reads (strength_list_client_sessions,
-- strength_get_client_session) are not changed: the tasks' Out lists no trainer view and no change to trainer totals.

create or replace function private.strength_session_json(p_session_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
    'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
    'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
        'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text, 'loadUnit', t.load_unit,
        'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison,
        'groupId', t.group_id, 'isWarmup', t.is_warmup) order by t.position)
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
            'groupId', t.group_id, 'isWarmup', t.is_warmup)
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
        'groupId', t.group_id, 'isWarmup', t.is_warmup) order by t.position)
      from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
      where t.session_id = s.id), '[]'::jsonb))
  from public.strength_sessions s
  where s.id = p_session_id and s.client_id = (select auth.uid()) and s.deleted_at is null;
$$;
