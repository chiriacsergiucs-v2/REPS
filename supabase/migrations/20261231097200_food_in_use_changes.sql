-- A food in use keeps what its users depend on: the basis when it has servings, the energy unit when a recipe line uses
-- it (the basis with recipe lines is 20261231096900). food_save_personal_food is redefined whole; only those two checks
-- are added.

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
  if char_length(btrim(coalesce(p_food->>'name', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;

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
  if coalesce(p_food->>'energyValue', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"energyValue","code":"required_non_negative"}'));
  end if;
  v_energy := (p_food->>'energyValue')::numeric;
  foreach v_k in array array['proteinPerBasis', 'fatPerBasis', 'carbohydratePerBasis'] loop
    if p_food->>v_k is not null and p_food->>v_k !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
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
    -- Recipe lines are in grams, so a food one of them uses keeps its basis (Task 143 acceptance 4).
    if v_basis <> cur.basis and exists (select 1 from public.food_recipe_ingredients where food_id = cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"in_use"}'));
    end if;
    -- A serving is a gram or millilitre amount of the basis, and recipe totals need one energy unit across the lines.
    if v_basis <> cur.basis and exists (select 1 from public.food_personal_servings where food_id = cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"in_use"}'));
    end if;
    if v_unit <> cur.energy_unit and exists (select 1 from public.food_recipe_ingredients where food_id = cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyUnit","code":"in_use"}'));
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

grant execute on function public.food_save_personal_food(uuid, jsonb) to authenticated;
