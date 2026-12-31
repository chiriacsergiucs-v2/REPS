-- coaching_move_assignment (Task 1044; F-074 Move one assigned workout). The client moves one of their own upcoming
-- assignments to a new date. The row keeps its id, original due date and counted week (Question 867); only the current
-- due date and who moved it change. Sources: ADR-009, ADR-010, ADR-012, ADR-044 (coaching is not gated by health
-- consent). Forward-only and additive (QG-10).
--
-- Upcoming: the current due date is not before `current_date` (the server's UTC day, never later than the client's
-- Romanian day). The new date has the bound assignPlan has: a finite date.

create function public.coaching_move_assignment(p_operation_id uuid, p_assignment_id uuid, p_due_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; a public.coaching_plan_assignments;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_move_assignment',
    jsonb_build_object('assignmentId', p_assignment_id, 'dueDate', p_due_date));
  if v_prior is not null then return v_prior; end if;
  select x.* into a from public.coaching_plan_assignments x
    join public.consent_relationships r on r.id = x.relationship_id and r.state = 'accepted'
   where x.id = p_assignment_id and x.client_id = auth.uid()
     for share of r for update of x;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if a.due_date < current_date then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"assignmentId","code":"past"}'));
  end if;
  if p_due_date is null or not isfinite(p_due_date) then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'dueDate', 'code', case when p_due_date is null then 'required' else 'invalid' end)));
  end if;
  if p_due_date <> a.due_date then
    update public.coaching_plan_assignments set due_date = p_due_date, moved_at = now(), moved_by = auth.uid()
     where id = a.id returning * into a;
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('id', a.id, 'planId', a.plan_id,
    'version', a.version, 'relationshipId', a.relationship_id, 'clientId', a.client_id,
    'originalDueDate', a.original_due_date, 'dueDate', a.due_date, 'countedWeek', a.counted_week,
    'assignedAt', a.assigned_at)));
end $$;

grant execute on function public.coaching_move_assignment(uuid, uuid, date) to authenticated;
