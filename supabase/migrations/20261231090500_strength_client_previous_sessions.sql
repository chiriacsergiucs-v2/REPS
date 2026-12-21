-- Task 782 remainder (owner decision 2026-12-21: build the server comparison read): the trainer's session view no longer
-- reads the client's whole history for its "Data trecută" lines. Adds public.strength_client_previous_sessions(
-- p_session_id): for each exercise of that session, the previous readable confirmed session holding a set of it that is
-- not excluded from comparison (C-CH-12, D-353, D-346; "previous" is BR-016's order, D-350: session date, then
-- confirmation time, strictly before the viewed session). Each returned session carries only those sets, in the shape of
-- strength_list_client_sessions (with `effort`), newest first, so selectComparisonSets gives the same answer from it as
-- from the full list. At most one session per exercise of the viewed session is read.
--
-- Authorization (ADR-009, QG-13): an invoker function, so row-level security on strength_sessions (owner, and
-- strength_sessions_granted through private.can_read for 'workouts', evaluated at each request, BR-023, BR-024),
-- strength_sets and strength_exercises decides every row. A viewed session the caller may not read answers [] like a
-- session with no earlier one (D-424). No write path (BR-046). Forward-only (QG-10): no applied migration is edited.

create function public.strength_client_previous_sessions(p_session_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with viewed as (
    select s.id, s.client_id, s.session_date, s.confirmed_at
    from public.strength_sessions s
    where s.id = p_session_id and s.deleted_at is null),
  exercises as (
    select distinct t.exercise_id from public.strength_sets t join viewed v on t.session_id = v.id),
  previous as (
    select x.exercise_id, p.id as session_id
    from exercises x cross join viewed v
    cross join lateral (
      select s.id from public.strength_sessions s
      where s.client_id = v.client_id and s.deleted_at is null and s.id <> v.id
        and (s.session_date, s.confirmed_at) < (v.session_date, v.confirmed_at)
        and exists (select 1 from public.strength_sets t
                    where t.session_id = s.id and t.exercise_id = x.exercise_id and not t.excluded_from_comparison)
      order by s.session_date desc, s.confirmed_at desc
      limit 1) p)
  select coalesce(jsonb_agg(y.j order by y.session_date desc, y.confirmed_at desc), '[]'::jsonb)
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
          where t.session_id = s.id and not t.excluded_from_comparison
            and t.exercise_id in (select p.exercise_id from previous p where p.session_id = s.id)), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.id in (select p.session_id from previous p)
  ) y;
$$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_client_previous_sessions(uuid) to authenticated;
