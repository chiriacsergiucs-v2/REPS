-- Planned slots of a meal plan (Task 319, PT-616; F-112 Selective meal-slot planning; C-FO-81). Sources: ADR-034
-- decisions 2 and 10 (an added column of a plan table cites it), ADR-010, ADR-012, Questions 52 and 819. Forward-only
-- and additive (QG-10): one nullable column, nothing backfilled, so a plan saved before, or by a client that never sends
-- `plannedSlots`, keeps its meaning: every slot of every day is planned.
--
-- `planned_slots` is null (all planned) or the selected `{weekday, mealSlotId}` pairs; a pair not in the list is not
-- planned, so an item there is refused. A meal slot deleted later leaves its pair naming no slot. No baseline target is
-- added: no owner rule for one is recorded.

alter table public.food_meal_plans
  add column planned_slots jsonb constraint food_meal_plans_planned_slots_check
    check (jsonb_typeof(planned_slots) = 'array');

-- The Plan value of the contracts, as 20261231097700, plus `plannedSlots` (null when every slot is planned).
create or replace function private.meal_plan_json(p public.food_meal_plans) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'clientId', p.client_id, 'weekStart', p.week_start, 'status', p.status,
    'source', p.source, 'plannedSlots', p.planned_slots,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'weekday', i.weekday,
      'mealSlotId', i.meal_slot_id, 'recipeId', i.recipe_id, 'foodId', i.food_id,
      'portion', trim_scale(i.portion)::text, 'locked', i.locked) order by i.position)
      from public.food_meal_plan_items i where i.plan_id = p.id), '[]'::jsonb),
    'createdAt', p.created_at, 'updatedAt', p.updated_at, 'revision', p.revision);
$$;

