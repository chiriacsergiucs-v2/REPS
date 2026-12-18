-- food_saved_meals and food_saved_meal_lines (Task 147, PT-208; F-005 saved meals). Source: ADR-025 (one additive
-- owner-only food pattern, cited, no ADR of its own: own row type, `client_id`, row-level security, commands with an
-- operation id), ADR-010 (idempotent commands), ADR-012 (errors are values), contracts C-FO-35 and C-FO-36.
-- Question 100 (owner, 2026-12-17): a saved meal is a reusable template of foods and portions, logged in one tap; the
-- register's meal group stays only the diary slot. So there is no meal-group column here and no link to personal foods.
--
-- Owner-only: no trainer policy and no private.can_read call exist on either table (AC 1). Reads go through
-- row-level security; writes go only through the two commands below, each with an operation receipt.
--
-- A line holds the label values and the portion exactly as `food_entries` does (D-301, D-302: nothing converted,
-- nothing preselected). `food_log_saved_meal` copies the lines as stored values into new `food_entries` rows of route
-- `copy` in one transaction, so editing the saved meal later never changes a logged entry (AC 4). The explicit-save rule
-- for copies (BR-014) is not weakened: this command is the explicit Save of the tap, its own rule (as
-- `food_repeat_entry` is for the repeat). Same operation id: the first result is returned and nothing is written twice
-- (AC 2); a new operation id writes the lines again as separate entries (AC 3).

create table public.food_saved_meals (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  name                 text not null check (char_length(btrim(name)) >= 1),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz,
  revision             integer not null default 1 check (revision >= 1),
  created_operation_id uuid not null unique
);
alter table public.food_saved_meals enable row level security;
create index food_saved_meals_client on public.food_saved_meals (client_id);                  -- T-199
grant select on public.food_saved_meals to authenticated;
create policy food_saved_meals_owner on public.food_saved_meals
  for select to authenticated using (client_id = (select auth.uid()));

create table public.food_saved_meal_lines (
  id                      uuid primary key default gen_random_uuid(),
  meal_id                 uuid not null references public.food_saved_meals (id) on delete cascade,
  client_id               uuid not null references public.identity_profiles (id) on delete cascade,
  position                integer not null check (position >= 1),
  food_name               text check (food_name is null or char_length(btrim(food_name)) >= 1),
  label_energy_value      numeric not null check (label_energy_value >= 0),
  energy_unit             text not null check (energy_unit in ('kcal', 'kJ')),                  -- D-302
  basis                   text not null check (basis in ('per_100_g', 'per_100_ml', 'per_serving')),
  preparation_state       text not null check (preparation_state in ('as_sold', 'prepared', 'not_stated')),
  portion_quantity        numeric not null check (portion_quantity > 0),
  portion_measure         text not null check (portion_measure in ('g', 'mL', 'serving')),
  energy_value            numeric not null check (energy_value >= 0),
  protein_per_basis       numeric check (protein_per_basis >= 0),
  fat_per_basis           numeric check (fat_per_basis >= 0),
  carbohydrate_per_basis  numeric check (carbohydrate_per_basis >= 0),
  fibre_per_basis         numeric check (fibre_per_basis >= 0),
  sugars_per_basis        numeric check (sugars_per_basis >= 0),
  salt_per_basis          numeric check (salt_per_basis >= 0),
  saturated_fat_per_basis numeric check (saturated_fat_per_basis >= 0),
  cholesterol_per_basis   numeric check (cholesterol_per_basis >= 0),
  sodium_per_basis        numeric check (sodium_per_basis >= 0),
  unique (meal_id, position),
  -- BR-004 the portion is in the label's measure; BR-001 E = V x P / Q as an exact numeric product (D-408)
  check (portion_measure = case basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end),
  check (energy_value = label_energy_value * portion_quantity * case basis when 'per_serving' then 1 else 0.01 end)
);
alter table public.food_saved_meal_lines enable row level security;
create index food_saved_meal_lines_client on public.food_saved_meal_lines (client_id);        -- T-199
grant select on public.food_saved_meal_lines to authenticated;
create policy food_saved_meal_lines_owner on public.food_saved_meal_lines
  for select to authenticated using (client_id = (select auth.uid()));

