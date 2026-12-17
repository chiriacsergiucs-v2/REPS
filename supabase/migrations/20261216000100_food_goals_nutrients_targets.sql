-- Goals, nutrient values and targets (WP-096, WP-097, WP-098; F-093, F-094, F-095). Source: docs/flow-04/data-model.md
-- §4.4 (goals, nutrient values and targets), contracts C-FO-22..C-FO-31, ADR-026, D-482..D-485. Forward-only: six nullable
-- nutrient columns on food_entries, food_goals, food_nutrient_targets and the commands below. Targets are owner-only; a
-- goal is written by the client, or by a trainer only through food_set_trainer_goal after an active nutrition grant.

alter table public.food_entries
  add column fibre_per_basis          numeric check (fibre_per_basis >= 0),            -- g, null = not entered (AC-F094-02)
  add column sugars_per_basis         numeric check (sugars_per_basis >= 0),           -- g
  add column salt_per_basis           numeric check (salt_per_basis >= 0),             -- g
  add column saturated_fat_per_basis  numeric check (saturated_fat_per_basis >= 0),    -- g
  add column cholesterol_per_basis    numeric check (cholesterol_per_basis >= 0),      -- mg
  add column sodium_per_basis         numeric check (sodium_per_basis >= 0);           -- mg

-- The FoodEntry value of the contracts, now with the six optional nutrient fields (null = unknown, never 0).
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
    'recordedAt', e.recorded_at, 'updatedAt', e.updated_at, 'deletedAt', e.deleted_at, 'revision', e.revision);
$$;

create or replace function private.food_validate(p_entry jsonb, p_route text, out o_error jsonb, out o_energy numeric)
language plpgsql immutable set search_path = '' as $$
declare
  v_v numeric; v_p numeric; v_basis text := p_entry->>'basis'; v_k text;
begin
  if coalesce(p_route, '') not in ('manual', 'energy_only', 'copy') then
    o_error := private.err('invalid', '{"field":"route","code":"required"}'); return;
  end if;
  if coalesce((p_entry->>'proteinPerBasis')::numeric, 0) < 0 or coalesce((p_entry->>'fatPerBasis')::numeric, 0) < 0
     or coalesce((p_entry->>'carbohydratePerBasis')::numeric, 0) < 0 then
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
  if v_v is null or v_v < 0 then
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
    if v_p is null or v_p <= 0 then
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


create or replace function public.food_save_entry(p_operation_id uuid, p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_id uuid; v_basis text; v_copied uuid; v_route text; v_result jsonb;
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

  perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'entry_id', v_id),
    jsonb_strip_nulls(jsonb_build_object('route', v_route, 'elapsed_ms', (p_entry->>'elapsedMs')::bigint)));
  select private.ok(private.food_entry_json(e)) into v_result from public.food_entries e where e.id = v_id;
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_revise_entry(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; cur public.food_entries; v_basis text; v_result jsonb;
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
    updated_at = now(),
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(private.food_entry_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_replace_energy_only(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; cur public.food_entries; v_id uuid; v_basis text; v_result jsonb;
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
  update public.food_entries set deleted_at = now(), replaced_by = v_id, revision = cur.revision + 1
  where id = cur.id;

  perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'entry_id', v_id),
    jsonb_strip_nulls(jsonb_build_object('route', 'manual', 'elapsed_ms', (p_entry->>'elapsedMs')::bigint)));
  select private.ok(jsonb_build_object('replacement', private.food_entry_json(e), 'replacedId', cur.id))
    into v_result from public.food_entries e where e.id = v_id;
  return private.op_finish(p_operation_id, v_result);
end $$;



-- C-FO-08 getClientFoodDay returns the nutrient values with each entry (AC-F094-06); security invoker keeps the row
-- policy (canRead nutrition) in charge.
create or replace function public.food_get_client_day(p_client_id uuid, p_date date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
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
    order by e.recorded_at, e.id), '[]'::jsonb)
  from public.food_entries e
  where e.client_id = p_client_id and e.journal_date = p_date and e.deleted_at is null;
$$;


