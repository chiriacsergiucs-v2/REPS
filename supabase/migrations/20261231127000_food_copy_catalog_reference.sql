-- A copy, a repeat and a saved meal line keep the catalog product of their source (audit 2026-12-24 P3-06; ADR-051
-- Consequences), so the grocery merge keys the original and its copies by one product. Forward-only and additive
-- (QG-10): the route check is only loosened, the new column is nullable, nothing is backfilled. The bodies are those of
-- 20261231098800 with the product reference added.
alter table public.food_entries
  drop constraint food_entries_catalog_product_route,
  add constraint food_entries_catalog_product_route check (catalog_product_id is null or route in ('catalog', 'copy'));

alter table public.food_saved_meal_lines
  add column catalog_product_id uuid references public.food_catalog_products (id) on delete set null,
  drop constraint food_saved_meal_lines_one_reference,
  add constraint food_saved_meal_lines_one_reference
    check (num_nonnulls(catalog_product_id, personal_food_id, recipe_id) <= 1);
create index food_saved_meal_lines_catalog_product on public.food_saved_meal_lines (catalog_product_id)
  where catalog_product_id is not null;

create or replace function private.food_entry_reference() returns trigger language plpgsql set search_path = '' as $$
declare src public.food_entries;
begin
  if tg_op = 'UPDATE' then
    -- Numbers compare by value (60 = 60.0).
    if private.food_entry_values(new) is distinct from private.food_entry_values(old) then
      new.personal_food_id := null;
      new.recipe_id := null;
    end if;
  elsif new.copied_from is not null and num_nonnulls(new.catalog_product_id, new.personal_food_id, new.recipe_id) = 0
  then
    select * into src from public.food_entries where id = new.copied_from and client_id = new.client_id;
    if private.food_entry_values(new) = private.food_entry_values(src) then
      new.catalog_product_id := src.catalog_product_id;
      new.personal_food_id := src.personal_food_id;
      new.recipe_id := src.recipe_id;
    end if;
  end if;
  return new;
end $$;

create or replace function private.saved_meal_json(m public.food_saved_meals) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'clientId', m.client_id, 'name', m.name, 'revision', m.revision,
    'lines', coalesce((select jsonb_agg(jsonb_build_object(
      'foodName', l.food_name, 'labelEnergyValue', trim_scale(l.label_energy_value)::text,
      'energyUnit', l.energy_unit, 'basis', l.basis, 'preparationState', l.preparation_state,
      'portionQuantity', trim_scale(l.portion_quantity)::text, 'portionMeasure', l.portion_measure,
      'energyValue', trim_scale(l.energy_value)::text,
      'proteinPerBasis', trim_scale(l.protein_per_basis)::text, 'fatPerBasis', trim_scale(l.fat_per_basis)::text,
      'carbohydratePerBasis', trim_scale(l.carbohydrate_per_basis)::text,
      'fibrePerBasis', trim_scale(l.fibre_per_basis)::text, 'sugarsPerBasis', trim_scale(l.sugars_per_basis)::text,
      'saltPerBasis', trim_scale(l.salt_per_basis)::text,
      'saturatedFatPerBasis', trim_scale(l.saturated_fat_per_basis)::text,
      'cholesterolPerBasis', trim_scale(l.cholesterol_per_basis)::text,
      'sodiumPerBasis', trim_scale(l.sodium_per_basis)::text)
      || jsonb_strip_nulls(jsonb_build_object('catalogProductId', l.catalog_product_id,
        'personalFoodId', l.personal_food_id, 'recipeId', l.recipe_id))
      order by l.position)
      from public.food_saved_meal_lines l where l.meal_id = m.id), '[]'::jsonb));
$$;

