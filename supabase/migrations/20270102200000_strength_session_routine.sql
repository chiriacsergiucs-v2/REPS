-- Watercolor strength screens (gap items N1-N4; ADR-042 option A). A finished session remembers the routine it followed
-- (strength_sessions.routine_id, added unused by 20261231093100) and how long it took (duration_seconds); the owner's
-- session reads answer both, with the routine's name, and a new read answers the previous sets of an exercise.
-- Authorization is unchanged: owner-only rows, invoker reads under row-level security. Forward-only and additive
-- (QG-10): existing rows keep null (unknown), as imports do.

alter table public.strength_sessions
  add column duration_seconds integer check (duration_seconds between 1 and 86400);

-- The routine is the session owner's own; deleting a routine for good only empties the reference.
alter table public.strength_sessions
  add constraint strength_sessions_routine foreign key (routine_id, client_id)
  references public.strength_routines (id, client_id) on delete set null (routine_id);

-- What a finish records beside the sets. A routine that is not the caller's (or was deleted for good since the workout
-- started) leaves the reference empty: a finished workout is never refused for it. A time outside 1 s to 24 h (a draft
-- left open overnight) is unknown, not shortened.
create function private.strength_stamp_session(p_client uuid, p_session jsonb) returns void
language sql volatile security definer set search_path = '' as $$
  update public.strength_sessions s
     set routine_id = (select r.id from public.strength_routines r
                        where r.client_id = p_client and r.id::text = p_session->>'routineId'),
         duration_seconds = case when coalesce(p_session->>'elapsedMs', '') ~ '^[0-9]{1,15}$'
           and (p_session->>'elapsedMs')::bigint / 1000 between 1 and 86400
           then ((p_session->>'elapsedMs')::bigint / 1000)::integer end
   where s.id = (p_session->>'id')::uuid and s.client_id = p_client;
$$;

-- The live definitions are edited, not copied, so a change made by an earlier migration is kept.
do $$
declare
  v_oid oid; v_old text; v_new text;
begin
  v_oid := 'public.strength_finish_session(uuid, jsonb)'::regprocedure;
  v_old := pg_catalog.pg_get_functiondef(v_oid);
  v_new := replace(v_old, 'perform private.record_event(''workout_session_confirmed''',
    'perform private.strength_stamp_session(auth.uid(), p_session);
  perform private.record_event(''workout_session_confirmed''');
  if v_new = v_old then raise exception 'strength_finish_session: anchor not found'; end if;
  execute v_new;

  foreach v_oid in array array[
    'private.strength_session_json(uuid)'::regprocedure,
    'public.strength_list_sessions(date, date)'::regprocedure,
    'public.strength_list_sessions(date, date, integer)'::regprocedure,
    'public.strength_get_session(uuid)'::regprocedure,
    'public.strength_list_exercise_sessions(uuid, integer)'::regprocedure
  ]::oid[] loop
    v_old := pg_catalog.pg_get_functiondef(v_oid);
    v_new := replace(v_old, '''revision'', s.revision,',
      '''revision'', s.revision, ''durationSeconds'', s.duration_seconds, ''routineId'', s.routine_id,
        ''routineName'', (select rn.name from public.strength_routines rn where rn.id = s.routine_id),');
    if v_new = v_old then raise exception 'session read %: anchor not found', v_oid::regprocedure; end if;
    execute v_new;
  end loop;
end $$;

-- The "previous" column of the set table: every set, in order, of the exercise in the latest confirmed session of that
-- routine, or of any session when the routine has none (the choice of strength_previous_set). Owner only: an invoker
-- read under row-level security; the client_id filter keeps a trainer's granted rows out.
create function public.strength_previous_sets(p_exercise_id uuid, p_routine_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('loadValue', t.load_value::text, 'loadUnit', t.load_unit,
    'reps', t.reps) order by t.position), '[]'::jsonb)
  from public.strength_sets t
  where t.client_id = (select auth.uid()) and t.exercise_id = p_exercise_id
    and t.session_id = (
      select s.id from public.strength_sessions s
      where s.client_id = (select auth.uid()) and s.deleted_at is null
        and exists (select 1 from public.strength_sets x
                     where x.session_id = s.id and x.client_id = s.client_id and x.exercise_id = p_exercise_id)
      order by coalesce(s.routine_id = p_routine_id, false) desc, s.session_date desc, s.confirmed_at desc
      limit 1);
$$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_previous_sets(uuid, uuid) to authenticated;
