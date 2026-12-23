-- Digit bounds on typed numbers (QG-15, ADR-012). The numeric inputs below matched an unbounded run of digits, or were
-- cast before any check, so one value could hold thousands of digits. They now take the pattern of the serving and
-- recipe commands (20261231092600, 20261231092700): at most 20 whole and 20 fraction digits. A longer value answers the
-- error the command already gives for that field; nothing is rounded or clamped and no new maximum of a value is set.
-- Loads and imported measures keep their canonical form (no leading or trailing zero) within the same 20 and 20 digits.
-- strength_week_summary: the sum of the reps of a week is a bigint, because reps are integers of up to 9 digits each.
-- Forward-only: bodies and one view; signatures and grants are unchanged and no stored row is touched.

-- body of food_validate, as in 20261231095100_food_entry_catalog_route.sql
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
  perform (p_entry->>'journalDate')::date;                                                         -- 22007/22008 if not a date
end $$;

-- body of goal_validate, as in 20261216000100_food_goals_nutrients_targets.sql
create or replace function private.goal_validate(p_input jsonb) returns jsonb language plpgsql immutable
set search_path = '' as $$
declare
  v_k text;
begin
  if coalesce(p_input->'energy'->>'value', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$'
     or (p_input->'energy'->>'value')::numeric <= 0 then
    return private.err('invalid', '{"field":"energy","code":"required_positive"}');
  end if;
  if coalesce(p_input->'energy'->>'unit', '') not in ('kcal', 'kJ') then
    return private.err('invalid', '{"field":"energy","code":"unit_required"}');
  end if;
  foreach v_k in array array['proteinG', 'fatG', 'carbohydrateG'] loop
    if p_input->>v_k is not null and p_input->>v_k !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
      return private.err('invalid', jsonb_build_object('field', v_k, 'code', 'non_negative'));
    end if;
  end loop;
  if p_input->>'effectiveFrom' is null then
    return private.err('invalid', '{"field":"effectiveFrom","code":"required"}');
  end if;
  perform (p_input->>'effectiveFrom')::date;
  return null;
end $$;

-- body of food_save_target, as in 20261216000100_food_goals_nutrients_targets.sql
create or replace function public.food_save_target(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_nutrient text; v_unit text; v_expected text; v_amount numeric; v_weekday smallint; cur public.food_nutrient_targets;
  v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_target', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_nutrient := p_input->>'nutrient';
  if coalesce(v_nutrient, '') not in ('fibre', 'sugars', 'salt', 'saturatedFat', 'cholesterol', 'sodium', 'water') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"nutrient","code":"required"}'));
  end if;
  if coalesce(p_input->>'amount', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' or (p_input->>'amount')::numeric <= 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"amount","code":"required_positive"}'));
  end if;
  v_amount := (p_input->>'amount')::numeric;
  v_unit := p_input->>'unit';
  v_expected := case when v_nutrient in ('cholesterol', 'sodium') then 'mg' when v_nutrient = 'water' then 'ml'
                     else 'g' end;
  if v_unit is distinct from v_expected then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"unit","code":"unit_mismatch"}'));
  end if;
  if p_input ? 'weekday' and jsonb_typeof(p_input->'weekday') <> 'null' then
    if jsonb_typeof(p_input->'weekday') <> 'number' or (p_input->>'weekday')::numeric not between 1 and 7
       or (p_input->>'weekday')::numeric <> trunc((p_input->>'weekday')::numeric) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekday","code":"range"}'));
    end if;
    v_weekday := (p_input->>'weekday')::smallint;
  end if;
  if p_input->>'effectiveFrom' is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"required"}'));
  end if;
  perform (p_input->>'effectiveFrom')::date;

  insert into public.food_nutrient_targets (client_id, nutrient, amount, unit, weekday, effective_from,
    created_operation_id)
  values (auth.uid(), v_nutrient, trim_scale(v_amount), v_unit, v_weekday, (p_input->>'effectiveFrom')::date,
    p_operation_id)
  returning * into cur;
  v_result := private.ok(private.target_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- body of food_save_personal_food, as in 20261231091800_typed_bounds.sql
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
  if char_length(btrim(coalesce(p_food->>'name', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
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

-- body of food_set_weekly_budget, as in 20261225010100_food_weekly_budgets.sql
create or replace function public.food_set_weekly_budget(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_week date; v_kcal numeric; v_from date; cur public.food_weekly_budgets; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_weekly_budget', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if p_input->>'weekStart' is null or p_input->>'weekStart' !~ '^\d{4}-\d{2}-\d{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"required"}'));
  end if;
  begin
    v_week := (p_input->>'weekStart')::date;
  exception when others then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"invalid"}'));
  end;
  if extract(isodow from v_week) <> 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"not_monday"}'));
  end if;

  if jsonb_typeof(p_input->'energyKcal') is distinct from 'number' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyKcal","code":"required"}'));
  end if;
  v_kcal := (p_input->>'energyKcal')::numeric;
  if v_kcal < 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyKcal","code":"negative"}'));
  end if;
  if p_input->>'energyKcal' !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyKcal","code":"required"}'));
  end if;

  v_from := v_week;
  if p_input ? 'effectiveFrom' and p_input->'effectiveFrom' <> 'null'::jsonb then
    if p_input->>'effectiveFrom' !~ '^\d{4}-\d{2}-\d{2}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"invalid"}'));
    end if;
    begin
      v_from := (p_input->>'effectiveFrom')::date;
    exception when others then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"invalid"}'));
    end;
    if v_from not between v_week and v_week + 6 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"out_of_week"}'));
    end if;
  end if;

  insert into public.food_weekly_budgets as b (client_id, week_start, energy_kcal, effective_from, last_operation_id)
  values (auth.uid(), v_week, v_kcal, v_from, p_operation_id)
  on conflict (client_id, week_start) do update
    set energy_kcal = excluded.energy_kcal, effective_from = excluded.effective_from, revision = b.revision + 1,
        updated_at = now(), last_operation_id = excluded.last_operation_id
  returning * into cur;
  v_result := private.ok(jsonb_build_object('weekStart', cur.week_start, 'energyKcal', trim_scale(cur.energy_kcal)::text,
    'effectiveFrom', cur.effective_from, 'revision', cur.revision));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- body of strength_invalid_set, as in 20261210000210_strength_sessions.sql
