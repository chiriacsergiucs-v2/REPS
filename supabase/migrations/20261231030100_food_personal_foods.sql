-- food_personal_foods and food_save_personal_food (Task 139, PT-200; PF-004 custom foods, F-099). Sources: ADR-035
-- (owner decision 2026-12-20, G5: trainer read through `private.can_read` and the nutrition grant, amends ADR-025 rule 1
-- for this table only), ADR-009 (authorization in the database), ADR-010 (idempotent commands), ADR-012 (errors are
-- values), ADR-025 (additive food table pattern), contract C-FO-60.
--
-- A personal food is a client's own food with values per 100 g or per 100 mL (the basis is required, never preselected,
-- D-301; mass and volume are never crossed, BR-004). Nothing is converted (D-302), nothing is clamped (ADR-012).
-- Reads go through row-level security; there is no insert, update or delete policy and no table grant besides select,
-- so writes go only through `food_save_personal_food`.
--
-- Trainer read (ADR-035 decisions 2, 3, 5, 6): a trainer reads a client's current, non-deleted rows only when
-- `private.can_read(trainer, client, 'nutrition', entry_date)` allows it; no grant, a revoked grant or a non-accepted
-- relationship returns nothing. No trainer write (BR-046). `entry_date` is the civil date of `created_at`, written once
-- when the row is inserted and never derived again (ADR-013). ADR-035 leaves the time zone for that date open and the
-- repo states none; this command does not guess one: the caller sends `entryZone` (an IANA zone, the same field
-- `food_entries` carries) and the date is taken in it at insert. The owner is asked to confirm this choice (Task 139
-- history). A soft-deleted row (`deleted_at`) is invisible to a trainer; no command sets it yet, and no history of
-- superseded values is kept (a revision replaces the row), so a trainer never reads an older value.

create table public.food_personal_foods (
  id                      uuid primary key default gen_random_uuid(),
  client_id               uuid not null references public.identity_profiles (id) on delete cascade,
  name                    text not null check (char_length(btrim(name)) >= 1),
  basis                   text not null check (basis in ('per_100_g', 'per_100_ml')),
  energy_unit             text not null check (energy_unit in ('kcal', 'kJ')),                    -- D-302
  energy_value            numeric not null check (energy_value >= 0),                             -- per 100 g or 100 mL
  protein_per_basis       numeric check (protein_per_basis >= 0),
  fat_per_basis           numeric check (fat_per_basis >= 0),
  carbohydrate_per_basis  numeric check (carbohydrate_per_basis >= 0),
  entry_zone              text not null,
  entry_date              date not null,                                                          -- ADR-035 decision 5
  created_at              timestamptz not null default now(),
  updated_at              timestamptz,
  deleted_at              timestamptz,
  revision                integer not null default 1 check (revision >= 1),
  created_operation_id    uuid not null unique
);
alter table public.food_personal_foods enable row level security;
create index food_personal_foods_client on public.food_personal_foods (client_id);               -- T-199
grant select on public.food_personal_foods to authenticated;
create policy food_personal_foods_owner_or_granted on public.food_personal_foods
  for select to authenticated using (
    client_id = (select auth.uid())
    or (deleted_at is null and private.can_read((select auth.uid()), client_id, 'nutrition', entry_date)));

-- The PersonalFood value of the contracts (camelCase; decimals as canonical text, D-408).
create function private.personal_food_json(f public.food_personal_foods) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('id', f.id, 'clientId', f.client_id, 'name', f.name, 'basis', f.basis,
    'energyUnit', f.energy_unit, 'energyValue', trim_scale(f.energy_value)::text,
    'proteinPerBasis', trim_scale(f.protein_per_basis)::text, 'fatPerBasis', trim_scale(f.fat_per_basis)::text,
    'carbohydratePerBasis', trim_scale(f.carbohydrate_per_basis)::text,
    'entryDate', f.entry_date, 'createdAt', f.created_at, 'updatedAt', f.updated_at, 'revision', f.revision);
$$;

-- C-FO-60 savePersonalFood. p_food = { foodId?, baseRevision?, name, basis, energyUnit, energyValue, proteinPerBasis?,
-- fatPerBasis?, carbohydratePerBasis?, entryZone (required without foodId) }. Without `foodId` a food is created; with
-- it the caller's food is replaced whole, `baseRevision` required (D-431), a mismatch is `stale_revision` with the
-- current value. A refusal is a typed `invalid` naming the field and stores nothing. The actor is the session account.
create function public.food_save_personal_food(p_operation_id uuid, p_food jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_basis text; v_unit text; v_k text; v_energy numeric; v_date date;
  cur public.food_personal_foods; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_personal_food', coalesce(p_food, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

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
  if coalesce(p_food->>'energyValue', '') !~ '^[0-9]+(\.[0-9]+)?$' then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"energyValue","code":"required_non_negative"}'));
  end if;
  v_energy := (p_food->>'energyValue')::numeric;
  foreach v_k in array array['proteinPerBasis', 'fatPerBasis', 'carbohydratePerBasis'] loop
    if p_food->>v_k is not null and p_food->>v_k !~ '^[0-9]+(\.[0-9]+)?$' then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_k, 'code', 'non_negative')));
    end if;
  end loop;

  if p_food ? 'foodId' then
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
    update public.food_personal_foods set name = v_name, basis = v_basis, energy_unit = v_unit,
      energy_value = trim_scale(v_energy), protein_per_basis = (p_food->>'proteinPerBasis')::numeric,
      fat_per_basis = (p_food->>'fatPerBasis')::numeric,
      carbohydrate_per_basis = (p_food->>'carbohydratePerBasis')::numeric,
      updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    if not private.valid_zone(p_food->>'entryZone') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
    end if;
    v_date := (now() at time zone (p_food->>'entryZone'))::date;                               -- ADR-035 decision 5
    insert into public.food_personal_foods (client_id, name, basis, energy_unit, energy_value, protein_per_basis,
      fat_per_basis, carbohydrate_per_basis, entry_zone, entry_date, created_operation_id)
    values (auth.uid(), v_name, v_basis, v_unit, trim_scale(v_energy), (p_food->>'proteinPerBasis')::numeric,
      (p_food->>'fatPerBasis')::numeric, (p_food->>'carbohydratePerBasis')::numeric, p_food->>'entryZone', v_date,
      p_operation_id)
    returning * into cur;
  end if;

  v_result := private.ok(private.personal_food_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_save_personal_food(uuid, jsonb) to authenticated;
