-- food_delete_personal_food (F-099 Custom foods and recipes creation; owner decision 2027-01-01, Watercolor screens).
-- A soft delete: `deleted_at` is set, the row stays (entries, saved meal lines and favourites keep their link, the list,
-- the trainer read and every write command already skip deleted foods). A food that a recipe or a meal plan item names is
-- refused (`invalid`, code `in_use`), so no recipe total loses a line. Forward-only and additive (QG-10); authorization is
-- here (ADR-009), idempotent by operation id (ADR-010), errors are values (ADR-012).
--
-- p_input = { foodId, baseRevision }. The value is the deleted food; without a health consent the answer carries no
-- health data, only { id, deletedAt, revision } (and a stale base only its revision), as food_set_entry_deleted.
create function public.food_delete_personal_food(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_personal_foods;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_delete_personal_food', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'foodId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodId","code":"invalid"}'));
  end if;
  if coalesce(p_input->>'baseRevision', '') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into cur from public.food_personal_foods
   where id = (p_input->>'foodId')::uuid and client_id = auth.uid() and deleted_at is null for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> (p_input->>'baseRevision')::integer then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', cur.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.personal_food_json(cur)) else '{}'::jsonb end));
  end if;
  if exists (select 1 from public.food_recipe_ingredients where food_id = cur.id)
     or exists (select 1 from public.food_meal_plan_items where food_id = cur.id) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodId","code":"in_use"}'));
  end if;

  update public.food_personal_foods set deleted_at = now(), updated_at = now(), revision = cur.revision + 1
   where id = cur.id returning * into cur;
  return private.op_finish(p_operation_id, private.ok(case when private.has_health_consent(auth.uid())
    then private.personal_food_json(cur)
    else jsonb_build_object('id', cur.id, 'deletedAt', cur.deleted_at, 'revision', cur.revision) end));
end $$;
revoke execute on function public.food_delete_personal_food(uuid, jsonb) from public, anon;
grant execute on function public.food_delete_personal_food(uuid, jsonb) to authenticated;

-- Deleting stays possible after the health consent is withdrawn (erasure), so the command is exempt from the consent gate:
-- private.health_consent_subject as 20261231950200, plus food_delete_personal_food.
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
                   'body_delete_all_calorie_targets', 'food_delete_trainer_template',
                   'food_unsend_trainer_template', 'food_clear_day_review', 'body_delete_all_profile',
                   'food_delete_personal_food') then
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