create or replace function public.food_save_saved_meal(p_operation_id uuid, p_meal jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_line jsonb; v_pos integer := 0; v_id uuid; v_name text; cur public.food_saved_meals;
  v_basis text; v_result jsonb; v_ref record; v_product uuid;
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
    select * into v_ref from private.food_reference(v_line);
    if v_ref.o_error is not null then
      return private.op_finish(p_operation_id, jsonb_set(v_ref.o_error, '{error,line}', to_jsonb(v_pos), true));
    end if;
    if v_line->>'catalogProductId' is not null then
      if v_line->>'personalFoodId' is not null or v_line->>'recipeId' is not null then
        return private.op_finish(p_operation_id, private.err('invalid',
          jsonb_build_object('field', 'reference', 'code', 'one_of', 'line', v_pos)));
      end if;
      v_product := null;
      if v_line->>'catalogProductId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
        select p.id into v_product from public.food_catalog_products p
         where p.id = (v_line->>'catalogProductId')::uuid for key share;
      end if;
      if v_product is null then
        return private.op_finish(p_operation_id, private.err('invalid',
          jsonb_build_object('field', 'catalogProductId', 'code', 'unknown', 'line', v_pos)));
      end if;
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
    insert into public.food_saved_meal_lines (meal_id, client_id, position, food_name, label_energy_value,
      energy_unit, basis, preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis,
      fat_per_basis, carbohydrate_per_basis, fibre_per_basis, sugars_per_basis, salt_per_basis,
      saturated_fat_per_basis, cholesterol_per_basis, sodium_per_basis, personal_food_id, recipe_id,
      catalog_product_id)
    values (cur.id, auth.uid(), v_pos, nullif(btrim(v_line->>'foodName'), ''),
      trim_scale((v_line->>'labelEnergyValue')::numeric), v_line->>'energyUnit', v_basis,
      coalesce(v_line->>'preparationState', 'not_stated'), trim_scale((v_line->>'portionQuantity')::numeric),
      case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end,
      trim_scale(v_energies[v_pos]), (v_line->>'proteinPerBasis')::numeric, (v_line->>'fatPerBasis')::numeric,
      (v_line->>'carbohydratePerBasis')::numeric, (v_line->>'fibrePerBasis')::numeric,
      (v_line->>'sugarsPerBasis')::numeric, (v_line->>'saltPerBasis')::numeric,
      (v_line->>'saturatedFatPerBasis')::numeric, (v_line->>'cholesterolPerBasis')::numeric,
      (v_line->>'sodiumPerBasis')::numeric, (v_line->>'personalFoodId')::uuid, (v_line->>'recipeId')::uuid,
      (v_line->>'catalogProductId')::uuid);
  end loop;

  v_result := private.ok(private.saved_meal_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_log_saved_meal(p_operation_id uuid, p_meal_id uuid, p_journal_date date,
  p_entry_zone text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; m public.food_saved_meals; l public.food_saved_meal_lines; v_ids uuid[] := '{}'; v_id uuid;
  v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_log_saved_meal', jsonb_build_object('mealId', p_meal_id,
    'journalDate', p_journal_date, 'entryZone', p_entry_zone));
  if v_prior is not null then return v_prior; end if;

  if p_journal_date is null then                                                                   -- BR-010
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;
  if not private.valid_zone(p_entry_zone) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  select * into m from public.food_saved_meals where id = p_meal_id and client_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;

  for l in select * from public.food_saved_meal_lines where meal_id = m.id order by position loop
    insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
      preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
      carbohydrate_per_basis, fibre_per_basis, sugars_per_basis, salt_per_basis, saturated_fat_per_basis,
      cholesterol_per_basis, sodium_per_basis, whole_portion_confirmed, journal_date, entry_zone,
      created_operation_id, personal_food_id, recipe_id, catalog_product_id)
    values (auth.uid(), 'copy', l.food_name, l.label_energy_value, l.energy_unit, l.basis, l.preparation_state,
      l.portion_quantity, l.portion_measure, l.energy_value, l.protein_per_basis, l.fat_per_basis,
      l.carbohydrate_per_basis, l.fibre_per_basis, l.sugars_per_basis, l.salt_per_basis, l.saturated_fat_per_basis,
      l.cholesterol_per_basis, l.sodium_per_basis, false, p_journal_date, p_entry_zone,
      md5(p_operation_id::text || ':' || l.id::text)::uuid, l.personal_food_id, l.recipe_id,
      l.catalog_product_id)
    returning id into v_id;
    v_ids := array_append(v_ids, v_id);
    perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
      'client_id', auth.uid(), 'entry_id', v_id), '{"route":"copy"}'::jsonb);
  end loop;

  select private.ok(jsonb_build_object('entries',
           coalesce(jsonb_agg(private.food_entry_json(e) order by array_position(v_ids, e.id)), '[]'::jsonb)))
    into v_result from public.food_entries e where e.id = any (v_ids);
  return private.op_finish(p_operation_id, v_result);
end $$;
