-- Meal slot and entry time when an entry is created or replaced (Task 204; ADR-036 points 3 to 6; F-036 Optional time on
-- a food entry, F-038 Start logging from a meal group, F-103). `food_save_entry` and `food_replace_energy_only` are as in
-- 20261216000100 with the two optional keys `mealSlotId` and `eatenAt`, checked as `food_revise_entry` checks them
-- before anything is written. A replacement keeps the replaced entry's values for a key left out. The previous client
-- sends neither key. Forward-only (QG-10): signatures and grants stay.

create function private.food_check_details(p_entry jsonb, out o_slot uuid, out o_eaten timestamptz, out o_error jsonb)
language plpgsql set search_path = '' as $$
begin
  if p_entry->>'mealSlotId' is not null then
    -- Only the caller's own slot; the lock holds it against a delete until the transaction ends.
    select s.id into o_slot from public.food_meal_slots s
     where s.client_id = auth.uid() and s.id::text = lower(p_entry->>'mealSlotId') for key share;
    if o_slot is null then
      o_error := private.err('invalid', '{"field":"mealSlotId","code":"unknown"}'); return;
    end if;
  end if;
  if p_entry->>'eatenAt' is not null then
    if p_entry->>'eatenAt' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$' then
      o_error := private.err('invalid', '{"field":"eatenAt","code":"bad_time"}'); return;
    end if;
    begin
      o_eaten := (p_entry->>'eatenAt')::timestamptz;
    exception when datetime_field_overflow or invalid_datetime_format or invalid_time_zone_displacement_value then
      o_error := private.err('invalid', '{"field":"eatenAt","code":"bad_time"}');
    end;
  end if;
end $$;
revoke all on function private.food_check_details(jsonb) from public, anon, authenticated;