-- C-FO-28 food_day_nutrients (AC-F094-04): per journal date and nutrient, the total of value × portion per basis (the
-- same factors as energy, BR-001) over the live entries that entered the value, and the entries with and without it.
-- An energy-only entry has no per-basis value, so it counts as without. Owner-only: the view filters on the caller.
create view public.food_day_nutrients with (security_invoker = true) as
  select e.journal_date, n.nutrient,
    coalesce(sum(n.value * e.portion_quantity * case e.basis when 'per_serving' then 1 else 0.01 end)
      filter (where n.value is not null and e.portion_quantity is not null), 0) as total_unrounded,
    count(*) filter (where n.value is not null and e.portion_quantity is not null) as entries_with_value,
    count(*) filter (where n.value is null or e.portion_quantity is null) as entries_without
  from public.food_entries e
  cross join lateral (values
    ('fibre', e.fibre_per_basis), ('sugars', e.sugars_per_basis), ('salt', e.salt_per_basis),
    ('saturatedFat', e.saturated_fat_per_basis), ('cholesterol', e.cholesterol_per_basis),
    ('sodium', e.sodium_per_basis)) as n(nutrient, value)
  where e.client_id = (select auth.uid()) and e.deleted_at is null
  group by e.journal_date, n.nutrient;
grant select on public.food_day_nutrients to authenticated;

-- F-093 goals (ADR-026, D-482, D-485). A row is the client's own goal (set_by = client_id) or a trainer's goal for the
-- client (set_by = the trainer). Rows are written only by the commands below.
create table public.food_goals (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  set_by               uuid not null references public.identity_profiles (id) on delete cascade,
  effective_from       date not null,
  energy_value         numeric not null check (energy_value > 0),
  energy_unit          text not null check (energy_unit in ('kcal', 'kJ')),
  protein_g            numeric check (protein_g >= 0),
  fat_g                numeric check (fat_g >= 0),
  carbohydrate_g       numeric check (carbohydrate_g >= 0),
  revision             integer not null default 1 check (revision >= 1),
  created_at           timestamptz not null default now(),
  created_operation_id uuid not null unique
);
alter table public.food_goals enable row level security;
create index food_goals_client_start on public.food_goals (client_id, effective_from desc);
grant select on public.food_goals to authenticated;
-- The client reads her own rows here; her view of a trainer's goal goes through food_get_goals, which checks the grant.
-- A trainer reads the rows of a client only while canRead(nutrition) holds (BR-023, AC-F093-08).
create policy food_goals_owner_or_granted on public.food_goals
  for select to authenticated using (
    (client_id = (select auth.uid()) and set_by = client_id)
    or (client_id <> (select auth.uid()) and private.can_read((select auth.uid()), client_id, 'nutrition', effective_from)));

create function private.goal_json(g public.food_goals) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('id', g.id, 'clientId', g.client_id, 'setBy', g.set_by,
    'energy', jsonb_build_object('value', trim_scale(g.energy_value)::text, 'unit', g.energy_unit),
    'proteinG', trim_scale(g.protein_g)::text, 'fatG', trim_scale(g.fat_g)::text,
    'carbohydrateG', trim_scale(g.carbohydrate_g)::text, 'effectiveFrom', g.effective_from, 'revision', g.revision);
$$;

-- Validation shared by both goal commands: energy above zero in kcal or kJ, optional macros of zero or more.
create function private.goal_validate(p_input jsonb) returns jsonb language plpgsql immutable
set search_path = '' as $$
declare
  v_k text;
begin
  if coalesce(p_input->'energy'->>'value', '') !~ '^[0-9]+(\.[0-9]+)?$'
     or (p_input->'energy'->>'value')::numeric <= 0 then
    return private.err('invalid', '{"field":"energy","code":"required_positive"}');
  end if;
  if coalesce(p_input->'energy'->>'unit', '') not in ('kcal', 'kJ') then
    return private.err('invalid', '{"field":"energy","code":"unit_required"}');
  end if;
  foreach v_k in array array['proteinG', 'fatG', 'carbohydrateG'] loop
    if p_input->>v_k is not null and p_input->>v_k !~ '^[0-9]+(\.[0-9]+)?$' then
      return private.err('invalid', jsonb_build_object('field', v_k, 'code', 'non_negative'));
    end if;
  end loop;
  if p_input->>'effectiveFrom' is null then
    return private.err('invalid', '{"field":"effectiveFrom","code":"required"}');
  end if;
  perform (p_input->>'effectiveFrom')::date;
  return null;
end $$;

