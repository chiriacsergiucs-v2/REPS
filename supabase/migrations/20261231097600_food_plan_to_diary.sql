-- food_add_plan_day_to_diary (Task 170, PT-231; F-109 User-built weekly meal plan with drafts; C-FO-85). Sources:
-- ADR-034 decisions 2 and 10 (the plan is a food entity), ADR-036 (meal slot of an entry), ADR-010 (idempotent
-- commands), ADR-012 (errors are values), ADR-044 (health consent: `op_begin` refuses a `food_` command without it).
-- Forward-only and additive (QG-10): one command; no table, column or entry field is added, and nothing is logged
-- without the call.
--
-- p_input = { planId, weekday (1 = Monday), entryZone }. One `copy` entry per item of that day, in item order, on the
-- date of that day (`week_start + weekday - 1`) and in the item's meal slot, from the values the recipe or food has at
-- the time of the call. A food item is its food's values per 100 g or mL at the planned amount. A recipe item is an
-- entry per 100 g of cooked food (the batch total over the batch weight) at the planned grams; a macro one ingredient
-- lacks stays empty. The entry's energy follows the table's rule (per-100 value x grams x 0.01, BR-001), so a batch
-- weight that does not divide evenly leaves it off by less than 1e-12, the precision of the numeric quotient.
-- An item with no usable values (a deleted food; a recipe without lines, with a line not per 100 g or with mixed energy
-- units) or one the entry rules refuse stops the whole day: the typed error names the item's 1-based `line` and nothing
-- is written. The same operation id returns the first result; a new id adds the day again.

create function public.food_add_plan_day_to_diary(p_operation_id uuid, p_input jsonb)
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
      -- Batch totals times 100 (value per 100 g x grams), so each value is divided by the batch weight only once.
      select count(*) > 0 and bool_and(p.basis = 'per_100_g') and count(distinct p.energy_unit) = 1 as usable,
          min(p.energy_unit) as energy_unit, sum(p.energy_value * g.grams) as energy,
          case when count(p.protein_per_basis) = count(*) then sum(p.protein_per_basis * g.grams) end as protein,
          case when count(p.fat_per_basis) = count(*) then sum(p.fat_per_basis * g.grams) end as fat,
          case when count(p.carbohydrate_per_basis) = count(*)
            then sum(p.carbohydrate_per_basis * g.grams) end as carbohydrate
        into t
        from public.food_recipe_ingredients g
        join public.food_personal_foods p on p.id = g.food_id
       where g.recipe_id = i.recipe_id;
      if not coalesce(t.usable, false) then
        return private.op_finish(p_operation_id,
          private.err('invalid', v_no_values || jsonb_build_object('line', i.position)));
      end if;
      -- Rounded to 12 decimals: a tiny quotient has more decimals than an entry accepts (20).
      v_entry := jsonb_build_object('foodName', rc.name, 'basis', 'per_100_g', 'energyUnit', t.energy_unit,
        'labelEnergyValue', trim_scale(round(t.energy / rc.batch_weight_grams, 12))::text,
        'proteinPerBasis', trim_scale(round(t.protein / rc.batch_weight_grams, 12))::text,
        'fatPerBasis', trim_scale(round(t.fat / rc.batch_weight_grams, 12))::text,
        'carbohydratePerBasis', trim_scale(round(t.carbohydrate / rc.batch_weight_grams, 12))::text);
    end if;
    v_entry := v_entry || jsonb_build_object('portionQuantity', i.portion::text, 'journalDate', v_date);
    select * into v_check from private.food_validate(v_entry, 'copy');
    if v_check.o_error is not null then
      return private.op_finish(p_operation_id,
        jsonb_set(v_check.o_error, '{error,line}', to_jsonb(i.position)));
    end if;
    v_day := v_day || jsonb_build_array(v_entry || jsonb_build_object('itemId', i.id, 'mealSlotId', i.meal_slot_id,
      'energyValue', v_check.o_energy::text));
  end loop;
  if jsonb_array_length(v_day) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekday","code":"no_items"}'));
  end if;

  for v_line in select value as e from jsonb_array_elements(v_day) with ordinality order by ordinality loop
    insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
      preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
      carbohydrate_per_basis, whole_portion_confirmed, journal_date, entry_zone, created_operation_id)
    values (auth.uid(), 'copy', v_line.e->>'foodName', trim_scale((v_line.e->>'labelEnergyValue')::numeric),
      v_line.e->>'energyUnit', v_line.e->>'basis', 'not_stated',
      trim_scale((v_line.e->>'portionQuantity')::numeric),
      case v_line.e->>'basis' when 'per_100_g' then 'g' else 'mL' end,
      trim_scale((v_line.e->>'energyValue')::numeric), (v_line.e->>'proteinPerBasis')::numeric,
      (v_line.e->>'fatPerBasis')::numeric, (v_line.e->>'carbohydratePerBasis')::numeric, false, v_date, v_zone,
      md5(p_operation_id::text || ':' || (v_line.e->>'itemId'))::uuid)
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

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_add_plan_day_to_diary(uuid, jsonb) to authenticated;
