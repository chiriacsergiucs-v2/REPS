-- food_entries (WP-031..WP-035; F-006, F-014, F-017, F-032, F-033). Source: docs/flow-04/data-model.md §4.4 and the
-- food contracts C-FO-01..C-FO-07 (docs/flow-04/contracts.md §2.4). Every value is the client's label input; nothing is
-- converted (D-302) or preselected (D-301). E is computed here in numeric, exactly (D-408), and stored unrounded
-- (BR-006). Reads go through row-level security: the owner reads her rows; anyone else only through
-- private.can_read (BR-023; trainer reads arrive with WP-036). Writes go only through the four commands below.

create table public.food_entries (
  id                      uuid primary key default gen_random_uuid(),
  client_id               uuid not null references public.identity_profiles (id) on delete cascade,
  route                   text not null check (route in ('manual', 'energy_only', 'copy')),
  food_name               text check (food_name is null or char_length(btrim(food_name)) >= 1),
  label_energy_value      numeric not null check (label_energy_value >= 0),
  energy_unit             text not null check (energy_unit in ('kcal', 'kJ')),                   -- D-302
  basis                   text not null check (basis in ('per_100_g', 'per_100_ml', 'per_serving', 'whole_portion')),
  preparation_state       text check (preparation_state in ('as_sold', 'prepared', 'not_stated')),
  portion_quantity        numeric check (portion_quantity > 0),
  portion_measure         text check (portion_measure in ('g', 'mL', 'serving')),
  energy_value            numeric not null check (energy_value >= 0),
  protein_per_basis       numeric check (protein_per_basis >= 0),
  fat_per_basis           numeric check (fat_per_basis >= 0),
  carbohydrate_per_basis  numeric check (carbohydrate_per_basis >= 0),
  whole_portion_confirmed boolean not null default false,
  journal_date            date not null,
  entry_zone              text not null,
  copied_from             uuid references public.food_entries (id) on delete set null,
  replaced_by             uuid references public.food_entries (id),
  recorded_at             timestamptz not null default now(),
  updated_at              timestamptz,
  deleted_at              timestamptz,
  revision                integer not null default 1 check (revision >= 1),
  created_operation_id    uuid not null unique,
  -- BR-013 energy-only shape
  check ((route = 'energy_only') = (basis = 'whole_portion')),
  check (basis <> 'whole_portion' or (portion_quantity is null and portion_measure is null
         and preparation_state is null and whole_portion_confirmed and energy_value = label_energy_value)),
  -- BR-004 the portion is in the label's measure; BR-005 the state is recorded
  check (basis = 'whole_portion' or (preparation_state is not null and portion_quantity is not null and
         portion_measure = case basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end)),
  -- BR-001 E = V × P / Q, written as an exact numeric product (D-408)
  check (basis = 'whole_portion' or energy_value =
         label_energy_value * portion_quantity * case basis when 'per_serving' then 1 else 0.01 end),
  check (copied_from is null or route = 'copy'),
  check (replaced_by is null or (route = 'energy_only' and deleted_at is not null))
);
alter table public.food_entries enable row level security;
create index food_entries_client_day on public.food_entries (client_id, journal_date) where deleted_at is null;

grant select on public.food_entries to authenticated;
create policy food_entries_owner_or_granted on public.food_entries
  for select to authenticated using (
    client_id = (select auth.uid())
    or (deleted_at is null and private.can_read((select auth.uid()), client_id, 'nutrition', journal_date)));

-- Owner-only totals (BR-012, D-409). Trainers get no aggregate (BR-025, AC-F003-04): the view filters on the caller.
create view public.food_day_totals with (security_invoker = true) as
  select journal_date, energy_unit, sum(energy_value) as total_unrounded, count(*) as entry_count
  from public.food_entries
  where client_id = (select auth.uid()) and deleted_at is null
  group by journal_date, energy_unit;
grant select on public.food_day_totals to authenticated;

-- The FoodEntry value of the contracts (camelCase; decimals as canonical text so the device never reads a binary
-- float, D-408).
create function private.food_entry_json(e public.food_entries) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id, 'clientId', e.client_id, 'route', e.route, 'foodName', e.food_name,
    'labelEnergyValue', trim_scale(e.label_energy_value)::text, 'energyUnit', e.energy_unit, 'basis', e.basis,
    'preparationState', e.preparation_state, 'portionQuantity', trim_scale(e.portion_quantity)::text,
    'portionMeasure', e.portion_measure, 'energyValue', trim_scale(e.energy_value)::text,
    'proteinPerBasis', trim_scale(e.protein_per_basis)::text, 'fatPerBasis', trim_scale(e.fat_per_basis)::text,
    'carbohydratePerBasis', trim_scale(e.carbohydrate_per_basis)::text, 'journalDate', e.journal_date,
    'entryZone', e.entry_zone, 'copiedFrom', e.copied_from, 'replacedBy', e.replaced_by,
    'recordedAt', e.recorded_at, 'updatedAt', e.updated_at, 'deletedAt', e.deleted_at, 'revision', e.revision);
