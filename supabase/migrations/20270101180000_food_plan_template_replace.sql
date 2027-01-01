-- Replacing the week's plan with a starter plan (setup wizard): food_apply_plan_template takes an optional
-- `replaceRevision`. When the week has a plan that is not a trainer's and is at that revision, its items and its not yet
-- done planned meals are removed and the template's items take their place: same plan row, a draft again, revision
-- raised. Without it, or at another revision, or on a trainer's plan, the answer stays `stale_revision` and nothing
-- changes (ADR-048). Meal slots are never touched. Forward-only (QG-10): the live function is edited, not copied.

do $$
declare
  v_oid oid := 'public.food_apply_plan_template(uuid, jsonb)'::regprocedure;
  v_def text := pg_catalog.pg_get_functiondef(v_oid);
  v_old constant text :=
$old$    select * into cur from public.food_meal_plans where client_id = auth.uid() and week_start = v_week;
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.meal_plan_json(cur))));
$old$;
  v_new text;
begin
  v_new := replace(v_def, v_old,
$new$    select * into cur from public.food_meal_plans where client_id = auth.uid() and week_start = v_week for update;
    if cur.source = 'trainer' or p_input->>'replaceRevision' is distinct from cur.revision::text then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.meal_plan_json(cur))));
    end if;
    delete from public.food_plan_day_items where plan_id = cur.id and state = 'planned';
    delete from public.food_meal_plan_items where plan_id = cur.id;
    update public.food_meal_plans
       set status = 'draft', source = 'self', planned_slots = null, updated_at = now(), revision = revision + 1
     where id = cur.id
    returning * into cur;
$new$);
  if v_new = v_def then raise exception 'food_apply_plan_template: conflict branch not found'; end if;
  execute v_new;
end $$;
