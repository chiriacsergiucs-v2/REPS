-- food_routine_items and food_suggestion_states (Task 195, PT-256; PF-114 routine meals suggested on the due day).
-- Source: ADR-025 (one additive owner-only food pattern, cited, no ADR of its own: two new owner-only tables, commands
-- with operation receipts, no trainer path), ADR-010 (idempotent commands), ADR-012 (errors are values), contracts
-- C-FO-36, C-FO-37. Forward-only and additive: two tables, two commands.
--
-- A routine item is the owner's template for a meal: the label values of a food entry (the same shape and checks as
-- `food_entries`, so a confirm can write an ordinary entry), the weekdays it is due on (ISO 1 = Monday .. 7 = Sunday)
-- and an active flag. A suggestion state is the owner's answer for one item on one date: `confirmed` (with the entry it
-- wrote) or `skipped`. No row for an item and date means no response, which is distinct from a skip (AC 2). A date has at
-- most one answer. Suggestions are never stored as entries: unconfirmed ones are not in `food_entries`, so they never
-- enter day totals (AC 3). There is no command to create an item here (the task lists confirm and skip only).
--
-- Owner-only: the select policies allow the owner and no one else, and no `private.can_read` call exists, so a trainer
-- reads nothing, with or without a grant (BR-025). Writes go only through the commands, each with an operation receipt
-- and the health-consent gate of `op_begin` (food_ prefix).

