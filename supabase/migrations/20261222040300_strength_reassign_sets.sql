-- Task 244 (PT-442; PF-121): move sets saved under the wrong exercise to the right one. Cites the strength table
-- pattern of Question 65; no new table. Forward-only (QG-10).
-- Decisions: Question 11 (OPEN-307) is "label only": a corrected workout is labelled, and no earlier value is kept for
-- display, so this function writes the new exercise reference and one session revision, nothing else. It never touches
-- session dates, load values, units, reps, positions, groups or the warm-up flag. Notes that name the old exercise
-- are not decided here (the task's Out).
-- Contract: strength_reassign_sets(p_set_ids uuid[], p_exercise_id uuid, p_operation_id uuid) -> jsonb
--   ok {changedSetCount, sessionsWithNotes: [{sessionId, sessionDate, revision, noteCount}]}
--   invalid {field: setIds|exerciseId, code: required|duplicate|not_found} ; not_found when a set is not the
--   caller's own live set (BR-046: another client's set and a missing one answer the same); retries with one
--   operation id return the first answer (op_begin/op_finish), so the change is applied once. Sets already on the
--   target exercise are left as they are and do not count. Each session with at least one changed set is
--   revision + 1 with updated_at = now(). No note text is returned, only the session and a count, so the client can
--   confirm that trainer notes exist on the changed sessions.
-- Boundary (ADR-022, Question 49): reading which sessions carry trainer notes is a strength -> coaching read, an edge
-- that the domain matrix does not list (coaching depends on strength, not the other way round). It is kept to one
-- coaching-owned private function below that returns session ids and counts only, so the edge is a single named place
-- and the owner/architecture decision on the matrix row can move or remove it without touching the command.

create function private.coaching_note_counts(p_client uuid, p_session_ids uuid[]) returns table (session_id uuid, note_count integer)
language sql stable security definer set search_path = '' as $$
  select n.session_id, count(*)::integer
    from public.coaching_session_notes n
   where n.client_id = p_client and n.session_id = any (p_session_ids)
   group by n.session_id;
$$;

create function public.strength_reassign_sets(p_set_ids uuid[], p_exercise_id uuid, p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_changed uuid[]; v_sessions uuid[]; v_count integer; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_reassign_sets', jsonb_build_object(
    'set_ids', (select coalesce(jsonb_agg(x order by x), '[]'::jsonb) from unnest(coalesce(p_set_ids, '{}')) x),
    'exercise_id', p_exercise_id));
  if v_prior is not null then return v_prior; end if;

  if p_set_ids is null or cardinality(p_set_ids) = 0 or array_position(p_set_ids, null) is not null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"setIds","code":"required"}'));
  end if;
  if (select count(distinct x) from unnest(p_set_ids) x) <> cardinality(p_set_ids) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"setIds","code":"duplicate"}'));
  end if;
  if p_exercise_id is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"exerciseId","code":"required"}'));
  end if;
  if not exists (select 1 from public.strength_exercises where id = p_exercise_id and client_id = auth.uid()) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"exerciseId","code":"not_found"}'));
  end if;

  -- Lock the affected live sessions of the caller in id order (no deadlock between two reassigns), then require
  -- that every named set lives in one of them.
  perform 1 from public.strength_sessions s
   where s.client_id = auth.uid() and s.deleted_at is null
     and s.id in (select t.session_id from public.strength_sets t where t.id = any (p_set_ids))
   order by s.id for update;
  if (select count(*) from public.strength_sets t join public.strength_sessions s on s.id = t.session_id
       where t.id = any (p_set_ids) and t.client_id = auth.uid() and s.client_id = auth.uid()
         and s.deleted_at is null) <> cardinality(p_set_ids) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;

  with moved as (
    update public.strength_sets t set exercise_id = p_exercise_id
     where t.id = any (p_set_ids) and t.client_id = auth.uid() and t.exercise_id <> p_exercise_id
    returning t.id, t.session_id)
  select coalesce(array_agg(id), '{}'), coalesce(array_agg(distinct session_id), '{}')
    into v_changed, v_sessions from moved;
  v_count := cardinality(v_changed);

  update public.strength_sessions set revision = revision + 1, updated_at = now() where id = any (v_sessions);

  v_result := private.ok(jsonb_build_object('changedSetCount', v_count, 'sessionsWithNotes',
    coalesce((select jsonb_agg(jsonb_build_object('sessionId', s.id, 'sessionDate', s.session_date,
                'revision', s.revision, 'noteCount', c.note_count) order by s.session_date, s.id)
                from private.coaching_note_counts(auth.uid(), v_sessions) c
                join public.strength_sessions s on s.id = c.session_id), '[]'::jsonb)));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_reassign_sets(uuid[], uuid, uuid) to authenticated;
