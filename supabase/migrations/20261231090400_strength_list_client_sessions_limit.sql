-- Task 782 (ledger S1; owner decision 2026-12-20: full server-side fix): a bounded trainer session read. Adds
-- public.strength_list_client_sessions(p_client_id, p_from, p_to, p_limit): the same answer as
-- strength_list_client_sessions(p_client_id, p_from, p_to) as last replaced by 20261227010000 (with `effort`), cut to the
-- newest p_limit sessions (session date, then confirmation time, D-350; null = all), so the trainer's last-session widget
-- reads one session and the client page reads a page instead of the client's whole history. The three-argument read is
-- not changed, so an older client keeps working. Forward-only (QG-10): no applied migration is edited. Authorization is
-- the same as the three-argument read (ADR-009, QG-13): an invoker function, so row-level security on strength_sessions
-- (policy strength_sessions_granted, private.can_read for 'workouts', evaluated at each request, BR-023, BR-024) decides
-- every row, and a read the caller may not make answers [] like a client with no session (D-424). No write path is
-- added (BR-046). A negative p_limit is refused by Postgres (SQLSTATE 2201W); 0 answers [].

create function public.strength_list_client_sessions(p_client_id uuid, p_from date, p_to date, p_limit integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.session_date desc, x.confirmed_at desc), '[]'::jsonb)
  from (
    select s.session_date, s.confirmed_at,
      jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
        'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
        'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
            'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text,
            'loadUnit', t.load_unit, 'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison,
            'effort', t.effort)
            order by t.position)
          from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
          where t.session_id = s.id), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.client_id = p_client_id and s.deleted_at is null
      and (p_from is null or s.session_date >= p_from) and (p_to is null or s.session_date <= p_to)
    order by s.session_date desc, s.confirmed_at desc
    limit p_limit
  ) x;
$$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_list_client_sessions(uuid, date, date, integer) to authenticated;
