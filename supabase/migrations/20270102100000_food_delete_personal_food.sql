-- food_delete_personal_food (F-099 Custom foods and recipes creation; owner decision 2027-01-01, Watercolor screens).
-- A soft delete: `deleted_at` is set, the row stays (entries, saved meal lines and favourites keep their link, the list,
-- the trainer read and every write command already skip deleted foods). A food that a recipe or a meal plan item names is
-- refused (`invalid`, code `in_use`), so no recipe total loses a line. Forward-only and additive (QG-10); authorization is
-- here (ADR-009), idempotent by operation id (ADR-010), errors are values (ADR-012).
--
-- p_input = { foodId, baseRevision }. The value is the deleted food.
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
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.personal_food_json(cur))));
  end if;
  if exists (select 1 from public.food_recipe_ingredients where food_id = cur.id)
     or exists (select 1 from public.food_meal_plan_items where food_id = cur.id) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodId","code":"in_use"}'));
  end if;

  update public.food_personal_foods set deleted_at = now(), updated_at = now(), revision = cur.revision + 1
   where id = cur.id returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.personal_food_json(cur)));
end $$;
revoke execute on function public.food_delete_personal_food(uuid, jsonb) from public, anon;
grant execute on function public.food_delete_personal_food(uuid, jsonb) to authenticated;
