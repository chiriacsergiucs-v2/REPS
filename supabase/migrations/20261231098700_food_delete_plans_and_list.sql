-- Deleting all meal plans and the grocery list, also after a consent withdrawal (ADR-049 option A, accepted by the owner
-- 2026-12-24; F-109 Weekly meal plan, F-118 Grocery list from diary or plan). Forward-only (QG-10): two commands, and
-- the consent gate exempts them (ADR-028: deletes stay allowed). Each deletes only the caller's rows, for good: these
-- tables have no `deleted_at`. The answer is `{removed}`, the number of plans or lists removed. The same operation id
-- returns the first result (ADR-010).

create or replace function private.health_consent_subject(p_command text, p_input jsonb) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_client uuid; v_from date;
begin
  if p_command in ('coaching_add_comment', 'coaching_edit_comment') then
    return auth.uid();
  end if;
  if not (p_command like 'food\_%' or p_command like 'strength\_%' or p_command like 'transfer\_%') then
    return null;
  end if;
  if p_command in ('food_delete_meal_plans', 'food_delete_grocery_list') then
    return null;
  end if;
  if p_command in ('food_set_entry_deleted', 'food_set_water_deleted', 'strength_set_session_deleted',
                   'strength_set_reminder_deleted', 'strength_set_activity_deleted',
                   'strength_remove_schedule_override', 'food_set_favourite')
     and (p_input->>'deleted')::boolean is true then
    return null;
  end if;
  if p_command = 'food_set_trainer_goal' then
    begin
      v_client := (p_input->>'clientId')::uuid;
      v_from := (p_input#>>'{input,effectiveFrom}')::date;
    exception when others then
      return null;   -- malformed input: the command's own validation answers
    end;
    if v_client is null or v_from is null or v_client = auth.uid()
       or not private.can_read(auth.uid(), v_client, 'nutrition', v_from) then
      return null;   -- not authorized: the command answers `denied` itself
    end if;
    return v_client;
  end if;
  return auth.uid();
end $$;

create function public.food_delete_meal_plans(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_removed integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_delete_meal_plans', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;
  delete from public.food_meal_plans where client_id = auth.uid();   -- the items go with their plan
  get diagnostics v_removed = row_count;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('removed', v_removed)));
end $$;

create function public.food_delete_grocery_list(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_removed integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_delete_grocery_list', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;
  delete from public.food_grocery_lists where client_id = auth.uid();   -- the lines go with their list
  get diagnostics v_removed = row_count;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('removed', v_removed)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_delete_meal_plans(uuid), public.food_delete_grocery_list(uuid) to authenticated;
