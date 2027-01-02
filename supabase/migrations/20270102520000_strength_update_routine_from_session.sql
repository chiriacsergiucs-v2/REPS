-- strength_update_routine_from_session (Task 339; F-058 Keep workout changes separate from the routine; ADR-042
-- decision 6; Question 129). A finished session never changes its routine: only this command does, and the app sends it
-- after the person ticks the changes to keep. It replaces the lines of a routine the caller owns and wrote; a routine
-- someone else wrote, or whose author's account is gone, answers `denied` and is not copied. The lines are the ones the
-- person saw, checked and written by strength_save_routine under its base revision, so both paths have one set of rules.
-- The answer names only the routine and its revision: no value stays in this receipt, and strength_delete_all_routines
-- already erases those of the save. The health consent is checked by op_begin (strength_ prefix). Forward-only (QG-10).
create function public.strength_update_routine_from_session(p_operation_id uuid, p_routine_id uuid,
  p_base_revision integer, p_session_id uuid, p_lines jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_done jsonb; r public.strength_routines;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_update_routine_from_session', jsonb_build_object(
    'routine_id', p_routine_id, 'base_revision', p_base_revision, 'session_id', p_session_id, 'lines', p_lines));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.strength_routines
   where id = p_routine_id and client_id = auth.uid() and deleted_at is null for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if r.set_by is distinct from auth.uid() then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  if not exists (select 1 from public.strength_sessions s
                  where s.id = p_session_id and s.client_id = auth.uid() and s.routine_id = r.id
                    and s.deleted_at is null) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sessionId","code":"unknown"}'));
  end if;

  -- A derived operation id, so a retry of this command never saves twice.
  v_done := public.strength_save_routine(md5(p_operation_id::text || ':save')::uuid, r.id, p_base_revision,
    jsonb_build_object('name', r.name, 'weekday', r.weekday, 'lines', p_lines));
  if v_done->'ok' is distinct from 'true'::jsonb then
    return private.op_finish(p_operation_id, jsonb_set(v_done, '{error,current}', 'null'::jsonb, false));
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'id', v_done#>'{value,id}', 'revision', v_done#>'{value,revision}')));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_update_routine_from_session(uuid, uuid, integer, uuid, jsonb) to authenticated;
