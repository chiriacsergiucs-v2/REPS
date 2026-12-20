-- Task 782 (ledger S1): a bounded owner session read. Adds public.strength_list_sessions(p_from, p_to, p_limit): the same
-- answer as strength_list_sessions(p_from, p_to) (20261224010000), cut to the newest p_limit sessions (null = all), so a
-- screen that shows the newest few or only tests for emptiness does not read every session with every set. The
-- two-argument read is not changed, so an older client keeps working. Forward-only (QG-10): no applied migration is
-- edited. Authorization is unchanged (ADR-009, QG-13): an invoker read, so row-level security on strength_sessions
-- answers the caller's own rows only (BR-046). A negative p_limit is refused by Postgres (SQLSTATE 2201W); 0 answers [].

create function public.strength_list_sessions(p_from date, p_to date, p_limit integer)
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
    order by s.session_date desc, s.confirmed_at desc
    limit p_limit
  ) x;
$$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_list_sessions(date, date, integer) to authenticated;