-- The SavedMeal value of the contracts (camelCase; decimals as canonical text, D-408). Lines in position order.
create function private.saved_meal_json(m public.food_saved_meals) returns jsonb language sql stable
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
      'sodiumPerBasis', trim_scale(l.sodium_per_basis)::text) order by l.position)
      from public.food_saved_meal_lines l where l.meal_id = m.id), '[]'::jsonb));
$$;

-- C-FO-38 saveSavedMeal. p_meal = { mealId?, baseRevision?, name, lines: [label entry input without a date] }.
-- Without `mealId` a meal is created; with it the caller's meal is replaced whole (name and lines), `baseRevision`
-- required (D-431), a mismatch is `stale_revision`. Each line is checked by the same validation as a food entry
-- (private.food_validate, route manual), so a bad line is a typed `invalid` naming the field and `line` (QG-15) and
-- nothing is stored. An energy-only line is refused: a saved line always carries a label basis (BR-002, D-301).
create function public.food_save_saved_meal(p_operation_id uuid, p_meal jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_line jsonb; v_pos integer := 0; v_id uuid; v_name text; cur public.food_saved_meals;
  v_basis text; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_saved_meal', coalesce(p_meal, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(coalesce(p_meal->>'name', ''));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if jsonb_typeof(p_meal->'lines') is distinct from 'array' or jsonb_array_length(p_meal->'lines') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"lines","code":"required"}'));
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
  end loop;

  if p_meal ? 'mealId' then
    if p_meal->>'baseRevision' is null then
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
    select * into v_check from private.food_validate(v_line || '{"journalDate":"2000-01-01"}'::jsonb, 'manual');
    insert into public.food_saved_meal_lines (meal_id, client_id, position, food_name, label_energy_value,
      energy_unit, basis, preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis,
      fat_per_basis, carbohydrate_per_basis, fibre_per_basis, sugars_per_basis, salt_per_basis,
      saturated_fat_per_basis, cholesterol_per_basis, sodium_per_basis)
    values (cur.id, auth.uid(), v_pos, nullif(btrim(v_line->>'foodName'), ''),
      trim_scale((v_line->>'labelEnergyValue')::numeric), v_line->>'energyUnit', v_basis,
      coalesce(v_line->>'preparationState', 'not_stated'), trim_scale((v_line->>'portionQuantity')::numeric),
      case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end,
      trim_scale(v_check.o_energy), (v_line->>'proteinPerBasis')::numeric, (v_line->>'fatPerBasis')::numeric,
      (v_line->>'carbohydratePerBasis')::numeric, (v_line->>'fibrePerBasis')::numeric,
      (v_line->>'sugarsPerBasis')::numeric, (v_line->>'saltPerBasis')::numeric,
      (v_line->>'saturatedFatPerBasis')::numeric, (v_line->>'cholesterolPerBasis')::numeric,
      (v_line->>'sodiumPerBasis')::numeric);
  end loop;

  v_result := private.ok(private.saved_meal_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-39 logSavedMeal. Expands the caller's saved meal into one `copy` entry per line on `p_journal_date`, in one
-- transaction; any failure stores nothing. Each entry's `created_operation_id` is derived from the operation id and
-- the line, so the unique receipt column still names one row. A retry with the same operation id answers the first
-- result (`op_begin`); the same id with another meal, date or zone is `operation_conflict`. The saved meal of another
-- account, or a missing one, is `not_found` with no content. The health-consent gate of `op_begin` applies (food_).
create function public.food_log_saved_meal(p_operation_id uuid, p_meal_id uuid, p_journal_date date,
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
      created_operation_id)
    values (auth.uid(), 'copy', l.food_name, l.label_energy_value, l.energy_unit, l.basis, l.preparation_state,
      l.portion_quantity, l.portion_measure, l.energy_value, l.protein_per_basis, l.fat_per_basis,
      l.carbohydrate_per_basis, l.fibre_per_basis, l.sugars_per_basis, l.salt_per_basis, l.saturated_fat_per_basis,
      l.cholesterol_per_basis, l.sodium_per_basis, false, p_journal_date, p_entry_zone,
      md5(p_operation_id::text || ':' || l.id::text)::uuid)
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

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_save_saved_meal(uuid, jsonb) to authenticated;
grant execute on function public.food_log_saved_meal(uuid, uuid, date, text) to authenticated;
