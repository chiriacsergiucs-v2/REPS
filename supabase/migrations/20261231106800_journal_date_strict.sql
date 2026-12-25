-- Audit P1-69: the cast to `date` also accepts `infinity`, `-infinity`, `epoch`, `today` and other words, so a
-- non-standard client could store them as a journal date. A journal date must now be written as YYYY-MM-DD, else the
-- command answers `invalid` on journalDate; a well-formed impossible day still raises 22008 as before (T-243). Each body is
-- the latest one with only that check added: private.food_validate (20261231095500) and public.food_save_water
-- (20261215000100). Forward-only (QG-10); create or replace keeps the grants.

create or replace function private.food_validate(p_entry jsonb, p_route text, out o_error jsonb, out o_energy numeric)
language plpgsql immutable set search_path = '' as $$
declare
  v_v numeric; v_p numeric; v_basis text := p_entry->>'basis'; v_k text;
  v_digits constant text := '^[0-9]{1,20}(\.[0-9]{1,20})?$'; v_label text := p_entry->>'labelEnergyValue';
begin
  if char_length(btrim(coalesce(p_entry->>'foodName', ''))) > 2000 then
    o_error := private.err('invalid', '{"field":"foodName","code":"too_long"}'); return;
  end if;
  -- Text is matched before any cast. More than 20 whole digits, or Infinity, is above the maximum.
  if (case when v_label ~ v_digits then v_label::numeric > 100000
          else v_label ~ '^[0-9]{21}' or lower(v_label) = 'infinity' end) then
    o_error := private.err('invalid', '{"field":"labelEnergyValue","code":"too_large"}'); return;
  end if;
  if coalesce(p_route, '') not in ('manual', 'energy_only', 'copy', 'catalog') then
    o_error := private.err('invalid', '{"field":"route","code":"required"}'); return;
  end if;
  if p_entry->>'proteinPerBasis' !~ v_digits or p_entry->>'fatPerBasis' !~ v_digits
     or p_entry->>'carbohydratePerBasis' !~ v_digits then                                       -- an absent value passes
    o_error := private.err('invalid', '{"field":"macros","code":"non_negative"}'); return;
  end if;
  -- F-094: each nutrient value is absent or a number of zero or more (AC-F094-03); a negative value names its field.
  foreach v_k in array array['fibrePerBasis', 'sugarsPerBasis', 'saltPerBasis', 'saturatedFatPerBasis',
      'cholesterolPerBasis', 'sodiumPerBasis'] loop
    if p_entry->>v_k !~ v_digits then
      o_error := private.err('invalid', jsonb_build_object('field', v_k, 'code', 'non_negative')); return;
    end if;
  end loop;
  if coalesce(v_label, '') !~ v_digits then
    o_error := private.err('invalid', '{"field":"labelEnergyValue","code":"required_non_negative"}'); return;
  end if;
  v_v := v_label::numeric;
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
    if coalesce(p_entry->>'portionQuantity', '') !~ v_digits then
      o_error := private.err('invalid', '{"field":"portionQuantity","code":"positive"}'); return;
    end if;
    v_p := (p_entry->>'portionQuantity')::numeric;
    if v_p <= 0 then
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
  if (p_entry->>'journalDate') !~ '^\d{4}-\d{2}-\d{2}$' then
    o_error := private.err('invalid', '{"field":"journalDate","code":"invalid"}'); return;
  end if;
  perform (p_entry->>'journalDate')::date;                                                         -- 22007/22008 if not a date
end $$;

create or replace function public.food_save_water(p_operation_id uuid, p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_amount numeric; v_id uuid; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_water', coalesce(p_entry, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if jsonb_typeof(p_entry->'amountMl') is distinct from 'number' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"amountMl","code":"required"}'));
  end if;
  v_amount := (p_entry->>'amountMl')::numeric;
  if v_amount <= 0 or v_amount <> trunc(v_amount) or v_amount > 9007199254740991 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"amountMl","code":"whole_positive"}'));
  end if;
  if p_entry->>'journalDate' is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;
  if (p_entry->>'journalDate') !~ '^\d{4}-\d{2}-\d{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"invalid"}'));
  end if;
  perform (p_entry->>'journalDate')::date;                                                         -- 22007/22008 if not a date
  if not private.valid_zone(p_entry->>'entryZone') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;

  insert into public.food_water_entries (client_id, journal_date, amount_ml, entry_zone, created_operation_id)
  values (auth.uid(), (p_entry->>'journalDate')::date, v_amount::bigint, p_entry->>'entryZone', p_operation_id)
  returning id into v_id;
  select private.ok(private.water_json(w)) into v_result from public.food_water_entries w where w.id = v_id;
  return private.op_finish(p_operation_id, v_result);
end $$;
