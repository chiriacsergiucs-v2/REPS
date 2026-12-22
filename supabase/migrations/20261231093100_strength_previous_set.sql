-- Task 200 (PF-123; cites the strength table pattern of Question 65). Adds the nullable routine reference of a session
-- and the previous-set read. There is no routine entity yet (the strength domain will own it, Question 128), so
-- routine_id has NO foreign key and no command writes it; the package that adds the entity adds both. Forward-only and
-- additive (QG-10): existing rows keep null, no existing function changes.

alter table public.strength_sessions add column routine_id uuid;

-- T-199: the owning client column leads.
create index strength_sessions_client_routine on public.strength_sessions (client_id, routine_id)
  where routine_id is not null and deleted_at is null;

-- strength_previous_set(p_exercise_id, p_routine_id): the highest-order set of the exercise in the latest confirmed
-- session of that routine (D-350, D-420, the order of strength_resume_set); with none, the latest set of the exercise
-- anywhere, with fromOtherRoutine true (a session with no routine counts as another one). A null p_routine_id asks for
-- no routine: the latest set, never marked. Null when the exercise has no set. Rows of an import that stayed unresolved
-- never became sets (BR-038..BR-040), so they cannot be returned. Owner only (ADR-009, QG-13): an invoker read under
-- row-level security, and the client_id filter keeps a trainer's granted rows out.
create function public.strength_previous_set(p_exercise_id uuid, p_routine_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('sessionId', s.id, 'sessionDate', s.session_date, 'loadValue', t.load_value::text,
    'loadUnit', t.load_unit, 'reps', t.reps,
    'fromOtherRoutine', p_routine_id is not null and s.routine_id is distinct from p_routine_id)
  from public.strength_sessions s
  join public.strength_sets t on t.session_id = s.id
  where s.client_id = (select auth.uid()) and t.client_id = s.client_id and s.deleted_at is null
    and t.exercise_id = p_exercise_id
  order by coalesce(s.routine_id = p_routine_id, false) desc, s.session_date desc, s.confirmed_at desc, t.position desc
  limit 1;
$$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_previous_set(uuid, uuid) to authenticated;