create table public.food_routine_items (
  id                     uuid primary key default gen_random_uuid(),
  client_id              uuid not null references public.identity_profiles (id) on delete cascade,
  food_name              text check (food_name is null or char_length(btrim(food_name)) >= 1),
  label_energy_value     numeric not null check (label_energy_value >= 0),
  energy_unit            text not null check (energy_unit in ('kcal', 'kJ')),
  basis                  text not null check (basis in ('per_100_g', 'per_100_ml', 'per_serving')),
  preparation_state      text not null default 'not_stated' check (preparation_state in ('as_sold', 'prepared', 'not_stated')),
  portion_quantity       numeric not null check (portion_quantity > 0),
  protein_per_basis      numeric check (protein_per_basis >= 0),
  fat_per_basis          numeric check (fat_per_basis >= 0),
  carbohydrate_per_basis numeric check (carbohydrate_per_basis >= 0),
  weekdays               smallint[] not null check (cardinality(weekdays) between 1 and 7
                           and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  active                 boolean not null default true,
  revision               integer not null default 1 check (revision >= 1),
  created_at             timestamptz not null default now(),
  created_operation_id   uuid not null unique
);
alter table public.food_routine_items enable row level security;
create index food_routine_items_client on public.food_routine_items (client_id);
grant select on public.food_routine_items to authenticated;
create policy food_routine_items_owner on public.food_routine_items
  for select to authenticated using (client_id = (select auth.uid()));

create table public.food_suggestion_states (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  item_id              uuid not null references public.food_routine_items (id) on delete cascade,
  suggestion_date      date not null,
  state                text not null check (state in ('confirmed', 'skipped')),
  entry_id             uuid references public.food_entries (id) on delete set null,
  decided_at           timestamptz not null default now(),
  created_operation_id uuid not null unique,
  unique (item_id, suggestion_date),
  check (state = 'confirmed' or entry_id is null)
);
alter table public.food_suggestion_states enable row level security;
create index food_suggestion_states_client_day on public.food_suggestion_states (client_id, suggestion_date);
grant select on public.food_suggestion_states to authenticated;
create policy food_suggestion_states_owner on public.food_suggestion_states
  for select to authenticated using (client_id = (select auth.uid()));

-- The common start of both commands: the caller's active item and a date it is due on. Returns the error value, or null.
create function private.food_suggestion_check(p_item public.food_routine_items, p_date date) returns jsonb
language plpgsql stable set search_path = '' as $$
begin
  if p_date is null then return private.err('invalid', '{"field":"date","code":"required"}'); end if;
  if p_item.id is null or p_item.client_id is distinct from auth.uid() then return private.err('not_found'); end if;
  if not p_item.active or not (extract(isodow from p_date)::smallint = any (p_item.weekdays)) then
    return private.err('invalid', '{"field":"date","code":"not_due"}');
  end if;
  return null;
end $$;

-- C-FO-36 confirmFoodSuggestion: one ordinary entry (route manual) from the item's template on the date, and the state
-- `confirmed`. One transaction; a retry with the same operation id answers the first result (`op_begin`), so it writes once.
-- A date already answered, confirmed or skipped, by another operation is `invalid` (field `date`, code `already_decided`)
-- and writes nothing.
create function public.food_confirm_suggestion(p_operation_id uuid, p_item_id uuid, p_date date, p_entry_zone text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; it public.food_routine_items; v_err jsonb; v_id uuid; v_state public.food_suggestion_states;
  v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_confirm_suggestion', jsonb_build_object('itemId', p_item_id,
    'date', p_date, 'entryZone', p_entry_zone));
  if v_prior is not null then return v_prior; end if;

  select * into it from public.food_routine_items where id = p_item_id and client_id = auth.uid() for update;
  v_err := private.food_suggestion_check(it, p_date);
  if v_err is not null then return private.op_finish(p_operation_id, v_err); end if;
  if not private.valid_zone(p_entry_zone) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  if exists (select 1 from public.food_suggestion_states where item_id = it.id and suggestion_date = p_date) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"date","code":"already_decided"}'));
  end if;

  insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
    preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
    carbohydrate_per_basis, whole_portion_confirmed, journal_date, entry_zone, created_operation_id)
  values (auth.uid(), 'manual', it.food_name, it.label_energy_value, it.energy_unit, it.basis, it.preparation_state,
    it.portion_quantity,
    case it.basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end,
    trim_scale(it.label_energy_value * it.portion_quantity * case it.basis when 'per_serving' then 1 else 0.01 end),
    it.protein_per_basis, it.fat_per_basis, it.carbohydrate_per_basis, false, p_date, p_entry_zone, p_operation_id)
  returning id into v_id;
  insert into public.food_suggestion_states (client_id, item_id, suggestion_date, state, entry_id, created_operation_id)
  values (auth.uid(), it.id, p_date, 'confirmed', v_id, p_operation_id)
  returning * into v_state;

  perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'entry_id', v_id), '{"route":"manual"}'::jsonb);
  select private.ok(jsonb_build_object('state', 'confirmed', 'itemId', it.id, 'date', p_date,
           'entry', private.food_entry_json(e)))
    into v_result from public.food_entries e where e.id = v_id;
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-37 skipFoodSuggestion: the state `skipped` for the item and date; no entry is written. Same checks and the same
-- `already_decided` answer as the confirm.
create function public.food_skip_suggestion(p_operation_id uuid, p_item_id uuid, p_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; it public.food_routine_items; v_err jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_skip_suggestion', jsonb_build_object('itemId', p_item_id,
    'date', p_date));
  if v_prior is not null then return v_prior; end if;

  select * into it from public.food_routine_items where id = p_item_id and client_id = auth.uid() for update;
  v_err := private.food_suggestion_check(it, p_date);
  if v_err is not null then return private.op_finish(p_operation_id, v_err); end if;
  if exists (select 1 from public.food_suggestion_states where item_id = it.id and suggestion_date = p_date) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"date","code":"already_decided"}'));
  end if;
  insert into public.food_suggestion_states (client_id, item_id, suggestion_date, state, created_operation_id)
  values (auth.uid(), it.id, p_date, 'skipped', p_operation_id);
  return private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('state', 'skipped', 'itemId', it.id, 'date', p_date)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.food_confirm_suggestion(uuid, uuid, date, text) to authenticated;
grant execute on function public.food_skip_suggestion(uuid, uuid, date) to authenticated;
