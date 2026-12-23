-- Entry route `catalog` with its product reference, and the recent-entries read (Task 262, PT-514; F-102). Sources:
-- Questions 63 (one FoodEntry widening, ADR-036, cited), 68 and 24; ADR-009, ADR-012, ADR-025, ADR-044; contracts
-- C-FO-01 and C-FO-79. Forward-only and additive (QG-10): the route check is only loosened, the new column is nullable,
-- existing rows are untouched, and the previous client, which sends neither the route nor the key, saves as before.

do $$
declare v_name text; v_count integer;
begin
  select count(*), min(conname) into v_count, v_name
    from pg_constraint
   where conrelid = 'public.food_entries'::regclass and contype = 'c'
     and pg_get_constraintdef(oid) like '%route = ANY%' and pg_get_constraintdef(oid) like '%manual%';
  if v_count <> 1 then
    raise exception 'food_entries: expected one route check, found % (Task 262)', v_count;
  end if;
  execute format('alter table public.food_entries drop constraint %I', v_name);
end $$;

alter table public.food_entries
  add constraint food_entries_route check (route in ('manual', 'energy_only', 'copy', 'catalog')),
  -- A product that leaves the catalog clears the reference; the entry keeps its own stored values.
  add column catalog_product_id uuid references public.food_catalog_products (id) on delete set null,
  add constraint food_entries_catalog_product_route check (catalog_product_id is null or route = 'catalog');
create index food_entries_catalog_product on public.food_entries (catalog_product_id)
  where catalog_product_id is not null;
create index food_entries_client_recent on public.food_entries (client_id, recorded_at desc, id desc)
  where deleted_at is null;

-- body of food_validate, as in 20261231092400_food_validate_nan_order.sql, with the route `catalog`
create or replace function private.food_validate(p_entry jsonb, p_route text, out o_error jsonb, out o_energy numeric)
language plpgsql immutable set search_path = '' as $$
declare
  v_v numeric; v_p numeric; v_basis text := p_entry->>'basis'; v_k text;
begin
  if char_length(btrim(coalesce(p_entry->>'foodName', ''))) > 2000 then
    o_error := private.err('invalid', '{"field":"foodName","code":"too_long"}'); return;
  end if;
  if (p_entry->>'labelEnergyValue')::numeric > 100000
     and (p_entry->>'labelEnergyValue')::numeric <> 'NaN' then
    o_error := private.err('invalid', '{"field":"labelEnergyValue","code":"too_large"}'); return;
  end if;
  if coalesce(p_route, '') not in ('manual', 'energy_only', 'copy', 'catalog') then
    o_error := private.err('invalid', '{"field":"route","code":"required"}'); return;
  end if;
  if coalesce((p_entry->>'proteinPerBasis')::numeric, 0) < 0 or coalesce((p_entry->>'fatPerBasis')::numeric, 0) < 0
     or coalesce((p_entry->>'carbohydratePerBasis')::numeric, 0) < 0
     or (p_entry->>'proteinPerBasis')::numeric in ('NaN', 'Infinity')
     or (p_entry->>'fatPerBasis')::numeric in ('NaN', 'Infinity')
     or (p_entry->>'carbohydratePerBasis')::numeric in ('NaN', 'Infinity') then
    o_error := private.err('invalid', '{"field":"macros","code":"non_negative"}'); return;
  end if;
  -- F-094: each nutrient value is absent or a number of zero or more (AC-F094-03); a negative value names its field.
  foreach v_k in array array['fibrePerBasis', 'sugarsPerBasis', 'saltPerBasis', 'saturatedFatPerBasis',
      'cholesterolPerBasis', 'sodiumPerBasis'] loop
    if p_entry->>v_k is not null and p_entry->>v_k !~ '^[0-9]+(\.[0-9]+)?$' then
      o_error := private.err('invalid', jsonb_build_object('field', v_k, 'code', 'non_negative')); return;
    end if;
  end loop;
  v_v := (p_entry->>'labelEnergyValue')::numeric;
  if v_v is null or v_v < 0 or v_v in ('NaN', 'Infinity') then
    o_error := private.err('invalid', '{"field":"labelEnergyValue","code":"required_non_negative"}'); return;
  end if;
  if coalesce(p_entry->>'energyUnit', '') not in ('kcal', 'kJ') then                            -- BR-003
    o_error := private.err('invalid', '{"field":"energyUnit","code":"required"}'); return;
  end if;
  if p_route = 'energy_only' then                                                               -- BR-013, D-341
    if coalesce(v_basis, '') <> 'whole_portion'
       or coalesce((p_entry->>'wholePortionConfirmed')::boolean, false) is false then
      o_error := private.err('invalid', '{"field":"wholePortionConfirmed","code":"required"}'); return;
    end if;
    o_energy := v_v;
  else
    if coalesce(v_basis, '') not in ('per_100_g', 'per_100_ml', 'per_serving') then             -- BR-002, D-301
      o_error := private.err('invalid', '{"field":"basis","code":"required"}'); return;
    end if;
    v_p := (p_entry->>'portionQuantity')::numeric;
    if v_p is null or v_p <= 0 or v_p in ('NaN', 'Infinity') then
      o_error := private.err('invalid', '{"field":"portionQuantity","code":"positive"}'); return;
    end if;
    if p_entry ? 'portionMeasure' and p_entry->>'portionMeasure' is distinct from
       (case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end) then  -- BR-004, TV-008
      o_error := private.err('invalid', '{"field":"portionQuantity","code":"measure_mismatch"}'); return;
    end if;
    if coalesce(p_entry->>'preparationState', 'not_stated') not in ('as_sold', 'prepared', 'not_stated') then
      o_error := private.err('invalid', '{"field":"preparationState","code":"required"}'); return;
    end if;
    if p_entry->>'preparationState' = 'as_sold' and p_entry->>'portionPreparationState' = 'prepared' then
      o_error := private.err('invalid', '{"field":"preparationState","code":"prepared_value_required"}'); return;  -- TV-006
    end if;
    o_energy := v_v * v_p * case v_basis when 'per_serving' then 1 else 0.01 end;                  -- BR-001
  end if;
  if o_energy > 100000 then
    o_error := private.err('invalid', '{"field":"energyValue","code":"too_large"}'); return;
  end if;
  if p_entry->>'journalDate' is null then                                                          -- BR-010
    o_error := private.err('invalid', '{"field":"journalDate","code":"required"}'); return;
  end if;
  perform (p_entry->>'journalDate')::date;                                                         -- 22007/22008 if not a date
