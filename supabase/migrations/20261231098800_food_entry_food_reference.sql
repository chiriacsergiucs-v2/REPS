-- A food entry may name the personal food or the recipe it came from (Task 145, PT-206; ADR-051 option A, accepted by
-- the owner 2026-12-24; F-099 Custom foods and recipes creation). Forward-only and additive (QG-10): nullable columns,
-- nothing backfilled, so existing entries and totals are unchanged. The reference is a link only: the entry keeps its
-- own values, so a later edit of the food or recipe changes no entry (BR-014). It is set by food_save_entry
-- (`personalFoodId` or `recipeId`, the caller's own), by the plan day command and by a saved meal line, kept by a copy
-- or repeat with the same values, and cleared once the name, basis, unit, label energy or a per-basis value changes,
-- as `catalog_product_id` is (BR-007).
alter table public.food_entries
  add column personal_food_id uuid,
  add column recipe_id uuid,
  add constraint food_entries_one_reference check (num_nonnulls(catalog_product_id, personal_food_id, recipe_id) <= 1),
  add constraint food_entries_personal_food foreign key (personal_food_id, client_id)
    references public.food_personal_foods (id, client_id) on delete set null (personal_food_id),
  add constraint food_entries_recipe foreign key (recipe_id, client_id)
    references public.food_recipes (id, client_id) on delete set null (recipe_id);
create index food_entries_personal_food on public.food_entries (personal_food_id) where personal_food_id is not null;
create index food_entries_recipe on public.food_entries (recipe_id) where recipe_id is not null;

alter table public.food_saved_meal_lines
  add column personal_food_id uuid,
  add column recipe_id uuid,
  add constraint food_saved_meal_lines_one_reference check (num_nonnulls(personal_food_id, recipe_id) <= 1),
  add constraint food_saved_meal_lines_personal_food foreign key (personal_food_id, client_id)
    references public.food_personal_foods (id, client_id) on delete set null (personal_food_id),
  add constraint food_saved_meal_lines_recipe foreign key (recipe_id, client_id)
    references public.food_recipes (id, client_id) on delete set null (recipe_id);
create index food_saved_meal_lines_personal_food on public.food_saved_meal_lines (personal_food_id)
  where personal_food_id is not null;
create index food_saved_meal_lines_recipe on public.food_saved_meal_lines (recipe_id) where recipe_id is not null;

-- The values a reference stands for.
create function private.food_entry_values(e public.food_entries) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_array(e.food_name, e.basis, e.energy_unit, e.label_energy_value, e.protein_per_basis,
    e.fat_per_basis, e.carbohydrate_per_basis, e.fibre_per_basis, e.sugars_per_basis, e.salt_per_basis,
    e.saturated_fat_per_basis, e.cholesterol_per_basis, e.sodium_per_basis);
$$;

-- A copy (copy or repeat) takes its source's reference while its values are the source's; a change of a value drops it.
create function private.food_entry_reference() returns trigger language plpgsql set search_path = '' as $$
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
      new.personal_food_id := src.personal_food_id;
      new.recipe_id := src.recipe_id;
    end if;
  end if;
  return new;
end $$;
create trigger food_entries_reference before insert or update on public.food_entries
  for each row execute function private.food_entry_reference();

-- `p_input` names at most one of the caller's own foods or recipes (a deleted food of theirs still counts).
create function private.food_reference(p_input jsonb, out o_food uuid, out o_recipe uuid, out o_error jsonb)
language plpgsql security definer set search_path = '' as $$
declare
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if p_input->>'personalFoodId' is not null and p_input->>'recipeId' is not null then
    o_error := private.err('invalid', '{"field":"reference","code":"one_of"}');
  elsif p_input->>'personalFoodId' is not null then
    if p_input->>'personalFoodId' ~* v_uuid then
      select id into o_food from public.food_personal_foods
       where id = (p_input->>'personalFoodId')::uuid and client_id = auth.uid() for key share;
    end if;
    if o_food is null then o_error := private.err('invalid', '{"field":"personalFoodId","code":"unknown"}'); end if;
  elsif p_input->>'recipeId' is not null then
    if p_input->>'recipeId' ~* v_uuid then
      select id into o_recipe from public.food_recipes
       where id = (p_input->>'recipeId')::uuid and client_id = auth.uid() for key share;
    end if;
    if o_recipe is null then o_error := private.err('invalid', '{"field":"recipeId","code":"unknown"}'); end if;
  end if;
end $$;
revoke all on function private.food_reference(jsonb) from public, anon, authenticated;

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
          else jsonb_build_object('catalogProductId', e.catalog_product_id) end
  || jsonb_strip_nulls(jsonb_build_object('personalFoodId', e.personal_food_id, 'recipeId', e.recipe_id));
$$;

create or replace function public.food_save_entry(p_operation_id uuid, p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_id uuid; v_basis text; v_copied uuid; v_route text; v_result jsonb;
  v_details record; v_product uuid; v_ref record;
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
  -- A label entry may name the caller's food or recipe (Task 145). A catalog entry names its product instead.
  select * into v_ref from private.food_reference(case when v_route = 'manual' then p_entry else '{}'::jsonb end);
  if v_ref.o_error is not null then return private.op_finish(p_operation_id, v_ref.o_error); end if;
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
    whole_portion_confirmed, journal_date, entry_zone, copied_from, catalog_product_id, personal_food_id, recipe_id,
    created_operation_id)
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
    (p_entry->>'journalDate')::date, p_entry->>'entryZone', v_copied, v_product, v_ref.o_food,
    v_ref.o_recipe, p_operation_id)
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
      || jsonb_strip_nulls(jsonb_build_object('personalFoodId', l.personal_food_id, 'recipeId', l.recipe_id))
      order by l.position)
      from public.food_saved_meal_lines l where l.meal_id = m.id), '[]'::jsonb));
