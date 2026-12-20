-- Typed `invalid` instead of a raw cast error in three food commands (Task 801; issue ledger S20; QG-15, ADR-012).
-- Sources: 20261222010100_food_saved_meals.sql (food_save_saved_meal), 20261231080100 (food_save_routine_item, the
-- latest body) and 20261231030200_food_personal_code.sql (food_save_personal_food). A malformed `mealId`, `itemId` or
-- `foodId`, a non-integer `baseRevision` or a non-boolean `active` raised SQLSTATE 22P02, which also rolled back the
-- operation receipt. Each is now checked before its cast with the guards the strength commands use (the uuid pattern of
-- 20261222040100, matched case-insensitively as the uuid cast accepts both cases, and the `^\d{1,9}$` revision pattern
-- food_save_personal_food already used): a bad id is `invalid` field <id> code `invalid`, a bad revision is `invalid`
-- field `baseRevision` code `required` (as food_save_personal_food answers), a bad flag is `invalid` field `active` code
-- `invalid`. Forward-only: each function is replaced with the same signature, security mode, search_path and grant
-- (kept by `create or replace`); every other path is unchanged.

create or replace function public.food_save_saved_meal(p_operation_id uuid, p_meal jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_line jsonb; v_pos integer := 0; v_id uuid; v_name text; cur public.food_saved_meals;
  v_basis text; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_saved_meal', coalesce(p_meal, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(coalesce(p_meal->>'name', ''));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if jsonb_typeof(p_meal->'lines') is distinct from 'array' or jsonb_array_length(p_meal->'lines') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"lines","code":"required"}'));
  end if;

  for v_line in select value from jsonb_array_elements(p_meal->'lines') loop
    v_pos := v_pos + 1;
    if jsonb_typeof(v_line) is distinct from 'object' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'lines', 'code', 'required', 'line', v_pos)));
    end if;
    select * into v_check from private.food_validate(v_line || '{"journalDate":"2000-01-01"}'::jsonb, 'manual');
    if v_check.o_error is not null then
      return private.op_finish(p_operation_id, jsonb_set(v_check.o_error, '{error,line}', to_jsonb(v_pos), true));
    end if;
  end loop;

  if p_meal ? 'mealId' then
    if coalesce(p_meal->>'mealId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"mealId","code":"invalid"}'));
    end if;
    if p_meal->>'baseRevision' is null or p_meal->>'baseRevision' !~ '^\d{1,9}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
    end if;
    select * into cur from public.food_saved_meals
     where id = (p_meal->>'mealId')::uuid and client_id = auth.uid() for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision <> (p_meal->>'baseRevision')::integer then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.saved_meal_json(cur))));
    end if;
    delete from public.food_saved_meal_lines where meal_id = cur.id;
    update public.food_saved_meals set name = v_name, updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    insert into public.food_saved_meals (client_id, name, created_operation_id)
    values (auth.uid(), v_name, p_operation_id) returning * into cur;
  end if;

  v_pos := 0;
  for v_line in select value from jsonb_array_elements(p_meal->'lines') loop
    v_pos := v_pos + 1;
    v_basis := v_line->>'basis';
    select * into v_check from private.food_validate(v_line || '{"journalDate":"2000-01-01"}'::jsonb, 'manual');
    insert into public.food_saved_meal_lines (meal_id, client_id, position, food_name, label_energy_value,
      energy_unit, basis, preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis,
      fat_per_basis, carbohydrate_per_basis, fibre_per_basis, sugars_per_basis, salt_per_basis,
      saturated_fat_per_basis, cholesterol_per_basis, sodium_per_basis)
    values (cur.id, auth.uid(), v_pos, nullif(btrim(v_line->>'foodName'), ''),
      trim_scale((v_line->>'labelEnergyValue')::numeric), v_line->>'energyUnit', v_basis,
      coalesce(v_line->>'preparationState', 'not_stated'), trim_scale((v_line->>'portionQuantity')::numeric),
      case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end,
      trim_scale(v_check.o_energy), (v_line->>'proteinPerBasis')::numeric, (v_line->>'fatPerBasis')::numeric,
      (v_line->>'carbohydratePerBasis')::numeric, (v_line->>'fibrePerBasis')::numeric,
      (v_line->>'sugarsPerBasis')::numeric, (v_line->>'saltPerBasis')::numeric,
      (v_line->>'saturatedFatPerBasis')::numeric, (v_line->>'cholesterolPerBasis')::numeric,
      (v_line->>'sodiumPerBasis')::numeric);
  end loop;

  v_result := private.ok(private.saved_meal_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_save_routine_item(p_operation_id uuid, p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_days smallint[]; v_basis text; cur public.food_routine_items; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_routine_item', coalesce(p_item, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_basis := p_item->>'basis';
  if v_basis is null or v_basis not in ('per_100_g', 'per_100_ml', 'per_serving') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"required"}'));
  end if;
  select * into v_check from private.food_validate(p_item || '{"journalDate":"2000-01-01"}'::jsonb, 'manual');
  if v_check.o_error is not null then return private.op_finish(p_operation_id, v_check.o_error); end if;

  if jsonb_typeof(p_item->'weekdays') is distinct from 'array' or jsonb_array_length(p_item->'weekdays') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekdays","code":"required"}'));
  end if;
  select array_agg(distinct d::smallint order by d::smallint) into v_days
    from jsonb_array_elements_text(p_item->'weekdays') as d where d ~ '^[1-7]$';
  if v_days is null or cardinality(v_days) <> jsonb_array_length(p_item->'weekdays') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekdays","code":"invalid"}'));
  end if;
  if p_item->>'active' is not null and jsonb_typeof(p_item->'active') is distinct from 'boolean' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"active","code":"invalid"}'));
  end if;

  if p_item ? 'itemId' then
    if coalesce(p_item->>'itemId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"itemId","code":"invalid"}'));
    end if;
    if p_item->>'baseRevision' is null or p_item->>'baseRevision' !~ '^\d{1,9}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
    end if;
    select * into cur from public.food_routine_items
     where id = (p_item->>'itemId')::uuid and client_id = auth.uid() for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision <> (p_item->>'baseRevision')::integer then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision)));
    end if;
    update public.food_routine_items set
      food_name = nullif(btrim(p_item->>'foodName'), ''),
      label_energy_value = trim_scale((p_item->>'labelEnergyValue')::numeric), energy_unit = p_item->>'energyUnit',
      basis = v_basis, preparation_state = coalesce(p_item->>'preparationState', 'not_stated'),
      portion_quantity = trim_scale((p_item->>'portionQuantity')::numeric),
      protein_per_basis = (p_item->>'proteinPerBasis')::numeric, fat_per_basis = (p_item->>'fatPerBasis')::numeric,
      carbohydrate_per_basis = (p_item->>'carbohydratePerBasis')::numeric, weekdays = v_days,
      active = coalesce((p_item->>'active')::boolean, true), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    insert into public.food_routine_items (client_id, food_name, label_energy_value, energy_unit, basis,
      preparation_state, portion_quantity, protein_per_basis, fat_per_basis, carbohydrate_per_basis, weekdays, active,
      created_operation_id)
    values (auth.uid(), nullif(btrim(p_item->>'foodName'), ''), trim_scale((p_item->>'labelEnergyValue')::numeric),
      p_item->>'energyUnit', v_basis, coalesce(p_item->>'preparationState', 'not_stated'),
      trim_scale((p_item->>'portionQuantity')::numeric), (p_item->>'proteinPerBasis')::numeric,
      (p_item->>'fatPerBasis')::numeric, (p_item->>'carbohydratePerBasis')::numeric, v_days,
      coalesce((p_item->>'active')::boolean, true),
      p_operation_id)
    returning * into cur;
  end if;

  v_result := private.ok(jsonb_build_object('id', cur.id, 'foodName', cur.food_name,
    'labelEnergyValue', trim_scale(cur.label_energy_value)::text, 'energyUnit', cur.energy_unit, 'basis', cur.basis,
    'preparationState', cur.preparation_state, 'portionQuantity', trim_scale(cur.portion_quantity)::text,
    'weekdays', to_jsonb(cur.weekdays), 'active', cur.active, 'revision', cur.revision));
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_save_personal_food(p_operation_id uuid, p_food jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_basis text; v_unit text; v_k text; v_energy numeric; v_date date; v_code text;
  v_problem text; cur public.food_personal_foods; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_personal_food', coalesce(p_food, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(coalesce(p_food->>'name', ''));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  v_basis := p_food->>'basis';
  if coalesce(v_basis, '') not in ('per_100_g', 'per_100_ml') then                              -- BR-002, D-301
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"required"}'));
  end if;
  v_unit := p_food->>'energyUnit';
  if coalesce(v_unit, '') not in ('kcal', 'kJ') then                                            -- BR-003
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyUnit","code":"required"}'));
  end if;
  if coalesce(p_food->>'energyValue', '') !~ '^[0-9]+(\.[0-9]+)?$' then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"energyValue","code":"required_non_negative"}'));
  end if;
  v_energy := (p_food->>'energyValue')::numeric;
  foreach v_k in array array['proteinPerBasis', 'fatPerBasis', 'carbohydratePerBasis'] loop
    if p_food->>v_k is not null and p_food->>v_k !~ '^[0-9]+(\.[0-9]+)?$' then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_k, 'code', 'non_negative')));
    end if;
  end loop;
  v_code := p_food->>'code';
  if v_code is not null then
    v_problem := private.gtin_problem(v_code);
    if v_problem is not null then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', 'code', 'code', v_problem)));
    end if;
  end if;

  if p_food ? 'foodId' then
    if coalesce(p_food->>'foodId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodId","code":"invalid"}'));
    end if;
    if p_food->>'baseRevision' is null or p_food->>'baseRevision' !~ '^\d{1,9}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
    end if;
    select * into cur from public.food_personal_foods
     where id = (p_food->>'foodId')::uuid and client_id = auth.uid() and deleted_at is null for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision <> (p_food->>'baseRevision')::integer then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.personal_food_json(cur))));
    end if;
    if v_code is not null and exists (select 1 from public.food_personal_foods
        where client_id = auth.uid() and code = v_code and deleted_at is null and id <> cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"code","code":"duplicate"}'));
    end if;
    update public.food_personal_foods set name = v_name, basis = v_basis, energy_unit = v_unit,
      energy_value = trim_scale(v_energy), protein_per_basis = (p_food->>'proteinPerBasis')::numeric,
      fat_per_basis = (p_food->>'fatPerBasis')::numeric,
      carbohydrate_per_basis = (p_food->>'carbohydratePerBasis')::numeric, code = v_code,
      updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    if not private.valid_zone(p_food->>'entryZone') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
    end if;
    if v_code is not null and exists (select 1 from public.food_personal_foods
        where client_id = auth.uid() and code = v_code and deleted_at is null) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"code","code":"duplicate"}'));
    end if;
    v_date := (now() at time zone (p_food->>'entryZone'))::date;                               -- ADR-035 decision 5
    insert into public.food_personal_foods (client_id, name, basis, energy_unit, energy_value, protein_per_basis,
      fat_per_basis, carbohydrate_per_basis, code, entry_zone, entry_date, created_operation_id)
    values (auth.uid(), v_name, v_basis, v_unit, trim_scale(v_energy), (p_food->>'proteinPerBasis')::numeric,
      (p_food->>'fatPerBasis')::numeric, (p_food->>'carbohydratePerBasis')::numeric, v_code, p_food->>'entryZone',
      v_date, p_operation_id)
    returning * into cur;
  end if;

  v_result := private.ok(private.personal_food_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): the grants carry over a replace; restated as the last statements.
grant execute on function public.food_save_saved_meal(uuid, jsonb) to authenticated;
grant execute on function public.food_save_routine_item(uuid, jsonb) to authenticated;
grant execute on function public.food_save_personal_food(uuid, jsonb) to authenticated;
