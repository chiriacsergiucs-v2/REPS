-- Deleting every calorie target, also after a consent withdrawal (Task 429; ADR-028: deletes stay allowed; the pattern of
-- body_delete_all_measurements). Forward-only (QG-10). Deletes only the caller's rows, for good. Answers `{removed}`.
-- The values held in the caller's earlier target receipts are erased too. The same operation id returns the first
-- result (ADR-010).
-- private.health_consent_subject is the definition of 20261231460000 with only the new command name added.

create or replace function private.health_consent_subject(p_command text, p_input jsonb) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_client uuid; v_from date;
begin
  if p_command in ('coaching_add_comment', 'coaching_edit_comment') then
    return auth.uid();
  end if;
  -- Questionnaire answers and child feeding and nappy events are treated as health data (owner decision 2026-12-26).
  if p_command = 'coaching_answer_questionnaire' then
    return auth.uid();
  end if;
  if p_command = 'feeding_log_event' then
    -- The guardian's consent, answered only to a caller who holds the write permission. The permission is read here and
    -- not through `private.can_write`, which is false without that consent: the refusal would read as `not_found`.
    begin
      select d.account_id into v_client
        from public.consent_circles c
        join public.identity_dependent_profiles d on d.id = c.subject_profile_id
        join public.consent_circle_permissions p on p.circle_id = c.id
       where c.id = (p_input->>'circle_id')::uuid
         and p.account_id = auth.uid() and p.category = p_input->>'kind' and p.can_write;
    exception when others then
      return null;
    end;
    return v_client;   -- null when the caller may not write: the command answers itself
  end if;
  if not (p_command like 'food\_%' or p_command like 'strength\_%' or p_command like 'transfer\_%'
          or p_command like 'body\_%') then
    return null;
  end if;
  if p_command in ('food_delete_meal_plans', 'food_delete_grocery_list', 'body_delete_all_measurements',
                   'body_delete_all_calorie_targets') then
    return null;
  end if;
  if p_command in ('food_set_entry_deleted', 'food_set_water_deleted', 'strength_set_session_deleted',
                   'strength_set_reminder_deleted', 'strength_set_activity_deleted',
                   'strength_remove_schedule_override', 'food_set_favourite', 'body_set_measurement_deleted')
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
revoke execute on function private.health_consent_subject(text, jsonb) from public, anon, authenticated;

create function public.body_delete_all_calorie_targets(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_removed integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'body_delete_all_calorie_targets', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;
  delete from public.body_calorie_targets where client_id = auth.uid();
  get diagnostics v_removed = row_count;
  -- The receipts hold the target itself. They keep their operation id, so a late retry writes nothing and answers
  -- `not_found`.
  update public.platform_operations set result = private.err('not_found')
   where actor_id = auth.uid()
     and command in ('body_propose_calorie_target', 'body_accept_calorie_target', 'body_decline_calorie_target');
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('removed', v_removed)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.body_delete_all_calorie_targets(uuid) to authenticated;
