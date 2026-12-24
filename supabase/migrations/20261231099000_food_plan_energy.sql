-- One source for the energy of a planned meal (ADR-052 option A, accepted by the owner 2026-12-24; Question 130: a
-- derived value comes from a SQL view, never from the device; F-112 Plan review). Forward-only (QG-10): two views and
-- food_add_plan_day_to_diary as in 20261231098800, which now reads the recipe values from the first view, so the
-- review screen, the diary entry and a recipe logged by grams use one rule.

-- One row per recipe of the caller that has values: lines per 100 g, one energy unit (BR-003). A macro one line lacks is
-- null (unknown, never zero). Per 100 g of cooked food: the batch total over the batch weight, rounded to 12 decimals,
-- the precision an entry accepts.
create view public.food_recipe_per_100g with (security_invoker = true) as
  select r.id as recipe_id, r.client_id, t.energy_unit,
    trim_scale(round(t.energy / r.batch_weight_grams, 12)) as energy_per_100g,
    trim_scale(round(t.protein / r.batch_weight_grams, 12)) as protein_per_100g,
    trim_scale(round(t.fat / r.batch_weight_grams, 12)) as fat_per_100g,
    trim_scale(round(t.carbohydrate / r.batch_weight_grams, 12)) as carbohydrate_per_100g
  from public.food_recipes r
  cross join lateral (
    select count(*) > 0 and bool_and(p.basis = 'per_100_g') and count(distinct p.energy_unit) = 1 as usable,
        min(p.energy_unit) as energy_unit, sum(p.energy_value * g.grams) as energy,
        case when count(p.protein_per_basis) = count(*) then sum(p.protein_per_basis * g.grams) end as protein,
        case when count(p.fat_per_basis) = count(*) then sum(p.fat_per_basis * g.grams) end as fat,
        case when count(p.carbohydrate_per_basis) = count(*)
          then sum(p.carbohydrate_per_basis * g.grams) end as carbohydrate
      from public.food_recipe_ingredients g
      join public.food_personal_foods p on p.id = g.food_id
     where g.recipe_id = r.id) t
  where r.client_id = (select auth.uid()) and t.usable;
grant select on public.food_recipe_per_100g to authenticated;

-- One row per item of the caller's plans: the energy of the planned amount, unrounded, by the entry rule (per-100 value
-- x amount x 0.01, BR-001). Null when the food was deleted or the recipe has no values.
create view public.food_plan_item_energy with (security_invoker = true) as
  select i.id as item_id, i.plan_id, i.client_id,
    trim_scale(coalesce(f.energy_value, r.energy_per_100g) * i.portion * 0.01) as energy_value,
    coalesce(f.energy_unit, r.energy_unit) as energy_unit
  from public.food_meal_plan_items i
  left join public.food_personal_foods f on f.id = i.food_id and f.deleted_at is null
  left join public.food_recipe_per_100g r on r.recipe_id = i.recipe_id
  where i.client_id = (select auth.uid());
grant select on public.food_plan_item_energy to authenticated;

