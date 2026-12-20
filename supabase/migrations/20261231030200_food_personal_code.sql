-- food_personal_foods.code and the extended food_save_personal_food (Task 290, PT-542; PF-112 manual code for a personal
-- food). Sources: Task 289 `validateCode` (GTIN-8, 12, 13 and 14 with the GS1 mod-10 check digit, the same rule in SQL
-- here), ADR-035 and ADR-025 (the table and its owner and trainer read are unchanged), ADR-012 (typed errors, QG-15).
-- The owner's confirmation of the accepted code formats is still open (Task 289 history); this migration applies the
-- rule exactly as Task 289 wrote it and invents no other.
-- Additive and forward-only: one nullable column, one partial unique index, one function replaced. Existing rows keep
-- `code` null and are unchanged (T-204). A code is unique per client among live rows; another client may use the same
-- code. The code is stored as typed, never trimmed, padded or coerced (as Task 289).

alter table public.food_personal_foods add column code text;
create unique index food_personal_foods_client_code on public.food_personal_foods (client_id, code)
  where code is not null and deleted_at is null;

-- The check Task 289 wrote in TypeScript. Returns null when valid, else the first problem: characters, length, digit.
create function private.gtin_problem(p_code text) returns text language plpgsql immutable set search_path = '' as $$
declare
  v_sum integer := 0; v_body text; v_i integer;
begin
  if p_code !~ '^[0-9]+$' then return 'not_digits'; end if;
  if char_length(p_code) not in (8, 12, 13, 14) then return 'bad_length'; end if;
  v_body := left(p_code, -1);
  for v_i in 0 .. char_length(v_body) - 1 loop
    v_sum := v_sum + substr(v_body, char_length(v_body) - v_i, 1)::integer * case when v_i % 2 = 0 then 3 else 1 end;
  end loop;
  if (10 - v_sum % 10) % 10 <> right(p_code, 1)::integer then return 'bad_check_digit'; end if;
  return null;
end $$;

create or replace function private.personal_food_json(f public.food_personal_foods) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('id', f.id, 'clientId', f.client_id, 'name', f.name, 'basis', f.basis,
    'energyUnit', f.energy_unit, 'energyValue', trim_scale(f.energy_value)::text,
    'proteinPerBasis', trim_scale(f.protein_per_basis)::text, 'fatPerBasis', trim_scale(f.fat_per_basis)::text,
    'carbohydratePerBasis', trim_scale(f.carbohydrate_per_basis)::text, 'code', f.code,
    'entryDate', f.entry_date, 'createdAt', f.created_at, 'updatedAt', f.updated_at, 'revision', f.revision);
$$;

-- C-FO-60 savePersonalFood with `code?`: absent or null stores null (a food may have no code; on a replace the food
-- is replaced whole, so an absent code clears it). An invalid code is `invalid` field `code` with `not_digits`,
-- `bad_length` or `bad_check_digit`; a code another live food of the caller already holds is `invalid` field `code`
-- code `duplicate`. Nothing is stored on a refusal.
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
  v_code := p_food->>'code';
  if v_code is not null then
    v_problem := private.gtin_problem(v_code);
    if v_problem is not null then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', 'code', 'code', v_problem)));
    end if;
  end if;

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
