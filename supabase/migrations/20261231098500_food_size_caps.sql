-- At most 100 weekly plan items, planned slots, recipe lines and lines of one grocery list (audit N52, owner decision
-- 2026-12-24). Each refusal is a typed value, `too_many`, on `items`, `plannedSlots`, `ingredients` or `add` (`items`
-- for a build), and stores nothing. No stored row is deleted: a plan, recipe or list already over the bound stays and
-- may be saved as long as it does not grow. The functions are otherwise as in 20261231098400 (saveMealPlan),
-- 20261231097350 (saveRecipe), 20261231098000 (saveGroceryList) and 20261231098200 (buildGroceryList). Forward-only
-- (QG-10): no table or column changes; `create or replace` keeps the grants.
create or replace function public.food_save_plan(p_operation_id uuid, p_plan jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_missing boolean;
  v_prior jsonb; v_item jsonb; v_pos integer := 0; v_week date; v_field text; v_code text; v_found boolean;
  cur public.food_meal_plans; v_slots jsonb; v_pair jsonb; v_offset integer;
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
  -- A create needs a line; a replace may send none, which removes every unlocked item.
  if jsonb_typeof(p_plan->'items') is distinct from 'array'
     or (jsonb_array_length(p_plan->'items') = 0 and not p_plan ? 'planId') then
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

  -- At most 100 items and 100 planned slots (audit N52). A plan saved before the bound may still be saved as long as it
  -- does not grow, so nothing stored is cut.
  if (select count(*) from public.food_meal_plan_items i where i.plan_id = cur.id and i.locked)
       + jsonb_array_length(p_plan->'items')
     > greatest(100, (select count(*) from public.food_meal_plan_items i where i.plan_id = cur.id)) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"items","code":"too_many"}'));
  end if;
  if jsonb_typeof(p_plan->'plannedSlots') = 'array' and jsonb_array_length(p_plan->'plannedSlots')
     > greatest(100, coalesce(jsonb_array_length(cur.planned_slots), 0)) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"plannedSlots","code":"too_many"}'));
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

  -- A locked item stays, so a selection that leaves its slot out is refused. One whose slot was deleted names none.
  if v_slots is not null and exists (select 1 from public.food_meal_plan_items i
      where i.plan_id = cur.id and i.locked and i.meal_slot_id is not null and not v_slots @> jsonb_build_array(
        jsonb_build_object('weekday', i.weekday, 'mealSlotId', i.meal_slot_id))) then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"mealSlotId","code":"not_planned"}'));
  end if;

  if p_plan ? 'planId' then
    delete from public.food_meal_plan_items where plan_id = cur.id and not locked;
    update public.food_meal_plans set week_start = v_week, planned_slots = v_slots, updated_at = now(),
      revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    insert into public.food_meal_plans (client_id, week_start, source, planned_slots, created_operation_id)
    values (auth.uid(), v_week, coalesce(p_plan->>'source', 'self'), v_slots, p_operation_id)
    returning * into cur;
  end if;

  -- Only locked items are left. They move past every position the save can give, so none collides while renumbering.
  select coalesce(max(position), 0) + jsonb_array_length(p_plan->'items') into v_offset
    from public.food_meal_plan_items where plan_id = cur.id;
  update public.food_meal_plan_items set position = position + v_offset where plan_id = cur.id;

  -- Every sent line is a new item: a caller sends only unlocked and new meals, so a line equal to a locked item is a
  -- further serving. A locked item keeps its place; the sent lines fill the other places in their order.
  with kept as (
    select i.id, i.position - v_offset as old_position from public.food_meal_plan_items i where i.plan_id = cur.id
  ), free as (
    select g.p, row_number() over (order by g.p) as ord
      from generate_series(1, v_offset) as g(p)
     where not exists (select 1 from kept where kept.old_position = g.p)
  ), sent as (
    select free.p as slot, e.item
      from jsonb_array_elements(p_plan->'items') with ordinality as e(item, ord) join free on free.ord = e.ord
  ), placed as (
    select merged.id, merged.item, row_number() over (order by merged.slot) as position
      from (select kept.id, null::jsonb as item, kept.old_position as slot from kept
            union all select null::uuid, sent.item, sent.slot from sent) merged
  ), moved as (
    update public.food_meal_plan_items i set position = placed.position from placed where i.id = placed.id
  )
  insert into public.food_meal_plan_items (plan_id, client_id, position, weekday, meal_slot_id, recipe_id, food_id,
    portion)
  select cur.id, auth.uid(), placed.position, (placed.item->>'weekday')::integer, (placed.item->>'mealSlotId')::uuid,
    (placed.item->>'recipeId')::uuid, (placed.item->>'foodId')::uuid, trim_scale((placed.item->>'portion')::numeric)
    from placed where placed.id is null;

  return private.op_finish(p_operation_id, private.ok(private.meal_plan_json(cur)));
