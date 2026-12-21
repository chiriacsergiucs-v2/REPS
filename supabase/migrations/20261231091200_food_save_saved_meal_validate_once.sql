-- Nice-to-have A7-9 of the 2026-12-20 issue ledger (Task 854): public.food_save_saved_meal ran private.food_validate
-- twice for every line, once in the validate loop and again in the insert loop. The first loop now keeps each line's
-- validated energy and the insert loop reads it back, so each line is validated once. Same answers, same signature,
-- same security mode, search_path and grant (kept by `create or replace`; restated last). Forward-only (QG-10): the
-- applied migrations are not edited.

create or replace function public.food_save_saved_meal(p_operation_id uuid, p_meal jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_line jsonb; v_pos integer := 0; v_id uuid; v_name text; cur public.food_saved_meals;
  v_basis text; v_result jsonb;
  v_energies numeric[] := '{}'; -- the validated energy of each line, kept from the first loop (A7-9)
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_saved_meal', coalesce(p_meal, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(coalesce(p_meal->>'name', ''));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then                     -- typed bound before the floor CHECK (review finding)
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}'));
  end if;
  if jsonb_typeof(p_meal->'lines') is distinct from 'array' or jsonb_array_length(p_meal->'lines') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"lines","code":"required"}'));
  end if;
  if jsonb_array_length(p_meal->'lines') > 100 then      -- Question 840: at most 100 lines per saved meal
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"lines","code":"too_many"}'));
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
    v_energies := v_energies || v_check.o_energy;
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
    insert into public.food_saved_meal_lines (meal_id, client_id, position, food_name, label_energy_value,
      energy_unit, basis, preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis,
      fat_per_basis, carbohydrate_per_basis, fibre_per_basis, sugars_per_basis, salt_per_basis,
      saturated_fat_per_basis, cholesterol_per_basis, sodium_per_basis)
    values (cur.id, auth.uid(), v_pos, nullif(btrim(v_line->>'foodName'), ''),
      trim_scale((v_line->>'labelEnergyValue')::numeric), v_line->>'energyUnit', v_basis,
      coalesce(v_line->>'preparationState', 'not_stated'), trim_scale((v_line->>'portionQuantity')::numeric),
      case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end,
      trim_scale(v_energies[v_pos]), (v_line->>'proteinPerBasis')::numeric, (v_line->>'fatPerBasis')::numeric,
      (v_line->>'carbohydratePerBasis')::numeric, (v_line->>'fibrePerBasis')::numeric,
      (v_line->>'sugarsPerBasis')::numeric, (v_line->>'saltPerBasis')::numeric,
      (v_line->>'saturatedFatPerBasis')::numeric, (v_line->>'cholesterolPerBasis')::numeric,
      (v_line->>'sodiumPerBasis')::numeric);
  end loop;

  v_result := private.ok(private.saved_meal_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

grant execute on function public.food_save_saved_meal(uuid, jsonb) to authenticated;