-- C-FO-22 saveGoal (AC-F093-01..03): the client's own goal.
create function public.food_save_goal(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_error jsonb; cur public.food_goals; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_goal', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;
  v_error := private.goal_validate(coalesce(p_input, '{}'::jsonb));
  if v_error is not null then return private.op_finish(p_operation_id, v_error); end if;
  insert into public.food_goals (client_id, set_by, effective_from, energy_value, energy_unit, protein_g, fat_g,
    carbohydrate_g, created_operation_id)
  values (auth.uid(), auth.uid(), (p_input->>'effectiveFrom')::date,
    trim_scale((p_input->'energy'->>'value')::numeric), p_input->'energy'->>'unit',
    (p_input->>'proteinG')::numeric, (p_input->>'fatG')::numeric, (p_input->>'carbohydrateG')::numeric,
    p_operation_id)
  returning * into cur;
  v_result := private.ok(private.goal_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-23 saveTrainerGoal (AC-F093-06, AC-F093-07): a separate record set by the trainer, never the client's own row.
-- The active nutrition grant is decided here, in the database (ADR-009, ADR-026).
create function public.food_set_trainer_goal(p_operation_id uuid, p_client_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_error jsonb; cur public.food_goals; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_client_id is null then return private.err('invalid', '{"field":"clientId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_trainer_goal', jsonb_build_object('clientId', p_client_id,
    'input', coalesce(p_input, '{}'::jsonb)));
  if v_prior is not null then return v_prior; end if;
  v_error := private.goal_validate(coalesce(p_input, '{}'::jsonb));
  if v_error is not null then return private.op_finish(p_operation_id, v_error); end if;
  if p_client_id = auth.uid()
     or not private.can_read(auth.uid(), p_client_id, 'nutrition', (p_input->>'effectiveFrom')::date) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  insert into public.food_goals (client_id, set_by, effective_from, energy_value, energy_unit, protein_g, fat_g,
    carbohydrate_g, created_operation_id)
  values (p_client_id, auth.uid(), (p_input->>'effectiveFrom')::date,
    trim_scale((p_input->'energy'->>'value')::numeric), p_input->'energy'->>'unit',
    (p_input->>'proteinG')::numeric, (p_input->>'fatG')::numeric, (p_input->>'carbohydrateG')::numeric,
    p_operation_id)
  returning * into cur;
  v_result := private.ok(private.goal_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-24 getGoals: the caller's own goals and the goals trainers set for her while that trainer's nutrition grant
-- stands (AC-F093-06, AC-F093-07). Newest start first. A revoked grant hides the trainer rows at once.
create function public.food_get_goals()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.goal_json(g) order by g.effective_from desc, g.created_at desc), '[]'::jsonb)
  from public.food_goals g
  where g.client_id = auth.uid()
    and (g.set_by = g.client_id
      or exists (
        select 1
        from public.consent_relationships r
        cross join lateral (
          select c.state from public.consent_grant_versions c
          where c.relationship_id = r.id and c.category = 'nutrition'
          order by c.version desc limit 1) cur
        where r.client_id = g.client_id and r.trainer_id = g.set_by and r.state = 'accepted'
          and cur.state = 'shared'));
$$;

-- F-095 targets (ADR-026, D-484): owner-only; absolute units; the unit follows the nutrient.
create table public.food_nutrient_targets (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  nutrient             text not null check (nutrient in ('fibre', 'sugars', 'salt', 'saturatedFat', 'cholesterol',
                                                         'sodium', 'water')),
  amount               numeric not null check (amount > 0),
  unit                 text not null check (unit in ('g', 'mg', 'ml')),
  weekday              smallint check (weekday between 1 and 7),
  effective_from       date not null,
  revision             integer not null default 1 check (revision >= 1),
  created_at           timestamptz not null default now(),
  created_operation_id uuid not null unique,
  check (unit = case when nutrient in ('cholesterol', 'sodium') then 'mg' when nutrient = 'water' then 'ml' else 'g' end)
);
alter table public.food_nutrient_targets enable row level security;
create index food_nutrient_targets_client on public.food_nutrient_targets (client_id, effective_from desc);
grant select on public.food_nutrient_targets to authenticated;
create policy food_nutrient_targets_owner on public.food_nutrient_targets
  for select to authenticated using (client_id = (select auth.uid()));

create function private.target_json(t public.food_nutrient_targets) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'clientId', t.client_id, 'nutrient', t.nutrient,
    'amount', trim_scale(t.amount)::text, 'unit', t.unit, 'weekday', t.weekday, 'effectiveFrom', t.effective_from,
    'revision', t.revision);
$$;

-- C-FO-29 saveNutrientTarget (AC-F095-01..03).
create function public.food_save_target(p_operation_id uuid, p_input jsonb)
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
  if coalesce(p_input->>'amount', '') !~ '^[0-9]+(\.[0-9]+)?$' or (p_input->>'amount')::numeric <= 0 then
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

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.food_save_goal(uuid, jsonb) to authenticated;
grant execute on function public.food_set_trainer_goal(uuid, uuid, jsonb) to authenticated;
grant execute on function public.food_get_goals() to authenticated;
grant execute on function public.food_save_target(uuid, jsonb) to authenticated;