create or replace function public.food_save_entry(p_operation_id uuid, p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_id uuid; v_basis text; v_copied uuid; v_route text; v_result jsonb;
  v_details record;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  -- elapsedMs is measured on the device; a retry measures another time, so it is not part of the hash (D-421).
  v_prior := private.op_begin(p_operation_id, 'food_save_entry', coalesce(p_entry, '{}'::jsonb) - 'elapsedMs');
  if v_prior is not null then return v_prior; end if;

  v_route := p_entry->>'route';
  select * into v_check from private.food_validate(p_entry, v_route);
  if v_check.o_error is not null then return private.op_finish(p_operation_id, v_check.o_error); end if;
  if not private.valid_zone(p_entry->>'entryZone') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  select * into v_details from private.food_check_details(p_entry);
  if v_details.o_error is not null then return private.op_finish(p_operation_id, v_details.o_error); end if;
  v_basis := p_entry->>'basis';
  -- Copy source: the caller's live entry, else the link is cleared (BR-014 exception, T-125).
  if v_route = 'copy' and p_entry ? 'copiedFrom' then
    select id into v_copied from public.food_entries
     where id = (p_entry->>'copiedFrom')::uuid and client_id = auth.uid() and deleted_at is null;
  end if;

  insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
    preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
    carbohydrate_per_basis,
    fibre_per_basis, sugars_per_basis, salt_per_basis, saturated_fat_per_basis, cholesterol_per_basis, sodium_per_basis,
    whole_portion_confirmed, journal_date, entry_zone, copied_from, created_operation_id)
  values (auth.uid(), v_route, nullif(btrim(p_entry->>'foodName'), ''),
    trim_scale((p_entry->>'labelEnergyValue')::numeric), p_entry->>'energyUnit', v_basis,
    case when v_basis = 'whole_portion' then null else coalesce(p_entry->>'preparationState', 'not_stated') end,
    trim_scale((p_entry->>'portionQuantity')::numeric),
    case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' when 'per_serving' then 'serving' end,
    trim_scale(v_check.o_energy), (p_entry->>'proteinPerBasis')::numeric, (p_entry->>'fatPerBasis')::numeric,
    (p_entry->>'carbohydratePerBasis')::numeric,
    (p_entry->>'fibrePerBasis')::numeric, (p_entry->>'sugarsPerBasis')::numeric, (p_entry->>'saltPerBasis')::numeric,
    (p_entry->>'saturatedFatPerBasis')::numeric, (p_entry->>'cholesterolPerBasis')::numeric,
    (p_entry->>'sodiumPerBasis')::numeric, v_basis = 'whole_portion',
    (p_entry->>'journalDate')::date, p_entry->>'entryZone', v_copied, p_operation_id)
  returning id into v_id;
  if v_details.o_slot is not null or v_details.o_eaten is not null then
    insert into public.food_entry_details (entry_id, client_id, meal_slot_id, eaten_at)
    values (v_id, auth.uid(), v_details.o_slot, v_details.o_eaten);
  end if;

  perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'entry_id', v_id),
    jsonb_strip_nulls(jsonb_build_object('route', v_route, 'elapsed_ms', (p_entry->>'elapsedMs')::bigint)));
  select private.ok(private.food_entry_json(e)) into v_result from public.food_entries e where e.id = v_id;
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_replace_energy_only(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; cur public.food_entries; v_id uuid; v_basis text; v_result jsonb;
  v_details record; v_slot uuid; v_eaten timestamptz;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then                                                                  -- D-431
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'food_replace_energy_only', jsonb_build_object('entryId', p_entry_id,
    'baseRevision', p_base_revision, 'entry', coalesce(p_entry, '{}'::jsonb) - 'elapsedMs'));
  if v_prior is not null then return v_prior; end if;

  select * into cur from public.food_entries where id = p_entry_id and client_id = auth.uid() for update;
  if not found or cur.deleted_at is not null then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  if cur.route <> 'energy_only' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"route","code":"required"}'));
  end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.food_entry_json(cur))));
  end if;
  select * into v_check from private.food_validate(p_entry, 'manual');
  if v_check.o_error is not null then return private.op_finish(p_operation_id, v_check.o_error); end if;
  if not private.valid_zone(p_entry->>'entryZone') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  select * into v_details from private.food_check_details(p_entry);
  if v_details.o_error is not null then return private.op_finish(p_operation_id, v_details.o_error); end if;
  v_basis := p_entry->>'basis';

  insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
    preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
    carbohydrate_per_basis,
    fibre_per_basis, sugars_per_basis, salt_per_basis, saturated_fat_per_basis, cholesterol_per_basis, sodium_per_basis,
    whole_portion_confirmed, journal_date, entry_zone, created_operation_id)
  values (auth.uid(), 'manual', nullif(btrim(p_entry->>'foodName'), ''),
    trim_scale((p_entry->>'labelEnergyValue')::numeric), p_entry->>'energyUnit', v_basis,
    coalesce(p_entry->>'preparationState', 'not_stated'), trim_scale((p_entry->>'portionQuantity')::numeric),
    case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end,
    trim_scale(v_check.o_energy), (p_entry->>'proteinPerBasis')::numeric, (p_entry->>'fatPerBasis')::numeric,
    (p_entry->>'carbohydratePerBasis')::numeric,
    (p_entry->>'fibrePerBasis')::numeric, (p_entry->>'sugarsPerBasis')::numeric, (p_entry->>'saltPerBasis')::numeric,
    (p_entry->>'saturatedFatPerBasis')::numeric, (p_entry->>'cholesterolPerBasis')::numeric,
    (p_entry->>'sodiumPerBasis')::numeric, false, (p_entry->>'journalDate')::date, p_entry->>'entryZone',
    p_operation_id)
  returning id into v_id;
  -- The replacement keeps the meal and the time of the entry it replaces unless the input sends them (ADR-036).
  select d.meal_slot_id, d.eaten_at into v_slot, v_eaten from public.food_entry_details d where d.entry_id = cur.id;
  if p_entry ? 'mealSlotId' then
    v_slot := v_details.o_slot;
  elsif v_slot is not null then
    -- The inherited slot is held against a delete until the transaction ends; one deleted meanwhile is dropped.
    perform 1 from public.food_meal_slots s where s.id = v_slot and s.client_id = auth.uid() for key share;
    if not found then v_slot := null; end if;
  end if;
  if p_entry ? 'eatenAt' then v_eaten := v_details.o_eaten; end if;
  if v_slot is not null or v_eaten is not null then
    insert into public.food_entry_details (entry_id, client_id, meal_slot_id, eaten_at)
    values (v_id, auth.uid(), v_slot, v_eaten);
  end if;
  update public.food_entries set deleted_at = now(), replaced_by = v_id, revision = cur.revision + 1
  where id = cur.id;

  perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'entry_id', v_id),
    jsonb_strip_nulls(jsonb_build_object('route', 'manual', 'elapsed_ms', (p_entry->>'elapsedMs')::bigint)));
  select private.ok(jsonb_build_object('replacement', private.food_entry_json(e), 'replacedId', cur.id))
    into v_result from public.food_entries e where e.id = v_id;
  return private.op_finish(p_operation_id, v_result);
end $$;
