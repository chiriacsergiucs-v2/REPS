-- Meal slot and entry time on food entries (Task 202; ADR-036 points 3 to 6; F-103 Meal category reassignment and entry
-- timestamps). Forward-only and additive: two nullable columns, so existing rows stay valid (QG-10). The foreign key
-- pairs the slot with the entry's own client, so the database refuses another owner's slot. Deleting a slot clears
-- only `meal_slot_id` (Question 787): the entry keeps `eaten_at` and every day total is unchanged. The journal date and
-- zone stay the source of the day. `food_revise_entry` keeps its signature; the previous client sends neither key and
-- the stored values stay. No trainer function returns the new fields (`food_get_client_day` is unchanged).

alter table public.food_entries
  add column meal_slot_id uuid,
  add column eaten_at     timestamptz;
alter table public.food_entries
  add constraint food_entries_meal_slot_own foreign key (meal_slot_id, client_id)
    references public.food_meal_slots (id, client_id) on delete set null (meal_slot_id);
create index food_entries_meal_slot on public.food_entries (meal_slot_id) where meal_slot_id is not null;

-- The FoodEntry value of the contracts, now with the slot and the time.
create or replace function private.food_entry_json(e public.food_entries) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id, 'clientId', e.client_id, 'route', e.route, 'foodName', e.food_name,
    'labelEnergyValue', trim_scale(e.label_energy_value)::text, 'energyUnit', e.energy_unit, 'basis', e.basis,
    'preparationState', e.preparation_state, 'portionQuantity', trim_scale(e.portion_quantity)::text,
    'portionMeasure', e.portion_measure, 'energyValue', trim_scale(e.energy_value)::text,
    'proteinPerBasis', trim_scale(e.protein_per_basis)::text, 'fatPerBasis', trim_scale(e.fat_per_basis)::text,
    'carbohydratePerBasis', trim_scale(e.carbohydrate_per_basis)::text,
    'fibrePerBasis', trim_scale(e.fibre_per_basis)::text, 'sugarsPerBasis', trim_scale(e.sugars_per_basis)::text,
    'saltPerBasis', trim_scale(e.salt_per_basis)::text, 'saturatedFatPerBasis', trim_scale(e.saturated_fat_per_basis)::text,
    'cholesterolPerBasis', trim_scale(e.cholesterol_per_basis)::text, 'sodiumPerBasis', trim_scale(e.sodium_per_basis)::text,
    'journalDate', e.journal_date,
    'entryZone', e.entry_zone, 'copiedFrom', e.copied_from, 'replacedBy', e.replaced_by,
    'recordedAt', e.recorded_at, 'updatedAt', e.updated_at, 'deletedAt', e.deleted_at, 'revision', e.revision,
    'mealSlotId', e.meal_slot_id, 'eatenAt', e.eaten_at);
$$;

-- food_revise_entry as in 20261216000100, with the slot and the time.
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
  v_slot := cur.meal_slot_id;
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
  v_eaten := cur.eaten_at;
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
    journal_date = (p_entry->>'journalDate')::date,
    meal_slot_id = v_slot,
    eaten_at = v_eaten,
    updated_at = now(),
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(private.food_entry_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;
