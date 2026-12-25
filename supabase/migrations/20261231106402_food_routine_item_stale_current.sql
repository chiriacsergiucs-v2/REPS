-- Audit P1-74: `food_save_routine_item` answered `stale_revision` without the `current` item that the client type
-- StaleRevision<RoutineItem> requires. Body copied from 20261231091800_typed_bounds.sql. Same signature; grants kept.
-- Forward-only (QG-10).

create or replace function public.food_save_routine_item(p_operation_id uuid, p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_days smallint[]; v_basis text; cur public.food_routine_items; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_routine_item', coalesce(p_item, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;
  if char_length(btrim(coalesce(p_item->>'foodName', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodName","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_item->>'foodName', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodName","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_item->>'foodName', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodName","code":"too_long"}')); end if;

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
        'currentRevision', cur.revision, 'current', jsonb_build_object('id', cur.id, 'foodName', cur.food_name,
          'labelEnergyValue', trim_scale(cur.label_energy_value)::text, 'energyUnit', cur.energy_unit,
          'basis', cur.basis, 'preparationState', cur.preparation_state,
          'portionQuantity', trim_scale(cur.portion_quantity)::text, 'weekdays', to_jsonb(cur.weekdays),
          'active', cur.active, 'revision', cur.revision))));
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