create or replace function private.strength_invalid_set(p_client uuid, p_sets jsonb) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare v_set jsonb; v_n int := 0;
begin
  if jsonb_typeof(p_sets) is distinct from 'array' then return 0; end if;
  if (select count(distinct x->>'id') from jsonb_array_elements(p_sets) x) <> jsonb_array_length(p_sets) then
    return 0;
  end if;
  for v_set in select * from jsonb_array_elements(p_sets) loop
    v_n := v_n + 1;
    if jsonb_typeof(v_set) <> 'object'
       or coalesce(v_set->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(v_set->>'exerciseId', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(v_set->>'position', '') !~ '^[0-9]{1,9}$' or (v_set->>'position')::int <> v_n
       or coalesce(v_set->>'reps', '') !~ '^[0-9]{1,9}$' or (v_set->>'reps')::int < 1
       or coalesce(v_set->>'loadValue', '') !~ '^(0|[1-9][0-9]{0,19})(\.[0-9]{0,19}[1-9])?$'
       or coalesce(v_set->>'loadUnit', '') not in ('kg', 'lb')
       or not exists (select 1 from public.strength_exercises
                      where id = (v_set->>'exerciseId')::uuid and client_id = p_client) then
      return v_n;
    end if;
  end loop;
  return null;
end $$;

-- body of transfer_activity_invalid, as in 20261222060100_transfer_activities.sql
create or replace function private.transfer_activity_invalid(p_item jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v_err jsonb; v_field text; v_ts timestamptz;
begin
  if jsonb_typeof(p_item) is distinct from 'object' then
    return jsonb_build_object('field', 'activities', 'code', 'invalid');
  end if;
  foreach v_field in array array['source', 'sourceRef'] loop
    if jsonb_typeof(p_item->v_field) is distinct from 'string' or btrim(normalize(p_item->>v_field, NFC)) = '' then
      return jsonb_build_object('field', v_field, 'code', 'required');
    end if;
  end loop;
  if jsonb_typeof(p_item->'startedAt') is distinct from 'string'
     or p_item->>'startedAt' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]+)?)?(Z|[+-][0-9]{2}:[0-9]{2})$' then
    return jsonb_build_object('field', 'startedAt', 'code', 'not_a_timestamp');
  end if;
  begin
    v_ts := (p_item->>'startedAt')::timestamptz;
  exception when others then
    return jsonb_build_object('field', 'startedAt', 'code', 'not_a_timestamp');
  end;
  v_err := private.strength_activity_count_error(p_item, 'durationSeconds');
  if v_err is not null then return v_err; end if;
  foreach v_field in array array['distanceM', 'energyKcal'] loop
    if p_item ? v_field and jsonb_typeof(p_item->v_field) <> 'null' then
      if jsonb_typeof(p_item->v_field) <> 'string' then
        return jsonb_build_object('field', v_field, 'code', 'invalid');
      end if;
      if p_item->>v_field ~ '^-' then return jsonb_build_object('field', v_field, 'code', 'negative'); end if;
      if p_item->>v_field !~ '^(0|[1-9][0-9]{0,19})(\.[0-9]{0,19}[1-9])?$' then
        return jsonb_build_object('field', v_field, 'code', 'invalid');
      end if;
    end if;
  end loop;
  return null;