end $$;

create or replace function public.food_save_recipe(p_operation_id uuid, p_recipe jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_line jsonb; v_pos integer := 0; v_basis text; v_unit text; v_first_unit text; cur public.food_recipes; v_result jsonb;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_recipe', coalesce(p_recipe, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(coalesce(p_recipe->>'name', ''));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then                                                            -- typed_bounds convention
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}'));
  end if;
  if coalesce(p_recipe->>'batchWeightGrams', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$'
     or (p_recipe->>'batchWeightGrams')::numeric <= 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"batchWeightGrams","code":"positive"}'));
  end if;
  if p_recipe ? 'sourceUrl' and jsonb_typeof(p_recipe->'sourceUrl') <> 'null' then             -- Task 279
    if char_length(p_recipe->>'sourceUrl') > 2000 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sourceUrl","code":"too_long"}'));
    end if;
    if jsonb_typeof(p_recipe->'sourceUrl') <> 'string' or not private.valid_source_url(p_recipe->>'sourceUrl') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sourceUrl","code":"invalid"}'));
    end if;
  end if;
  if p_recipe ? 'cookMinutes' and jsonb_typeof(p_recipe->'cookMinutes') <> 'null'              -- Task 324
     and p_recipe->>'cookMinutes' !~ '^[0-9]{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"cookMinutes","code":"invalid"}'));
  end if;
  if p_recipe ? 'costLevel' and jsonb_typeof(p_recipe->'costLevel') <> 'null'
     and p_recipe->>'costLevel' not in ('cheap', 'medium', 'expensive') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"costLevel","code":"invalid"}'));
  end if;
  if p_recipe ? 'portions' and jsonb_typeof(p_recipe->'portions') <> 'null'                   -- Task 180
     and p_recipe->>'portions' !~ '^[1-9][0-9]{0,8}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"portions","code":"positive"}'));
  end if;
  if jsonb_typeof(p_recipe->'ingredients') is distinct from 'array' or jsonb_array_length(p_recipe->'ingredients') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"ingredients","code":"required"}'));
  end if;

  -- At most 100 lines (audit N52). A recipe saved before the bound may still be saved as long as it does not grow.
  if jsonb_array_length(p_recipe->'ingredients') > greatest(100, (select count(*) from public.food_recipe_ingredients g
       where g.client_id = auth.uid() and g.recipe_id::text = lower(p_recipe->>'recipeId'))) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"ingredients","code":"too_many"}'));
  end if;

  for v_line in select value from jsonb_array_elements(p_recipe->'ingredients') loop
    v_pos := v_pos + 1;
    if jsonb_typeof(v_line) is distinct from 'object' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'ingredients', 'code', 'required', 'line', v_pos)));
    end if;
    if coalesce(v_line->>'foodId', '') !~* v_uuid then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'foodId', 'code', 'invalid', 'line', v_pos)));
    end if;
    if coalesce(v_line->>'grams', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' or (v_line->>'grams')::numeric <= 0 then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'grams', 'code', 'positive', 'line', v_pos)));
    end if;
    -- `for share` holds the food until commit, so its basis and unit cannot change between this check and the insert.
    select basis, energy_unit into v_basis, v_unit from public.food_personal_foods
     where id = (v_line->>'foodId')::uuid and client_id = auth.uid() and deleted_at is null for share;
    if not found then
      return private.op_finish(p_operation_id, private.err('not_found', jsonb_build_object('line', v_pos)));
    end if;
    if v_basis <> 'per_100_g' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'foodId', 'code', 'mass_only', 'line', v_pos)));
    end if;
    v_first_unit := coalesce(v_first_unit, v_unit);
    if v_unit <> v_first_unit then                                                              -- BR-003
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'energyUnit', 'code', 'mismatch', 'line', v_pos)));
    end if;
  end loop;

  if p_recipe ? 'recipeId' then
    if coalesce(p_recipe->>'recipeId', '') !~* v_uuid then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"recipeId","code":"invalid"}'));
    end if;
    if p_recipe->>'baseRevision' is null or p_recipe->>'baseRevision' !~ '^\d{1,9}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
    end if;
    select * into cur from public.food_recipes
     where id = (p_recipe->>'recipeId')::uuid and client_id = auth.uid() for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision <> (p_recipe->>'baseRevision')::integer then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.recipe_json(cur))));
    end if;
    delete from public.food_recipe_ingredients where recipe_id = cur.id;
    update public.food_recipes set name = v_name, batch_weight_grams = trim_scale((p_recipe->>'batchWeightGrams')::numeric),
      source_url = case when p_recipe ? 'sourceUrl' then p_recipe->>'sourceUrl' else source_url end,
      cook_minutes = case when p_recipe ? 'cookMinutes' then (p_recipe->>'cookMinutes')::integer else cook_minutes end,
      cost_level = case when p_recipe ? 'costLevel' then p_recipe->>'costLevel' else cost_level end,
      portions = case when p_recipe ? 'portions' then (p_recipe->>'portions')::integer else portions end,
      updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    if not private.valid_zone(p_recipe->>'entryZone') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
    end if;
    insert into public.food_recipes (client_id, name, batch_weight_grams, source_url, cook_minutes, cost_level,
      portions,      entry_zone, entry_date, created_operation_id)
    values (auth.uid(), v_name, trim_scale((p_recipe->>'batchWeightGrams')::numeric), p_recipe->>'sourceUrl',
      (p_recipe->>'cookMinutes')::integer, p_recipe->>'costLevel', (p_recipe->>'portions')::integer,
      p_recipe->>'entryZone', (now() at time zone (p_recipe->>'entryZone'))::date,              -- ADR-043 decision 2
      p_operation_id)
    returning * into cur;
  end if;

  v_pos := 0;
  for v_line in select value from jsonb_array_elements(p_recipe->'ingredients') loop
    v_pos := v_pos + 1;
    insert into public.food_recipe_ingredients (recipe_id, client_id, food_id, position, grams)
    values (cur.id, auth.uid(), (v_line->>'foodId')::uuid, v_pos, trim_scale((v_line->>'grams')::numeric));
  end loop;

  v_result := private.ok(private.recipe_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_save_grocery_list(p_operation_id uuid, p_list jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_add jsonb; v_remove jsonb; v_item jsonb; v_pos integer := 0; v_field text; v_code text;
  v_last integer; v_removed integer; v_count integer; cur public.food_grocery_lists;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_grocery_list', coalesce(p_list, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_add := coalesce(p_list->'add', '[]'::jsonb);
  v_remove := coalesce(p_list->'removeIds', '[]'::jsonb);
  if jsonb_typeof(v_add) <> 'array' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"add","code":"invalid"}'));
  end if;
  if jsonb_typeof(v_remove) <> 'array' or exists (select 1 from jsonb_array_elements(v_remove) r
      where jsonb_typeof(r) <> 'string' or r #>> '{}' !~* v_uuid) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"removeIds","code":"invalid"}'));
  end if;
  if jsonb_array_length(v_add) = 0 and jsonb_array_length(v_remove) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"add","code":"required"}'));
  end if;

  for v_item in select value from jsonb_array_elements(v_add) loop
    v_pos := v_pos + 1;
    v_field := null;
    if jsonb_typeof(v_item) is distinct from 'object' then
      v_field := 'add'; v_code := 'required';
    elsif btrim(coalesce(v_item->>'label', '')) = '' then
      v_field := 'label'; v_code := 'required';
    elsif char_length(btrim(v_item->>'label')) > 2000 then
      v_field := 'label'; v_code := 'too_long';
    elsif coalesce(v_item->>'quantity', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
      v_field := 'quantity'; v_code := 'positive';
    elsif (v_item->>'quantity')::numeric <= 0 then
      v_field := 'quantity'; v_code := 'positive';
    elsif coalesce(v_item->>'unit', '') not in ('g', 'kg', 'ml', 'l', 'piece', 'serving') then
      v_field := 'unit'; v_code := 'required';
    elsif v_item->>'recipeId' is not null and v_item->>'recipeId' !~* v_uuid then
      v_field := 'recipeId'; v_code := 'invalid';
    end if;
    if v_field is not null then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_field, 'code', v_code, 'line', v_pos)));
    end if;
    if v_item->>'recipeId' is not null and not exists (select 1 from public.food_recipes
         where id = (v_item->>'recipeId')::uuid and client_id = auth.uid()) then
      return private.op_finish(p_operation_id, private.err('not_found', jsonb_build_object('line', v_pos)));
    end if;
  end loop;

  -- Removing from a list that does not exist is the typed missing list.
  if jsonb_array_length(v_add) = 0
     and not exists (select 1 from public.food_grocery_lists where client_id = auth.uid()) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  -- At most 100 lines (audit N52). A longer list saved before the bound may lose lines and keep its length, never
  -- grow. Over the bound the block is rolled back, so nothing is stored.
  begin
    cur := private.grocery_list_for_write(p_operation_id);

    select count(*) into v_count from public.food_grocery_items where list_id = cur.id;
    delete from public.food_grocery_items i
     where i.list_id = cur.id and i.id in (select (r #>> '{}')::uuid from jsonb_array_elements(v_remove) r);
    get diagnostics v_removed = row_count;
    select coalesce(max(position), 0) into v_last from public.food_grocery_items where list_id = cur.id;
    insert into public.food_grocery_items (list_id, client_id, position, label, quantity, unit, source_recipe_id)
    select cur.id, auth.uid(), v_last + t.ord::integer, btrim(t.item->>'label'),
      trim_scale((t.item->>'quantity')::numeric), t.item->>'unit', (t.item->>'recipeId')::uuid
      from jsonb_array_elements(v_add) with ordinality as t(item, ord);
    if jsonb_array_length(v_add) > 0
       and (select count(*) from public.food_grocery_items where list_id = cur.id) > greatest(100, v_count) then
      raise exception using errcode = 'P0N52';
    end if;
  exception when sqlstate 'P0N52' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"add","code":"too_many"}'));
  end;

  if v_removed > 0 or jsonb_array_length(v_add) > 0 then
    update public.food_grocery_lists set updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.grocery_list_json(cur)));