end $$;

-- body of food_entry_json, as in 20261231093000, with the product reference present only when set (QG-10)
create or replace function private.food_entry_json(e public.food_entries) returns jsonb language sql stable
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
    'recordedAt', e.recorded_at, 'updatedAt', e.updated_at, 'deletedAt', e.deleted_at, 'revision', e.revision)
  -- Present only when set, so an entry without them answers the value the previous client knows (QG-10).
  || coalesce((select jsonb_strip_nulls(jsonb_build_object('mealSlotId', d.meal_slot_id, 'eatenAt', d.eaten_at))
                 from public.food_entry_details d where d.entry_id = e.id), '{}'::jsonb)
  || case when e.catalog_product_id is null then '{}'::jsonb
          else jsonb_build_object('catalogProductId', e.catalog_product_id) end;
$$;

-- body of food_save_entry, as in 20261231093500_food_entry_details_on_create.sql, with the route `catalog`
create or replace function public.food_save_entry(p_operation_id uuid, p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_id uuid; v_basis text; v_copied uuid; v_route text; v_result jsonb;
  v_details record; v_product uuid;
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
  -- Route `catalog` names the product the values were confirmed from; any other route ignores the key.
  if v_route = 'catalog' then
    if p_entry->>'catalogProductId' is null then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"catalogProductId","code":"required"}'));
    end if;
    if p_entry->>'catalogProductId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
      select p.id into v_product from public.food_catalog_products p
       where p.id = (p_entry->>'catalogProductId')::uuid for key share;
    end if;
    if v_product is null then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"catalogProductId","code":"unknown"}'));
    end if;
  end if;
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
    whole_portion_confirmed, journal_date, entry_zone, copied_from, catalog_product_id, created_operation_id)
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
    (p_entry->>'journalDate')::date, p_entry->>'entryZone', v_copied, v_product, p_operation_id)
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

-- C-FO-79 foodRecentEntries: the caller's own latest saved live entries, newest first. A limit outside 1..50 is refused,
-- never clamped. Definer, so it filters on the caller and applies the health-consent gate itself (ADR-044).
create function public.food_recent_entries(p_limit integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    return private.err('invalid', '{"field":"limit","code":"out_of_range"}');
  end if;
  return private.ok(jsonb_build_object('entries', coalesce((
    select jsonb_agg(private.food_entry_json(e) order by e.recorded_at desc, e.id desc)
      from public.food_entries e
     where e.id in (select x.id from public.food_entries x
                     where x.client_id = auth.uid() and x.deleted_at is null and private.has_health_consent(auth.uid())
                     order by x.recorded_at desc, x.id desc limit p_limit)), '[]'::jsonb)));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_recent_entries(integer) to authenticated;
