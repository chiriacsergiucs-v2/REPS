-- Plan item lock, food_swap_plan_item, food_lock_plan_item and food_plan_swap_candidates (Task 174, PT-235; F-113 Plan
-- review and meal swapping; C-FO-86..C-FO-88). Sources: ADR-034 decisions 2 and 10 (an added column of a plan table
-- cites it), ADR-025, ADR-010 (idempotent commands), ADR-012 (errors are values; a locked item is the value `locked`),
-- ADR-044. Forward-only and additive (QG-10): one column with a default, so existing items are unlocked and the previous
-- client, which never sends it, saves as before.
--
-- A lock is set only by the lock command; there is no unlock command and no automatic rule. `food_save_plan` still
-- replaces a plan's items whole, so the items it writes are unlocked.

alter table public.food_meal_plan_items add column locked boolean not null default false;

-- The Plan value of the contracts, as 20261231097300, plus each item's `id` and `locked`.
create or replace function private.meal_plan_json(p public.food_meal_plans) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'clientId', p.client_id, 'weekStart', p.week_start, 'status', p.status,
    'source', p.source,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'weekday', i.weekday,
      'mealSlotId', i.meal_slot_id, 'recipeId', i.recipe_id, 'foodId', i.food_id,
      'portion', trim_scale(i.portion)::text, 'locked', i.locked) order by i.position)
      from public.food_meal_plan_items i where i.plan_id = p.id), '[]'::jsonb),
    'createdAt', p.created_at, 'updatedAt', p.updated_at, 'revision', p.revision);
$$;

-- swapPlanItem. p_input = { planId, baseRevision, itemId, recipeId }. Only the item's recipe changes: its day, slot and
-- amount stay. A locked item answers `locked`; a food item is refused (`itemId`, `not_a_recipe`); a plan, item or recipe
-- that is not the caller's is `not_found`. The same operation id returns the first result.
create function public.food_swap_plan_item(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_meal_plans; i public.food_meal_plan_items; v_field text;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_swap_plan_item', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  foreach v_field in array array['planId', 'itemId', 'recipeId'] loop
    if coalesce(p_input->>v_field, '') !~* v_uuid then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_field, 'code', 'invalid')));
    end if;
  end loop;
  if coalesce(p_input->>'baseRevision', '') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into cur from public.food_meal_plans
   where id = (p_input->>'planId')::uuid and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> (p_input->>'baseRevision')::integer then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.meal_plan_json(cur))));
  end if;
  select * into i from public.food_meal_plan_items where id = (p_input->>'itemId')::uuid and plan_id = cur.id;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if i.locked then return private.op_finish(p_operation_id, private.err('locked')); end if;
  if i.recipe_id is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"itemId","code":"not_a_recipe"}'));
  end if;
  perform 1 from public.food_recipes
    where id = (p_input->>'recipeId')::uuid and client_id = auth.uid() for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;

  update public.food_meal_plan_items set recipe_id = (p_input->>'recipeId')::uuid where id = i.id;
  update public.food_meal_plans set updated_at = now(), revision = cur.revision + 1
   where id = cur.id returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.meal_plan_json(cur)));
end $$;

-- lockPlanItem. p_input = { planId, baseRevision, itemId }. Locks one item; an item already locked answers `locked`.
create function public.food_lock_plan_item(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_meal_plans; i public.food_meal_plan_items; v_field text;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_lock_plan_item', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  foreach v_field in array array['planId', 'itemId'] loop
    if coalesce(p_input->>v_field, '') !~* v_uuid then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_field, 'code', 'invalid')));
    end if;
  end loop;
  if coalesce(p_input->>'baseRevision', '') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into cur from public.food_meal_plans
   where id = (p_input->>'planId')::uuid and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> (p_input->>'baseRevision')::integer then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.meal_plan_json(cur))));
  end if;
  select * into i from public.food_meal_plan_items where id = (p_input->>'itemId')::uuid and plan_id = cur.id;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if i.locked then return private.op_finish(p_operation_id, private.err('locked')); end if;

  update public.food_meal_plan_items set locked = true where id = i.id;
  update public.food_meal_plans set updated_at = now(), revision = cur.revision + 1
   where id = cur.id returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.meal_plan_json(cur)));
end $$;

-- planSwapCandidates: the caller's own recipes other than the item's, oldest first. Definer, so it filters on the caller
-- (a trainer's grant never adds recipes) and applies the health-consent gate itself (ADR-044).
create function public.food_plan_swap_candidates(p_plan_id uuid, p_item_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  i public.food_meal_plan_items;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  select * into i from public.food_meal_plan_items
   where id = p_item_id and plan_id = p_plan_id and client_id = auth.uid()
     and private.has_health_consent(auth.uid());
  if not found then return private.err('not_found'); end if;
  if i.locked then return private.err('locked'); end if;
  if i.recipe_id is null then return private.err('invalid', '{"field":"itemId","code":"not_a_recipe"}'); end if;
  return private.ok(jsonb_build_object('recipes', coalesce((
    select jsonb_agg(private.recipe_json(r) order by r.created_at, r.id)
      from public.food_recipes r
     where r.client_id = auth.uid() and r.id <> i.recipe_id), '[]'::jsonb)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.food_swap_plan_item(uuid, jsonb) to authenticated;
grant execute on function public.food_lock_plan_item(uuid, jsonb) to authenticated;
grant execute on function public.food_plan_swap_candidates(uuid, uuid) to authenticated;
