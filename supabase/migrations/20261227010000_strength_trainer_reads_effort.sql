-- Task 242 (PT-440; PF-118): the trainer session reads return the perceived effort of each set, so the trainer's session
-- view can read it under the workouts grant. Replaces, with `effort` added and nothing else changed,
-- public.strength_list_client_sessions and public.strength_get_client_session (20261211000100_trainer_read.sql).
-- Forward-only (QG-10): the applied migrations are not edited. Contract for the effort field: each set carries `effort` (1 to 10, or
-- null when unrated; the column is strength_sets.effort of 20261226030100). Authorization is unchanged (ADR-009, QG-13):
-- both functions stay invoker functions, so row-level security on strength_sessions (policy strength_sessions_granted,
-- private.can_read for 'workouts', evaluated at each request, BR-023, BR-024) decides every row, and a denied read and a
-- missing id answer alike (D-424). No write path is added (BR-046); the owner reads are not changed. The older client
-- ignores the extra key. Grants of the two functions are kept by create or replace.

create or replace function public.strength_list_client_sessions(p_client_id uuid, p_from date, p_to date)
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
  ) x;
$$;

create or replace function public.strength_get_client_session(p_session_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
    'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
    'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
        'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text, 'loadUnit', t.load_unit,
        'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison, 'effort', t.effort) order by t.position)
      from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
      where t.session_id = s.id), '[]'::jsonb))
  from public.strength_sessions s
  where s.id = p_session_id and s.deleted_at is null;
$$;