$$;

create or replace function public.food_save_saved_meal(p_operation_id uuid, p_meal jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_line jsonb; v_pos integer := 0; v_id uuid; v_name text; cur public.food_saved_meals;
  v_basis text; v_result jsonb; v_ref record;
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
      saturated_fat_per_basis, cholesterol_per_basis, sodium_per_basis, personal_food_id, recipe_id)
    values (cur.id, auth.uid(), v_pos, nullif(btrim(v_line->>'foodName'), ''),
      trim_scale((v_line->>'labelEnergyValue')::numeric), v_line->>'energyUnit', v_basis,
      coalesce(v_line->>'preparationState', 'not_stated'), trim_scale((v_line->>'portionQuantity')::numeric),
      case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end,
      trim_scale(v_energies[v_pos]), (v_line->>'proteinPerBasis')::numeric, (v_line->>'fatPerBasis')::numeric,
      (v_line->>'carbohydratePerBasis')::numeric, (v_line->>'fibrePerBasis')::numeric,
      (v_line->>'sugarsPerBasis')::numeric, (v_line->>'saltPerBasis')::numeric,
      (v_line->>'saturatedFatPerBasis')::numeric, (v_line->>'cholesterolPerBasis')::numeric,
      (v_line->>'sodiumPerBasis')::numeric, (v_line->>'personalFoodId')::uuid, (v_line->>'recipeId')::uuid);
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
      created_operation_id, personal_food_id, recipe_id)
    values (auth.uid(), 'copy', l.food_name, l.label_energy_value, l.energy_unit, l.basis, l.preparation_state,
      l.portion_quantity, l.portion_measure, l.energy_value, l.protein_per_basis, l.fat_per_basis,
      l.carbohydrate_per_basis, l.fibre_per_basis, l.sugars_per_basis, l.salt_per_basis, l.saturated_fat_per_basis,
      l.cholesterol_per_basis, l.sodium_per_basis, false, p_journal_date, p_entry_zone,
      md5(p_operation_id::text || ':' || l.id::text)::uuid, l.personal_food_id, l.recipe_id)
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