-- saveMealPlan: as 20261231097300, plus the optional `plannedSlots` ([{ weekday, mealSlotId }], or null for every
-- slot). The plan of a replace is checked before the selection, which a replace without the key keeps.
create or replace function public.food_save_plan(p_operation_id uuid, p_plan jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_missing boolean;
  v_prior jsonb; v_item jsonb; v_pos integer := 0; v_week date; v_field text; v_code text; v_found boolean;
  cur public.food_meal_plans; v_slots jsonb; v_pair jsonb;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_plan', coalesce(p_plan, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_plan->>'weekStart', '') ~ '^\d{4}-\d{2}-\d{2}$' then
    begin
      v_week := (p_plan->>'weekStart')::date;
    exception when datetime_field_overflow or invalid_datetime_format then
      v_week := null;
    end;
  end if;
  if v_week is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"required"}'));
  end if;
  if extract(isodow from v_week) <> 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"not_monday"}'));
  end if;
  if p_plan ? 'source' and coalesce(p_plan->>'source', '') not in ('self', 'generator') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"source","code":"invalid"}'));
  end if;
  if jsonb_typeof(p_plan->'items') is distinct from 'array' or jsonb_array_length(p_plan->'items') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"items","code":"required"}'));
  end if;
  if p_plan ? 'planId' then
    if coalesce(p_plan->>'planId', '') !~* v_uuid then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"planId","code":"invalid"}'));
    end if;
    if coalesce(p_plan->>'baseRevision', '') !~ '^\d{1,9}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
    end if;
    select * into cur from public.food_meal_plans
     where id = (p_plan->>'planId')::uuid and client_id = auth.uid() for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision <> (p_plan->>'baseRevision')::integer then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.meal_plan_json(cur))));
    end if;
  end if;

  -- The selection: a given list replaces it, null removes it, and a replace without the key keeps the stored one.
  if not p_plan ? 'plannedSlots' then
    v_slots := cur.planned_slots;
  elsif jsonb_typeof(p_plan->'plannedSlots') is distinct from 'null' then
    if jsonb_typeof(p_plan->'plannedSlots') is distinct from 'array'
       or jsonb_array_length(p_plan->'plannedSlots') = 0 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"plannedSlots","code":"required"}'));
    end if;
    v_slots := '[]'::jsonb;
    for v_pair in select value from jsonb_array_elements(p_plan->'plannedSlots') loop
      if jsonb_typeof(v_pair) is distinct from 'object' or coalesce(v_pair->>'weekday', '') !~ '^[1-7]$'
         or coalesce(v_pair->>'mealSlotId', '') !~* v_uuid then
        return private.op_finish(p_operation_id, private.err('invalid', '{"field":"plannedSlots","code":"invalid"}'));
      end if;
      perform 1 from public.food_meal_slots
        where id = (v_pair->>'mealSlotId')::uuid and client_id = auth.uid() for share;
      v_missing := not found;
      v_pair := jsonb_build_object('weekday', (v_pair->>'weekday')::integer,
        'mealSlotId', (v_pair->>'mealSlotId')::uuid);
      -- A stored pair whose slot was deleted since may be sent back as it was read.
      if v_missing and not coalesce(cur.planned_slots @> jsonb_build_array(v_pair), false) then
        return private.op_finish(p_operation_id, private.err('not_found'));
      end if;
      if v_slots @> jsonb_build_array(v_pair) then
        return private.op_finish(p_operation_id, private.err('invalid', '{"field":"plannedSlots","code":"duplicate"}'));
      end if;
      v_slots := v_slots || jsonb_build_array(v_pair);
    end loop;
  end if;

  for v_item in select value from jsonb_array_elements(p_plan->'items') loop
    v_pos := v_pos + 1;
    v_field := null;
    if jsonb_typeof(v_item) is distinct from 'object' then
      v_field := 'items'; v_code := 'required';
    elsif coalesce(v_item->>'weekday', '') !~ '^[1-7]$' then
      v_field := 'weekday'; v_code := 'invalid';
    elsif coalesce(v_item->>'mealSlotId', '') !~* v_uuid then
      v_field := 'mealSlotId'; v_code := 'invalid';
    elsif num_nonnulls(v_item->>'recipeId', v_item->>'foodId') <> 1 then
      v_field := 'reference'; v_code := 'one_of';
    elsif coalesce(v_item->>'recipeId', v_item->>'foodId') !~* v_uuid then
      v_field := 'reference'; v_code := 'invalid';
    elsif coalesce(v_item->>'portion', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
      v_field := 'portion'; v_code := 'positive';
    elsif (v_item->>'portion')::numeric <= 0 then
      v_field := 'portion'; v_code := 'positive';
    end if;
    if v_field is not null then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_field, 'code', v_code, 'line', v_pos)));
    end if;
    -- The referenced rows are locked, so none is deleted or changes basis before the items are written.
    perform 1 from public.food_meal_slots
      where id = (v_item->>'mealSlotId')::uuid and client_id = auth.uid() for share;
    v_found := found;
    if v_item->>'recipeId' is not null then
      perform 1 from public.food_recipes
        where id = (v_item->>'recipeId')::uuid and client_id = auth.uid() for share;
    else
      perform 1 from public.food_personal_foods
        where id = (v_item->>'foodId')::uuid and client_id = auth.uid() and deleted_at is null for share;
    end if;
    if not (v_found and found) then
      return private.op_finish(p_operation_id, private.err('not_found', jsonb_build_object('line', v_pos)));
    end if;
    if v_slots is not null and not v_slots @> jsonb_build_array(jsonb_build_object(
        'weekday', (v_item->>'weekday')::integer, 'mealSlotId', (v_item->>'mealSlotId')::uuid)) then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'mealSlotId', 'code', 'not_planned', 'line', v_pos)));
    end if;
  end loop;

  if p_plan ? 'planId' then
    delete from public.food_meal_plan_items where plan_id = cur.id;
    update public.food_meal_plans set week_start = v_week, planned_slots = v_slots, updated_at = now(),
      revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    insert into public.food_meal_plans (client_id, week_start, source, planned_slots, created_operation_id)
    values (auth.uid(), v_week, coalesce(p_plan->>'source', 'self'), v_slots, p_operation_id)
    returning * into cur;
  end if;

  insert into public.food_meal_plan_items (plan_id, client_id, position, weekday, meal_slot_id, recipe_id, food_id,
    portion)
  select cur.id, auth.uid(), t.ord::integer, (t.item->>'weekday')::integer, (t.item->>'mealSlotId')::uuid,
    (t.item->>'recipeId')::uuid, (t.item->>'foodId')::uuid, trim_scale((t.item->>'portion')::numeric)
    from jsonb_array_elements(p_plan->'items') with ordinality as t(item, ord);

  return private.op_finish(p_operation_id, private.ok(private.meal_plan_json(cur)));
end $$;
