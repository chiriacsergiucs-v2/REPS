-- A revised catalog entry keeps its product reference only while it still holds the product's values (Task 262, F-102;
-- BR-007). food_revise_entry clears catalog_product_id when the name, the basis, the energy unit, the label energy or a
-- per-basis value changes; a change of portion, preparation state, date, slot or time keeps it. Numbers compare by value
-- (60 = 60.0). The route stays `catalog`: it records how the entry was made, and food_entries_catalog_product_route
-- allows that route without a product.
-- Forward-only: the body only; stored entries are not changed.

-- body of food_revise_entry, as in 20261231093000_food_entry_slot_time.sql
create or replace function public.food_revise_entry(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; cur public.food_entries; v_basis text; v_result jsonb;
  v_slot uuid; v_eaten timestamptz;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then                                                                  -- D-431
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'food_revise_entry', jsonb_build_object('entryId', p_entry_id,
    'baseRevision', p_base_revision, 'entry', coalesce(p_entry, '{}'::jsonb) - 'elapsedMs'));
  if v_prior is not null then return v_prior; end if;

  select * into cur from public.food_entries where id = p_entry_id and client_id = auth.uid() for update;
  if not found or cur.deleted_at is not null then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.food_entry_json(cur))));
  end if;
  select * into v_check from private.food_validate(p_entry, cur.route);
  if v_check.o_error is not null then return private.op_finish(p_operation_id, v_check.o_error); end if;
  v_basis := case when cur.route = 'energy_only' then 'whole_portion' else p_entry->>'basis' end;

  -- Slot and time (ADR-036): an absent key keeps the stored value (the previous client sends neither), null clears it.
  select d.meal_slot_id, d.eaten_at into v_slot, v_eaten from public.food_entry_details d where d.entry_id = cur.id;
  if p_entry ? 'mealSlotId' then
    v_slot := null;
    if p_entry->>'mealSlotId' is not null then
      -- Only the caller's own slot; another owner's id answers the same as an unknown one. The lock holds the slot
      -- against a delete until this transaction ends.
      select s.id into v_slot from public.food_meal_slots s
       where s.client_id = auth.uid() and s.id::text = lower(p_entry->>'mealSlotId') for key share;
      if v_slot is null then
        return private.op_finish(p_operation_id, private.err('invalid', '{"field":"mealSlotId","code":"unknown"}'));
      end if;
    end if;
  end if;
  if p_entry ? 'eatenAt' then
    v_eaten := null;
    if p_entry->>'eatenAt' is not null then
      -- An instant with its offset (ADR-013); it never changes the journal date (ADR-036 point 5).
      if p_entry->>'eatenAt' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$' then
        return private.op_finish(p_operation_id, private.err('invalid', '{"field":"eatenAt","code":"bad_time"}'));
      end if;
      begin
        v_eaten := (p_entry->>'eatenAt')::timestamptz;
      exception when datetime_field_overflow or invalid_datetime_format or invalid_time_zone_displacement_value then
        return private.op_finish(p_operation_id, private.err('invalid', '{"field":"eatenAt","code":"bad_time"}'));
      end;
    end if;
  end if;

  update public.food_entries set
    food_name = nullif(btrim(p_entry->>'foodName'), ''),
    label_energy_value = trim_scale((p_entry->>'labelEnergyValue')::numeric),
    energy_unit = p_entry->>'energyUnit',
    basis = v_basis,
    preparation_state = case when v_basis = 'whole_portion' then null
                             else coalesce(p_entry->>'preparationState', 'not_stated') end,
    portion_quantity = case when v_basis = 'whole_portion' then null
                            else trim_scale((p_entry->>'portionQuantity')::numeric) end,
    portion_measure = case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL'
                                   when 'per_serving' then 'serving' end,
    energy_value = trim_scale(v_check.o_energy),
    protein_per_basis = (p_entry->>'proteinPerBasis')::numeric,
    fat_per_basis = (p_entry->>'fatPerBasis')::numeric,
    carbohydrate_per_basis = (p_entry->>'carbohydratePerBasis')::numeric,
    fibre_per_basis = (p_entry->>'fibrePerBasis')::numeric,
    sugars_per_basis = (p_entry->>'sugarsPerBasis')::numeric,
    salt_per_basis = (p_entry->>'saltPerBasis')::numeric,
    saturated_fat_per_basis = (p_entry->>'saturatedFatPerBasis')::numeric,
    cholesterol_per_basis = (p_entry->>'cholesterolPerBasis')::numeric,
    sodium_per_basis = (p_entry->>'sodiumPerBasis')::numeric,
    -- The right-hand columns are the stored values, before this update.
    catalog_product_id = case
      when (food_name, basis, energy_unit, label_energy_value,
        protein_per_basis, fat_per_basis, carbohydrate_per_basis, fibre_per_basis, sugars_per_basis,
        salt_per_basis, saturated_fat_per_basis, cholesterol_per_basis, sodium_per_basis)
        is not distinct from
        (nullif(btrim(p_entry->>'foodName'), ''), v_basis, p_entry->>'energyUnit',
        (p_entry->>'labelEnergyValue')::numeric,
        (p_entry->>'proteinPerBasis')::numeric, (p_entry->>'fatPerBasis')::numeric,
        (p_entry->>'carbohydratePerBasis')::numeric, (p_entry->>'fibrePerBasis')::numeric,
        (p_entry->>'sugarsPerBasis')::numeric, (p_entry->>'saltPerBasis')::numeric,
        (p_entry->>'saturatedFatPerBasis')::numeric, (p_entry->>'cholesterolPerBasis')::numeric,
        (p_entry->>'sodiumPerBasis')::numeric)
      then catalog_product_id end,
    journal_date = (p_entry->>'journalDate')::date,
    updated_at = now(),
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  if p_entry ? 'mealSlotId' or p_entry ? 'eatenAt' then
    insert into public.food_entry_details (entry_id, client_id, meal_slot_id, eaten_at)
    values (cur.id, cur.client_id, v_slot, v_eaten)
    on conflict (entry_id) do update set meal_slot_id = excluded.meal_slot_id, eaten_at = excluded.eaten_at;
  end if;
  v_result := private.ok(private.food_entry_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;