create or replace function public.food_add_plan_day_to_diary(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_result jsonb; v_weekday integer; v_date date; v_zone text; cur public.food_meal_plans;
  i public.food_meal_plan_items; f public.food_personal_foods; rc public.food_recipes; t record;
  v_entry jsonb; v_check record; v_day jsonb := '[]'::jsonb; v_line record; v_id uuid;
  v_ids uuid[] := '{}';
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_no_values constant jsonb := '{"field":"reference","code":"no_values"}';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_add_plan_day_to_diary', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'planId', '') !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"planId","code":"invalid"}'));
  end if;
  if coalesce(p_input->>'weekday', '') !~ '^[1-7]$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekday","code":"invalid"}'));
  end if;
  v_weekday := (p_input->>'weekday')::integer;
  v_zone := p_input->>'entryZone';
  if not private.valid_zone(v_zone) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  -- The plan is held against a save while its day is read.
  select * into cur from public.food_meal_plans
   where id = (p_input->>'planId')::uuid and client_id = auth.uid() for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  v_date := cur.week_start + (v_weekday - 1);

  -- First pass: every item is turned into entry values and checked; nothing is written yet.
  for i in select * from public.food_meal_plan_items
            where plan_id = cur.id and weekday = v_weekday order by position loop
    if i.food_id is not null then
      select * into f from public.food_personal_foods where id = i.food_id and client_id = auth.uid() for share;
      if not found or f.deleted_at is not null then
        return private.op_finish(p_operation_id,
          private.err('invalid', v_no_values || jsonb_build_object('line', i.position)));
      end if;
      v_entry := jsonb_build_object('foodName', f.name, 'basis', f.basis, 'energyUnit', f.energy_unit,
        'labelEnergyValue', f.energy_value::text, 'proteinPerBasis', f.protein_per_basis::text,
        'fatPerBasis', f.fat_per_basis::text, 'carbohydratePerBasis', f.carbohydrate_per_basis::text);
    else
      select * into rc from public.food_recipes where id = i.recipe_id and client_id = auth.uid() for share;
      perform 1 from public.food_personal_foods p
        where p.id in (select g.food_id from public.food_recipe_ingredients g where g.recipe_id = i.recipe_id)
        for share;
      -- Batch totals times 100 (value per 100 g x grams), so each value is divided by the batch weight only once.
      select count(*) > 0 and bool_and(p.basis = 'per_100_g') and count(distinct p.energy_unit) = 1 as usable,
          min(p.energy_unit) as energy_unit, sum(p.energy_value * g.grams) as energy,
          case when count(p.protein_per_basis) = count(*) then sum(p.protein_per_basis * g.grams) end as protein,
          case when count(p.fat_per_basis) = count(*) then sum(p.fat_per_basis * g.grams) end as fat,
          case when count(p.carbohydrate_per_basis) = count(*)
            then sum(p.carbohydrate_per_basis * g.grams) end as carbohydrate
        into t
        from public.food_recipe_ingredients g
        join public.food_personal_foods p on p.id = g.food_id
       where g.recipe_id = i.recipe_id;
      if not coalesce(t.usable, false) then
        return private.op_finish(p_operation_id,
          private.err('invalid', v_no_values || jsonb_build_object('line', i.position)));
      end if;
      -- Rounded to 12 decimals: a tiny quotient has more decimals than an entry accepts (20).
      v_entry := jsonb_build_object('foodName', rc.name, 'basis', 'per_100_g', 'energyUnit', t.energy_unit,
        'labelEnergyValue', trim_scale(round(t.energy / rc.batch_weight_grams, 12))::text,
        'proteinPerBasis', trim_scale(round(t.protein / rc.batch_weight_grams, 12))::text,
        'fatPerBasis', trim_scale(round(t.fat / rc.batch_weight_grams, 12))::text,
        'carbohydratePerBasis', trim_scale(round(t.carbohydrate / rc.batch_weight_grams, 12))::text);
    end if;
    v_entry := v_entry || jsonb_build_object('portionQuantity', i.portion::text, 'journalDate', v_date);
    select * into v_check from private.food_validate(v_entry, 'copy');
    if v_check.o_error is not null then
      return private.op_finish(p_operation_id,
        jsonb_set(v_check.o_error, '{error,line}', to_jsonb(i.position)));
    end if;
    v_day := v_day || jsonb_build_array(v_entry || jsonb_build_object('itemId', i.id, 'mealSlotId', i.meal_slot_id,
      'energyValue', v_check.o_energy::text, 'personalFoodId', i.food_id, 'recipeId', i.recipe_id));
  end loop;
  if jsonb_array_length(v_day) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekday","code":"no_items"}'));
  end if;

  for v_line in select value as e from jsonb_array_elements(v_day) with ordinality order by ordinality loop
    insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
      preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
      carbohydrate_per_basis, whole_portion_confirmed, journal_date, entry_zone, created_operation_id,
      personal_food_id, recipe_id)
    values (auth.uid(), 'copy', v_line.e->>'foodName', trim_scale((v_line.e->>'labelEnergyValue')::numeric),
      v_line.e->>'energyUnit', v_line.e->>'basis', 'not_stated',
      trim_scale((v_line.e->>'portionQuantity')::numeric),
      case v_line.e->>'basis' when 'per_100_g' then 'g' else 'mL' end,
      trim_scale((v_line.e->>'energyValue')::numeric), (v_line.e->>'proteinPerBasis')::numeric,
      (v_line.e->>'fatPerBasis')::numeric, (v_line.e->>'carbohydratePerBasis')::numeric, false, v_date, v_zone,
      md5(p_operation_id::text || ':' || (v_line.e->>'itemId'))::uuid, (v_line.e->>'personalFoodId')::uuid,
      (v_line.e->>'recipeId')::uuid)
    returning id into v_id;
    if v_line.e->>'mealSlotId' is not null then
      insert into public.food_entry_details (entry_id, client_id, meal_slot_id)
      values (v_id, auth.uid(), (v_line.e->>'mealSlotId')::uuid);
    end if;
    v_ids := array_append(v_ids, v_id);
    perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
      'client_id', auth.uid(), 'entry_id', v_id), '{"route":"copy"}'::jsonb);
  end loop;

  select private.ok(jsonb_build_object('entries',
           jsonb_agg(private.food_entry_json(e) order by array_position(v_ids, e.id))))
    into v_result from public.food_entries e where e.id = any (v_ids);
  return private.op_finish(p_operation_id, v_result);
end $$;
