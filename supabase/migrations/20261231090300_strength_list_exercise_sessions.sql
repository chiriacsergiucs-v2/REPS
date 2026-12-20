-- Task 782 (ledger S1; owner decision 2026-12-20: full server-side fix): an owner read of one exercise's history. Adds
-- public.strength_list_exercise_sessions(p_exercise_id, p_limit): the caller's live sessions that hold at least one set of
-- the exercise, newest first (session date, then confirmation time, D-350), each carrying only that exercise's sets in
-- set order, cut to the newest p_limit sessions (null = all). The session and set keys are those of
-- strength_list_sessions (20261224010000, C-ST-39), so the client maps the answer with the same toSession. The exercise
-- history screen, the Estimated 1RM widget and the reassign screen read this instead of every session with every set;
-- their records, estimate and set list are computed from that exercise's sets only, so the answer is the same.
-- Forward-only (QG-10): no applied migration is edited, and strength_list_sessions is not changed. Authorization
-- (ADR-009, QG-13): an invoker read, so row-level security on strength_sessions, strength_sets and strength_exercises
-- decides, and the filter on the caller's own client_id keeps a trainer's granted rows out (owner only, BR-025, D-500).
-- A negative p_limit is refused by Postgres (SQLSTATE 2201W); 0 answers []. An unknown or foreign exercise answers [].

create function public.strength_list_exercise_sessions(p_exercise_id uuid, p_limit integer)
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
          where t.session_id = s.id and t.exercise_id = p_exercise_id), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.client_id = (select auth.uid()) and s.deleted_at is null
      and exists (select 1 from public.strength_sets t
        where t.session_id = s.id and t.client_id = s.client_id and t.exercise_id = p_exercise_id)
    order by s.session_date desc, s.confirmed_at desc
    limit p_limit
  ) x;
$$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_list_exercise_sessions(uuid, integer) to authenticated;