end $$;

-- body of transfer_import_batch, as in 20261231093200_import_cap_and_list_limits.sql
create or replace function public.transfer_import_batch(p_operation_id uuid, p_batch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_row jsonb; v_session jsonb; v_set jsonb; v_new jsonb;
  v_rownum integer; v_n integer; v_pos integer; v_ref text; v_name text; v_exercise uuid; v_session_id uuid;
  v_set_id uuid;
  v_kind jsonb := '{}'::jsonb;       -- rowNumber -> outcome sent by the client
  v_final jsonb := '{}'::jsonb;      -- rowNumber -> outcome after the server's duplicate check
  v_carried jsonb := '{}'::jsonb;    -- rowNumber -> true when a set carries the row
  v_temp jsonb := '{}'::jsonb;       -- tempId -> exercise id (new exercises, UI-D12)
  v_lineage jsonb := '{}'::jsonb;    -- rowNumber -> {sessionId, setId}
  v_seen text[] := '{}';
  v_session_ids uuid[] := '{}';
  v_set_ids text[] := '{}';
  v_batch_id uuid := gen_random_uuid();
  v_counts jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'transfer_import_batch', coalesce(p_batch, 'null'::jsonb));
  if v_prior is not null then return v_prior; end if;            -- exact retry: the first result (BR-019, T-118)

  -- 1 Shape and values. Nothing is written until every check has passed (SM-5 row 20).
  if jsonb_typeof(p_batch) is distinct from 'object' then
    return private.transfer_reject(p_operation_id, 'rows', 'required');
  end if;
  if coalesce(p_batch->>'fileFingerprint', '') !~ '^[0-9a-f]{64}$' then      -- SHA-256 of the bytes (data-model.md)
    return private.transfer_reject(p_operation_id, 'file', 'fingerprint');
  end if;
  if jsonb_typeof(p_batch->'format') is distinct from 'object'
     or coalesce(p_batch#>>'{format,delimiter}', '') not in ('comma', 'semicolon', 'tab')
     or coalesce(p_batch#>>'{format,dateOrder}', '') not in ('dmy', 'mdy', 'ymd')
     or coalesce(p_batch#>>'{format,decimalMark}', '') not in ('point', 'comma') then   -- D-333
    return private.transfer_reject(p_operation_id, 'format', 'not_confirmed');
  end if;
  if jsonb_typeof(p_batch->'columnMapping') is distinct from 'object'
     or not (p_batch->'columnMapping' ?& array['date', 'exercise', 'load', 'unit', 'reps']) then   -- F-023 E2
    return private.transfer_reject(p_operation_id, 'mapping', 'required');
  end if;
  if jsonb_typeof(p_batch->'rows') is distinct from 'array' or jsonb_array_length(p_batch->'rows') = 0 then
    return private.transfer_reject(p_operation_id, 'rows', 'required');
  end if;
  if jsonb_array_length(p_batch->'rows') > 5000 then      -- Question 839: at most 5,000 rows per call
    return private.transfer_reject(p_operation_id, 'rows', 'too_many');
  end if;
  for v_row in select * from jsonb_array_elements(p_batch->'rows') loop
    if jsonb_typeof(v_row) is distinct from 'object' or jsonb_typeof(v_row->'rowNumber') is distinct from 'number'
       or coalesce(v_row->>'rowNumber', '') !~ '^[0-9]{1,9}$'
       or (v_row->>'rowNumber')::int < 1 then
      return private.transfer_reject(p_operation_id, 'rows', 'invalid_row');
    end if;
    v_rownum := (v_row->>'rowNumber')::int;
    if v_kind ? v_rownum::text
       or jsonb_typeof(v_row->'fingerprint') is distinct from 'string' or v_row->>'fingerprint' = ''
       or coalesce(v_row->>'outcome', '') not in ('imported', 'duplicate', 'possible_duplicate_skipped',
                                                  'unresolved_exercise', 'needs_confirmation')
       or ((v_row->>'outcome' = 'imported') <> (jsonb_typeof(v_row->'sourceCells') = 'array'
             and not exists (select 1 from jsonb_array_elements(v_row->'sourceCells') c
                             where jsonb_typeof(c) <> 'string')))
       or ((v_row->>'outcome' = 'unresolved_exercise') <> (jsonb_typeof(v_row->'unresolvedLabel') = 'string'
             and btrim(v_row->>'unresolvedLabel') <> '')) then
      return private.transfer_reject(p_operation_id, 'rows', 'invalid_row', v_rownum);
    end if;
    v_kind := v_kind || jsonb_build_object(v_rownum::text, v_row->>'outcome');
  end loop;
  if not exists (select 1 from jsonb_each_text(v_kind) k where k.value = 'imported') then     -- SM-5 row 9
    return private.transfer_reject(p_operation_id, 'rows', 'nothing_to_import');
  end if;

  if jsonb_typeof(coalesce(p_batch->'newExercises', '[]'::jsonb)) <> 'array' then
    return private.transfer_reject(p_operation_id, 'rows', 'invalid_new_exercise');
  end if;
  if jsonb_array_length(coalesce(p_batch->'newExercises', '[]'::jsonb)) > 5000 then      -- same cap as rows
    return private.transfer_reject(p_operation_id, 'rows', 'too_many');
  end if;
  for v_new in select * from jsonb_array_elements(coalesce(p_batch->'newExercises', '[]'::jsonb)) loop
    if jsonb_typeof(v_new) is distinct from 'object' or jsonb_typeof(v_new->'tempId') is distinct from 'string'
       or v_new->>'tempId' = '' or v_temp ? (v_new->>'tempId') or private.transfer_is_uuid(v_new->>'tempId')
       or jsonb_typeof(v_new->'name') is distinct from 'string'
       or private.strength_trim(normalize(v_new->>'name', NFC)) = '' then
      return private.transfer_reject(p_operation_id, 'rows', 'invalid_new_exercise');
    end if;
    v_temp := v_temp || jsonb_build_object(v_new->>'tempId', null);
  end loop;

  if jsonb_typeof(p_batch->'sessions') is distinct from 'array' or jsonb_array_length(p_batch->'sessions') = 0 then
    return private.transfer_reject(p_operation_id, 'rows', 'invalid_session');
  end if;
  for v_session in select * from jsonb_array_elements(p_batch->'sessions') loop
    if jsonb_typeof(v_session) is distinct from 'object' or not private.transfer_is_uuid(v_session->>'id')
       or (v_session->>'id')::uuid = any (v_session_ids)
       or private.strength_civil_date(v_session->>'sessionDate') is null
       or not private.valid_zone(v_session->>'entryZone')
       or jsonb_typeof(v_session->'sets') is distinct from 'array' or jsonb_array_length(v_session->'sets') = 0 then
      return private.transfer_reject(p_operation_id, 'rows', 'invalid_session');
    end if;
    v_session_ids := v_session_ids || (v_session->>'id')::uuid;
    v_n := 0;
    for v_set in select * from jsonb_array_elements(v_session->'sets') loop
      v_n := v_n + 1;
      v_rownum := case when jsonb_typeof(v_set->'rowNumber') = 'number' and coalesce(v_set->>'rowNumber', '') ~ '^[0-9]{1,9}$'
                       then (v_set->>'rowNumber')::int end;
      v_ref := v_set->>'exerciseRef';
      -- The value rules of private.strength_invalid_set (D-352, BR-015), with the exercise as an own id or a new one.
      if jsonb_typeof(v_set) is distinct from 'object' or not private.transfer_is_uuid(v_set->>'id')
         or (v_set->>'id') = any (v_set_ids)
         or v_rownum is null or (v_kind->>v_rownum::text) is distinct from 'imported' or v_carried ? v_rownum::text
         or coalesce(v_set->>'position', '') !~ '^[0-9]{1,9}$' or (v_set->>'position')::int <> v_n
         or coalesce(v_set->>'reps', '') !~ '^[0-9]{1,9}$' or (v_set->>'reps')::int < 1
         or coalesce(v_set->>'loadValue', '') !~ '^(0|[1-9][0-9]{0,19})(\.[0-9]{0,19}[1-9])?$'
         or coalesce(v_set->>'loadUnit', '') not in ('kg', 'lb')
         or jsonb_typeof(v_set->'excludedFromComparison') is distinct from 'boolean'
         or not (v_temp ? coalesce(v_ref, '')
                 or (private.transfer_is_uuid(v_ref)
                     and exists (select 1 from public.strength_exercises
                                 where id = v_ref::uuid and client_id = auth.uid()))) then   -- T-120
        return private.transfer_reject(p_operation_id, 'rows', 'invalid_set', v_rownum);
      end if;
      v_set_ids := v_set_ids || (v_set->>'id');
      v_carried := v_carried || jsonb_build_object(v_rownum::text, true);
    end loop;
  end loop;
  if exists (select 1 from jsonb_each_text(v_kind) k where k.value = 'imported' and not v_carried ? k.key) then
    return private.transfer_reject(p_operation_id, 'rows', 'row_without_set');
  end if;
  -- Device-generated ids are never reused (D-401): another record with the id is a conflict, never an overwrite.
  if exists (select 1 from public.strength_sessions where id = any (v_session_ids))
     or exists (select 1 from public.strength_sets where id = any (v_set_ids::uuid[])) then
    return private.op_finish(p_operation_id, private.err('operation_conflict'));
  end if;

  -- 2 New exercises are created inside the import (UI-D12), reusing an existing one by name key (D-309, D-416).
  for v_new in select * from jsonb_array_elements(coalesce(p_batch->'newExercises', '[]'::jsonb)) loop
    v_name := private.strength_trim(normalize(v_new->>'name', NFC));
    select id into v_exercise from public.strength_exercises
     where client_id = auth.uid() and name_key = private.strength_name_key(v_name);
    if not found then
      insert into public.strength_exercises (client_id, name, name_key)
      values (auth.uid(), v_name, private.strength_name_key(v_name)) returning id into v_exercise;
    end if;
    v_temp := v_temp || jsonb_build_object(v_new->>'tempId', v_exercise);
  end loop;

  -- 3 The server is the authority on duplicates (BR-041): a fingerprint the caller already imported, or one imported
  -- earlier in this batch, becomes a duplicate and its set is dropped. The unique index is the final guard.
  for v_row in select x from jsonb_array_elements(p_batch->'rows') x order by (x->>'rowNumber')::int loop
    if v_row->>'outcome' = 'imported'
       and (v_row->>'fingerprint' = any (v_seen)
            or exists (select 1 from public.transfer_import_rows r where r.client_id = auth.uid()
                       and r.outcome = 'imported' and r.fingerprint = v_row->>'fingerprint')) then
      v_final := v_final || jsonb_build_object(v_row->>'rowNumber', 'duplicate');
    else
      v_final := v_final || jsonb_build_object(v_row->>'rowNumber', v_row->>'outcome');
      if v_row->>'outcome' = 'imported' then v_seen := v_seen || (v_row->>'fingerprint'); end if;
    end if;
  end loop;

  -- 4 Sessions grouped on the device by date and source session (D-333), source 'imported'; a session left without
  -- a set is dropped; positions are renumbered 1..n. Imported loads are kept as recorded and feed resume-last-set;
  -- the convention is not captured (OPEN-306), so the client marks them excluded from comparison (D-346, BR-035).
  v_session_ids := '{}';
  for v_session in select * from jsonb_array_elements(p_batch->'sessions') loop
    if not exists (select 1 from jsonb_array_elements(v_session->'sets') s
                   where v_final->>(s->>'rowNumber') = 'imported') then
      continue;
    end if;
    v_session_id := (v_session->>'id')::uuid;
    insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
    values (v_session_id, auth.uid(), (v_session->>'sessionDate')::date, v_session->>'entryZone', 'imported',
            p_operation_id);
    v_session_ids := v_session_ids || v_session_id;
    v_pos := 0;
    for v_set in select s from jsonb_array_elements(v_session->'sets') s order by (s->>'position')::int loop
      if v_final->>(v_set->>'rowNumber') <> 'imported' then continue; end if;
      v_pos := v_pos + 1;
      v_set_id := (v_set->>'id')::uuid;
      v_ref := v_set->>'exerciseRef';
      insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps,
        excluded_from_comparison)
      values (v_set_id, v_session_id, auth.uid(),
              case when v_temp ? v_ref then (v_temp->>v_ref)::uuid else v_ref::uuid end, v_pos,
              (v_set->>'loadValue')::numeric, v_set->>'loadUnit', (v_set->>'reps')::int,
              (v_set->>'excludedFromComparison')::boolean);
      v_lineage := v_lineage || jsonb_build_object(v_set->>'rowNumber',
        jsonb_build_object('sessionId', v_session_id, 'setId', v_set_id));
    end loop;
  end loop;

  -- 5 The batch with its recomputed counts, then every row with its outcome and lineage (source row reference).
  select jsonb_build_object(
      'rowCount', count(*),
      'importedCount', count(*) filter (where value = 'imported'),
      'duplicateCount', count(*) filter (where value = 'duplicate'),
      'possibleDuplicateSkippedCount', count(*) filter (where value = 'possible_duplicate_skipped'),
      'unresolvedCount', count(*) filter (where value = 'unresolved_exercise'),
      'needsConfirmationCount', count(*) filter (where value = 'needs_confirmation'))
    into v_counts from jsonb_each_text(v_final);
  insert into public.transfer_import_batches (id, client_id, file_fingerprint, delimiter, date_order, decimal_mark,
    column_mapping, row_count, imported_count, duplicate_count, possible_duplicate_skipped_count, unresolved_count,
    needs_confirmation_count, operation_id)
  values (v_batch_id, auth.uid(), p_batch->>'fileFingerprint', p_batch#>>'{format,delimiter}',
    p_batch#>>'{format,dateOrder}', p_batch#>>'{format,decimalMark}', p_batch->'columnMapping',
    (v_counts->>'rowCount')::int, (v_counts->>'importedCount')::int, (v_counts->>'duplicateCount')::int,
    (v_counts->>'possibleDuplicateSkippedCount')::int, (v_counts->>'unresolvedCount')::int,
    (v_counts->>'needsConfirmationCount')::int, p_operation_id);
  insert into public.transfer_import_rows (batch_id, row_number, client_id, fingerprint, outcome, source_cells,
    unresolved_label, session_id, set_id)
  select v_batch_id, (x->>'rowNumber')::int, auth.uid(), x->>'fingerprint', v_final->>(x->>'rowNumber'),
         case when v_final->>(x->>'rowNumber') = 'imported' then x->'sourceCells' end,
         case when x->>'outcome' = 'unresolved_exercise' then btrim(x->>'unresolvedLabel') end,
         (v_lineage#>>array[x->>'rowNumber', 'sessionId'])::uuid, (v_lineage#>>array[x->>'rowNumber', 'setId'])::uuid
  from jsonb_array_elements(p_batch->'rows') x;

  -- 6 One pilot event with ids and counts only (BR-044).
  perform private.record_event('import_batch_confirmed', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'batch_id', v_batch_id), jsonb_build_object('row_count', (v_counts->>'rowCount')::int,
    'imported_count', (v_counts->>'importedCount')::int, 'duplicate_count', (v_counts->>'duplicateCount')::int,
    'unresolved_count', (v_counts->>'unresolvedCount')::int));
  return private.op_finish(p_operation_id, private.ok(v_counts || jsonb_build_object(
    'batchId', v_batch_id,
    'sessionIds', to_jsonb(v_session_ids),
    'unresolvedLabels', coalesce((select jsonb_agg(distinct btrim(x->>'unresolvedLabel'))
                                  from jsonb_array_elements(p_batch->'rows') x
                                  where x->>'outcome' = 'unresolved_exercise'), '[]'::jsonb))));
end $$;

-- A view column cannot change its type in place, so the view of 20261221000310 is dropped and created again.
drop view public.strength_week_summary;
create view public.strength_week_summary with (security_invoker = true) as
  select date_trunc('week', s.session_date)::date as week_start,
    count(distinct s.id)::integer as session_count,
    count(t.id)::integer as set_count,
    coalesce(sum(t.reps), 0)::bigint as rep_count
  from public.strength_sessions s
  left join public.strength_sets t
    on t.session_id = s.id and t.client_id = s.client_id and not t.excluded_from_comparison
  where s.client_id = (select auth.uid()) and s.deleted_at is null
  group by date_trunc('week', s.session_date)::date;
grant select on public.strength_week_summary to authenticated;