create or replace function public.food_add_plan_day_to_diary(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_result jsonb; v_weekday integer; v_date date; v_zone text; cur public.food_meal_plans;
  i public.food_meal_plan_items; f public.food_personal_foods; rc public.food_recipes; t record;
  v_entry jsonb; v_check record; v_day jsonb := '[]'::jsonb; v_line record; v_id uuid;
  v_ids uuid[] := '{}';
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_no_values constant jsonb := '{"field":"reference","code":"no_values"}';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_add_plan_day_to_diary', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'planId', '') !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"planId","code":"invalid"}'));
  end if;
  if coalesce(p_input->>'weekday', '') !~ '^[1-7]$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekday","code":"invalid"}'));
  end if;
  v_weekday := (p_input->>'weekday')::integer;
  v_zone := p_input->>'entryZone';
  if not private.valid_zone(v_zone) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  -- The plan is held against a save while its day is read.
  select * into cur from public.food_meal_plans
   where id = (p_input->>'planId')::uuid and client_id = auth.uid() for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  v_date := cur.week_start + (v_weekday - 1);

  -- First pass: every item is turned into entry values and checked; nothing is written yet.
  for i in select * from public.food_meal_plan_items
            where plan_id = cur.id and weekday = v_weekday order by position loop
    if i.food_id is not null then
      select * into f from public.food_personal_foods where id = i.food_id and client_id = auth.uid() for share;
      if not found or f.deleted_at is not null then
        return private.op_finish(p_operation_id,
          private.err('invalid', v_no_values || jsonb_build_object('line', i.position)));
      end if;
      v_entry := jsonb_build_object('foodName', f.name, 'basis', f.basis, 'energyUnit', f.energy_unit,
        'labelEnergyValue', f.energy_value::text, 'proteinPerBasis', f.protein_per_basis::text,
        'fatPerBasis', f.fat_per_basis::text, 'carbohydratePerBasis', f.carbohydrate_per_basis::text);
    else
      select * into rc from public.food_recipes where id = i.recipe_id and client_id = auth.uid() for share;
      perform 1 from public.food_personal_foods p
        where p.id in (select g.food_id from public.food_recipe_ingredients g where g.recipe_id = i.recipe_id)
        for share;
      select * into t from public.food_recipe_per_100g n where n.recipe_id = i.recipe_id;
      if not found then
        return private.op_finish(p_operation_id,
          private.err('invalid', v_no_values || jsonb_build_object('line', i.position)));
      end if;
      v_entry := jsonb_build_object('foodName', rc.name, 'basis', 'per_100_g', 'energyUnit', t.energy_unit,
        'labelEnergyValue', t.energy_per_100g::text, 'proteinPerBasis', t.protein_per_100g::text,
        'fatPerBasis', t.fat_per_100g::text, 'carbohydratePerBasis', t.carbohydrate_per_100g::text);
    end if;
    v_entry := v_entry || jsonb_build_object('portionQuantity', i.portion::text, 'journalDate', v_date);
    select * into v_check from private.food_validate(v_entry, 'copy');
    if v_check.o_error is not null then
      return private.op_finish(p_operation_id,
        jsonb_set(v_check.o_error, '{error,line}', to_jsonb(i.position)));
    end if;
    v_day := v_day || jsonb_build_array(v_entry || jsonb_build_object('itemId', i.id, 'mealSlotId', i.meal_slot_id,
      'energyValue', v_check.o_energy::text, 'personalFoodId', i.food_id, 'recipeId', i.recipe_id));
  end loop;
  if jsonb_array_length(v_day) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekday","code":"no_items"}'));
  end if;

  for v_line in select value as e from jsonb_array_elements(v_day) with ordinality order by ordinality loop
    insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
      preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
      carbohydrate_per_basis, whole_portion_confirmed, journal_date, entry_zone, created_operation_id,
      personal_food_id, recipe_id)
    values (auth.uid(), 'copy', v_line.e->>'foodName', trim_scale((v_line.e->>'labelEnergyValue')::numeric),
      v_line.e->>'energyUnit', v_line.e->>'basis', 'not_stated',
      trim_scale((v_line.e->>'portionQuantity')::numeric),
      case v_line.e->>'basis' when 'per_100_g' then 'g' else 'mL' end,
      trim_scale((v_line.e->>'energyValue')::numeric), (v_line.e->>'proteinPerBasis')::numeric,
      (v_line.e->>'fatPerBasis')::numeric, (v_line.e->>'carbohydratePerBasis')::numeric, false, v_date, v_zone,
      md5(p_operation_id::text || ':' || (v_line.e->>'itemId'))::uuid, (v_line.e->>'personalFoodId')::uuid,
      (v_line.e->>'recipeId')::uuid)
    returning id into v_id;
    if v_line.e->>'mealSlotId' is not null then
      insert into public.food_entry_details (entry_id, client_id, meal_slot_id)
      values (v_id, auth.uid(), (v_line.e->>'mealSlotId')::uuid);
    end if;
    v_ids := array_append(v_ids, v_id);
    perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
      'client_id', auth.uid(), 'entry_id', v_id), '{"route":"copy"}'::jsonb);
  end loop;

  select private.ok(jsonb_build_object('entries',
           jsonb_agg(private.food_entry_json(e) order by array_position(v_ids, e.id))))
    into v_result from public.food_entries e where e.id = any (v_ids);
  return private.op_finish(p_operation_id, v_result);
end $$;