end $$;

create or replace function public.food_build_grocery_list(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_recipes jsonb; v_from date; v_to date; v_field text; v_text text; v_plan uuid;
  cur public.food_grocery_lists; v_lines integer;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_build_grocery_list', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_recipes := coalesce(p_input->'recipeIds', '[]'::jsonb);
  if jsonb_typeof(v_recipes) <> 'array' or exists (select 1 from jsonb_array_elements(v_recipes) r
      where jsonb_typeof(r) <> 'string' or r #>> '{}' !~* v_uuid)
     or (select count(*) <> count(distinct lower(r #>> '{}')) from jsonb_array_elements(v_recipes) r) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"recipeIds","code":"invalid"}'));
  end if;
  -- A range is both ends or neither.
  if p_input->>'from' is not null or p_input->>'to' is not null then
    foreach v_field in array array['from', 'to'] loop
      v_text := coalesce(p_input->>v_field, '');
      begin
        if v_text !~ '^\d{4}-\d{2}-\d{2}$' then v_text := null; end if;
        if v_field = 'from' then v_from := v_text::date; else v_to := v_text::date; end if;
      exception when datetime_field_overflow or invalid_datetime_format then
        v_text := null;
      end;
      if v_text is null then
        return private.op_finish(p_operation_id,
          private.err('invalid', jsonb_build_object('field', v_field, 'code', 'required')));
      end if;
    end loop;
    if v_to < v_from then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"to","code":"before_from"}'));
    end if;
  end if;
  if p_input->>'planId' is not null and p_input->>'planId' !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"planId","code":"invalid"}'));
  end if;
  v_plan := (p_input->>'planId')::uuid;
  if (select count(*) from public.food_recipes where client_id = auth.uid()
        and id in (select (r #>> '{}')::uuid from jsonb_array_elements(v_recipes) r))
     <> jsonb_array_length(v_recipes)
     or (v_plan is not null
       and not exists (select 1 from public.food_meal_plans where id = v_plan and client_id = auth.uid())) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;

  -- A build over 100 lines stores nothing, not even the empty list (audit N52): the block is rolled back.
  begin
    cur := private.grocery_list_for_write(p_operation_id);
    if exists (select 1 from public.food_grocery_items where list_id = cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"list","code":"not_empty"}'));
    end if;

    insert into public.food_grocery_items (list_id, client_id, position, label, quantity, unit, source_recipe_id)
    select cur.id, auth.uid(),
      (row_number() over (order by lower(m.label), m.unit, m.food_key))::integer,
      m.label, m.quantity, m.unit, m.recipe_id
      from (
        select s.food_key, s.unit, min(s.label) as label,
          greatest(round(sum(s.quantity), 12), 0.000000000001) as quantity,
          case when count(*) = count(s.recipe_id) and min(s.recipe_id::text) = max(s.recipe_id::text)
            then min(s.recipe_id::text)::uuid end as recipe_id
          from (
            select g.food_id as food_key, btrim(p.name) as label, 'g' as unit, g.grams as quantity, g.recipe_id
              from public.food_recipe_ingredients g
              join public.food_personal_foods p on p.id = g.food_id and p.client_id = g.client_id
             where g.client_id = auth.uid()
               and g.recipe_id in (select (r #>> '{}')::uuid from jsonb_array_elements(v_recipes) r)
            union all
            select coalesce(e.catalog_product_id, e.id), nullif(btrim(e.food_name), ''),
              case e.portion_measure when 'mL' then 'ml' else e.portion_measure end, e.portion_quantity, null::uuid
              from public.food_entries e
             where e.client_id = auth.uid() and e.deleted_at is null and e.portion_quantity is not null
               and e.journal_date between v_from and v_to
            union all
            select g.food_id, btrim(p.name), 'g', g.grams * i.portion / r.batch_weight_grams, g.recipe_id
              from public.food_meal_plan_items i
              join public.food_recipes r on r.id = i.recipe_id and r.client_id = i.client_id
              join public.food_recipe_ingredients g on g.recipe_id = r.id and g.client_id = i.client_id
              join public.food_personal_foods p on p.id = g.food_id and p.client_id = i.client_id
             where i.plan_id = v_plan and i.client_id = auth.uid()
            union all
            select p.id, btrim(p.name), case p.basis when 'per_100_ml' then 'ml' else 'g' end, i.portion, null::uuid
              from public.food_meal_plan_items i
              join public.food_personal_foods p on p.id = i.food_id and p.client_id = i.client_id
             where i.plan_id = v_plan and i.client_id = auth.uid()
          ) s
         group by s.food_key, s.unit
      ) m;
    get diagnostics v_lines = row_count;
    if v_lines > 100 then raise exception using errcode = 'P0N52'; end if;
  exception when sqlstate 'P0N52' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"items","code":"too_many"}'));
  end;

  if v_lines > 0 then
    update public.food_grocery_lists set updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.grocery_list_json(cur)));
end $$;