$$;

-- Validation shared by the commands; mirrors food/model validateFoodEntryInput (TV-001..TV-014, ADR-012). Returns the
-- error value (o_error) or the computed E (o_energy). p_route is the route the entry is checked as.
create function private.food_validate(p_entry jsonb, p_route text, out o_error jsonb, out o_energy numeric)
language plpgsql immutable set search_path = '' as $$
declare
  v_v numeric; v_p numeric; v_basis text := p_entry->>'basis';
begin
  if coalesce(p_route, '') not in ('manual', 'energy_only', 'copy') then
    o_error := private.err('invalid', '{"field":"route","code":"required"}'); return;
  end if;
  if coalesce((p_entry->>'proteinPerBasis')::numeric, 0) < 0 or coalesce((p_entry->>'fatPerBasis')::numeric, 0) < 0
     or coalesce((p_entry->>'carbohydratePerBasis')::numeric, 0) < 0 then
    o_error := private.err('invalid', '{"field":"macros","code":"non_negative"}'); return;
  end if;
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

-- C-FO-01 saveFoodEntry (F-006, F-014, F-032, F-033; SM-4 rows 3, 5-8).
create function public.food_save_entry(p_operation_id uuid, p_entry jsonb)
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
    carbohydrate_per_basis, whole_portion_confirmed, journal_date, entry_zone, copied_from, created_operation_id)
  values (auth.uid(), v_route, nullif(btrim(p_entry->>'foodName'), ''),
    trim_scale((p_entry->>'labelEnergyValue')::numeric), p_entry->>'energyUnit', v_basis,
    case when v_basis = 'whole_portion' then null else coalesce(p_entry->>'preparationState', 'not_stated') end,
    trim_scale((p_entry->>'portionQuantity')::numeric),
    case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' when 'per_serving' then 'serving' end,
    trim_scale(v_check.o_energy), (p_entry->>'proteinPerBasis')::numeric, (p_entry->>'fatPerBasis')::numeric,
    (p_entry->>'carbohydratePerBasis')::numeric, v_basis = 'whole_portion',
    (p_entry->>'journalDate')::date, p_entry->>'entryZone', v_copied, p_operation_id)
  returning id into v_id;

  perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'entry_id', v_id),
    jsonb_strip_nulls(jsonb_build_object('route', v_route, 'elapsed_ms', (p_entry->>'elapsedMs')::bigint)));
  select private.ok(private.food_entry_json(e)) into v_result from public.food_entries e where e.id = v_id;
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-02 reviseFoodEntry (BR-007, BR-009, BR-011, BR-020): route, copied_from, entry_zone and recorded_at unchanged.
create function public.food_revise_entry(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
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
    journal_date = (p_entry->>'journalDate')::date,
    updated_at = now(),
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(private.food_entry_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-03 deleteFoodEntry and C-FO-04 undoDeleteFoodEntry (D-342, D-407): a soft delete restored by the same command.
create function public.food_set_entry_deleted(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_entries; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then                                                                  -- D-431
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_entry_deleted', jsonb_build_object('entryId', p_entry_id,
    'baseRevision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;

  select * into cur from public.food_entries where id = p_entry_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.replaced_by is not null then                                                              -- BR-013
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"route","code":"replaced"}'));
  end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.food_entry_json(cur))));
  end if;
  update public.food_entries set
    deleted_at = case when p_deleted then now() end,
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(private.food_entry_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-05 replaceEnergyOnlyEntry (BR-013, D-341, TV-032): the detailed entry is inserted and the energy-only entry
-- removed in one transaction; any failure leaves the energy-only entry as it was (F-033 Failure recovery).
create function public.food_replace_energy_only(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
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
    carbohydrate_per_basis, whole_portion_confirmed, journal_date, entry_zone, created_operation_id)
  values (auth.uid(), 'manual', nullif(btrim(p_entry->>'foodName'), ''),
    trim_scale((p_entry->>'labelEnergyValue')::numeric), p_entry->>'energyUnit', v_basis,
    coalesce(p_entry->>'preparationState', 'not_stated'), trim_scale((p_entry->>'portionQuantity')::numeric),
    case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end,
    trim_scale(v_check.o_energy), (p_entry->>'proteinPerBasis')::numeric, (p_entry->>'fatPerBasis')::numeric,
    (p_entry->>'carbohydratePerBasis')::numeric, false, (p_entry->>'journalDate')::date, p_entry->>'entryZone',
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

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.food_save_entry(uuid, jsonb) to authenticated;
grant execute on function public.food_revise_entry(uuid, uuid, integer, jsonb) to authenticated;
grant execute on function public.food_set_entry_deleted(uuid, uuid, integer, boolean) to authenticated;
grant execute on function public.food_replace_energy_only(uuid, uuid, integer, jsonb) to authenticated;
