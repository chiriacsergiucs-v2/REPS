-- private.food_validate refuses NaN and Infinity (Task 802; issue ledger S21; QG-15). Source: the latest body in
-- 20261216000100_food_goals_nutrients_targets.sql. `labelEnergyValue`, `portionQuantity` and the three macros were cast
-- with ::numeric and compared with < 0 or <= 0; numeric accepts 'NaN' and 'Infinity', NaN passes those comparisons and
-- the table checks, and a day's totals became NaN. Each cast value that is NaN or Infinity (-Infinity already fails the
-- sign check) now answers the same typed error as a negative value (macros non_negative, labelEnergyValue
-- required_non_negative, portionQuantity positive). The cast itself is kept, so a value that is not a number still
-- raises 22P02 as T-243 and T-130 (supabase/tests/food_entries.sql) expect. Forward-only: same signature, out
-- parameters, immutable, empty search_path; every caller (food_save_entry, food_revise_entry, the saved meal, routine
-- item and copy commands) picks the rule up unchanged.

create or replace function private.food_validate(p_entry jsonb, p_route text, out o_error jsonb, out o_energy numeric)
language plpgsql immutable set search_path = '' as $$
declare
  v_v numeric; v_p numeric; v_basis text := p_entry->>'basis'; v_k text;
begin
  if coalesce(p_route, '') not in ('manual', 'energy_only', 'copy') then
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
  if p_entry->>'journalDate' is null then                                                          -- BR-010
    o_error := private.err('invalid', '{"field":"journalDate","code":"required"}'); return;
  end if;
  perform (p_entry->>'journalDate')::date;                                                         -- 22007/22008 if not a date
end $$;
