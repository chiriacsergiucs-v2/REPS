-- food_personal_servings and food_save_serving (Task 193, PT-254; PF-004 custom foods, F-099, Epic 30 save a measured
-- household serving for one food). Sources: ADR-025 (additive owner-only food pattern), ADR-035 (personal foods),
-- ADR-010 (idempotent commands), ADR-012 (errors are values), contract C-FO-64.
--
-- A serving is a named amount in grams of one of the client's own personal foods ("1 cană = 90 g"). Owner-only: there
-- is no trainer policy and no `private.can_read` call on this table (Task 193 AC 4; ADR-025 rule 1 applies, ADR-035
-- widens it for personal foods only). Reads go through row-level security; there is no insert, update or delete policy
-- and no table grant besides select, so writes go only through `food_save_serving`. No density or volume conversion
-- (an owner item if wanted); the amount is grams, nothing is converted or clamped (ADR-012). No edit or delete command:
-- the task asks for a save function only.
--
-- A serving belongs to a food of the same client (AC 1): the pair (food id, client id) references the unique pair of
-- `food_personal_foods`, so the database refuses another client's food even if a command were wrong. The foreign key
-- stays inside the food domain (EN-8).

alter table public.food_personal_foods add constraint food_personal_foods_id_client unique (id, client_id);

create table public.food_personal_servings (
  id                   uuid primary key default gen_random_uuid(),
  food_id              uuid not null,
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  name                 text not null check (char_length(btrim(name)) between 1 and 2000),
  grams                numeric not null check (grams > 0),                                      -- AC 2
  preparation_state    text not null default 'not_stated' check (preparation_state in ('as_sold', 'prepared', 'not_stated')),
  created_at           timestamptz not null default now(),
  created_operation_id uuid not null unique,
  foreign key (food_id, client_id) references public.food_personal_foods (id, client_id) on delete cascade
);
alter table public.food_personal_servings enable row level security;
create index food_personal_servings_client on public.food_personal_servings (client_id);      -- T-199
create index food_personal_servings_food on public.food_personal_servings (food_id);
grant select on public.food_personal_servings to authenticated;
create policy food_personal_servings_owner on public.food_personal_servings
  for select to authenticated using (client_id = (select auth.uid()));

-- The Serving value of the contracts (camelCase; grams as canonical text, D-408).
create function private.personal_serving_json(s public.food_personal_servings) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'foodId', s.food_id, 'clientId', s.client_id, 'name', s.name,
    'grams', trim_scale(s.grams)::text, 'preparationState', s.preparation_state, 'createdAt', s.created_at);
$$;

-- C-FO-64 saveServing. p_serving = { foodId, name, grams, preparationState? }. `foodId` must be one of the caller's
-- current personal foods, else `not_found` (never says whether another client's food exists, D-424). `grams` must be a
-- positive decimal, else `invalid` field `grams` code `positive`; nothing is stored on a refusal. The same operation id
-- returns the first result and saves once (AC 3). The actor is the session account.
create function public.food_save_serving(p_operation_id uuid, p_serving jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_state text; cur public.food_personal_servings; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_serving', coalesce(p_serving, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(coalesce(p_serving->>'name', ''));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then                                                            -- typed_bounds convention
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}'));
  end if;
  if coalesce(p_serving->>'grams', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' or (p_serving->>'grams')::numeric <= 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"grams","code":"positive"}'));
  end if;
  v_state := coalesce(p_serving->>'preparationState', 'not_stated');
  if v_state not in ('as_sold', 'prepared', 'not_stated') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"preparationState","code":"invalid"}'));
  end if;
  if coalesce(p_serving->>'foodId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodId","code":"invalid"}'));
  end if;
  if not exists (select 1 from public.food_personal_foods
                  where id = (p_serving->>'foodId')::uuid and client_id = auth.uid() and deleted_at is null) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;

  insert into public.food_personal_servings (food_id, client_id, name, grams, preparation_state, created_operation_id)
  values ((p_serving->>'foodId')::uuid, auth.uid(), v_name, trim_scale((p_serving->>'grams')::numeric), v_state,
    p_operation_id)
  returning * into cur;

  v_result := private.ok(private.personal_serving_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_save_serving(uuid, jsonb) to authenticated;
