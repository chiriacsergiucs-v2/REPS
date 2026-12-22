-- food_meal_targets and food_set_meal_target (Task 208, PT-406; F-106 Meal-level calorie and macro targets). Sources:
-- ADR-036 (the slot is one of the owner's food_meal_slots), ADR-025 (additive owner-only food pattern), ADR-010
-- (idempotent commands), ADR-012 (errors are values). Forward-only and additive.
--
-- One row per saved target, never updated: for a slot the latest start not after a date applies, and on the same start
-- the latest saved row (as food_goals). No split of the daily goal is computed and nothing is derived. Owner-only: no
-- trainer policy, no insert, update or delete grant; writes go only through the command. The foreign key pairs the slot
-- with the same client, so another owner's slot is refused by the database. Deleting a slot deletes its targets.

create table public.food_meal_targets (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  meal_slot_id         uuid not null,
  energy_kcal          numeric not null check (energy_kcal > 0 and energy_kcal <= 100000),
  protein_g            numeric check (protein_g >= 0 and protein_g <= 100000),
  fat_g                numeric check (fat_g >= 0 and fat_g <= 100000),
  carbohydrate_g       numeric check (carbohydrate_g >= 0 and carbohydrate_g <= 100000),
  effective_from       date not null,
  revision             integer not null default 1 check (revision >= 1),
  created_at           timestamptz not null default now(),
  created_operation_id uuid not null unique,
  foreign key (meal_slot_id, client_id) references public.food_meal_slots (id, client_id) on delete cascade
);
create index food_meal_targets_client on public.food_meal_targets (client_id, effective_from desc);
create index food_meal_targets_meal_slot on public.food_meal_targets (meal_slot_id);
alter table public.food_meal_targets enable row level security;
grant select on public.food_meal_targets to authenticated;
create policy food_meal_targets_owner on public.food_meal_targets
  for select to authenticated using (client_id = (select auth.uid()));

-- food_set_meal_target: the actor is the session account, never a parameter. Input `{ mealSlotId, energyKcal,
-- proteinG?, fatG?, carbohydrateG?, effectiveFrom }` with decimals as text. A slot that is not one of the caller's
-- answers `invalid` `mealSlotId` `unknown`; nothing is clamped.
create function public.food_set_meal_target(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_slot uuid; v_key text; v_date date; cur public.food_meal_targets;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_meal_target', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  -- The lock holds the slot against a delete until this transaction ends.
  select s.id into v_slot from public.food_meal_slots s
   where s.client_id = auth.uid() and s.id::text = lower(p_input->>'mealSlotId') for key share;
  if v_slot is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"mealSlotId","code":"unknown"}'));
  end if;
  if coalesce(p_input->>'energyKcal', '') !~ '^[0-9]{1,9}(\.[0-9]{1,9})?$' or (p_input->>'energyKcal')::numeric <= 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyKcal","code":"required_positive"}'));
  end if;
  foreach v_key in array array['energyKcal', 'proteinG', 'fatG', 'carbohydrateG'] loop
    if p_input->>v_key is not null and p_input->>v_key !~ '^[0-9]{1,9}(\.[0-9]{1,9})?$' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', v_key, 'code', 'non_negative')));
    end if;
    if (p_input->>v_key)::numeric > 100000 then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', v_key, 'code', 'too_large')));
    end if;
  end loop;
  if coalesce(p_input->>'effectiveFrom', '') !~ '^\d{4}-\d{2}-\d{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"required"}'));
  end if;
  begin
    v_date := (p_input->>'effectiveFrom')::date;
  exception when datetime_field_overflow or invalid_datetime_format then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"required"}'));
  end;

  insert into public.food_meal_targets (client_id, meal_slot_id, energy_kcal, protein_g, fat_g, carbohydrate_g,
    effective_from, created_operation_id)
  values (auth.uid(), v_slot, trim_scale((p_input->>'energyKcal')::numeric),
    trim_scale((p_input->>'proteinG')::numeric), trim_scale((p_input->>'fatG')::numeric),
    trim_scale((p_input->>'carbohydrateG')::numeric), v_date, p_operation_id)
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'id', cur.id, 'clientId', cur.client_id, 'mealSlotId', cur.meal_slot_id, 'energyKcal', cur.energy_kcal::text,
    'proteinG', cur.protein_g::text, 'fatG', cur.fat_g::text, 'carbohydrateG', cur.carbohydrate_g::text,
    'effectiveFrom', cur.effective_from, 'revision', cur.revision)));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_set_meal_target(uuid, jsonb) to authenticated;
