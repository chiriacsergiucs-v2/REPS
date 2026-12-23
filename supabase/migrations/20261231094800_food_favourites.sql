-- food_favourites and food_set_favourite (Task 258, PT-510; F-008 favourite foods). Sources: ADR-025 (additive
-- owner-only food pattern, Question 64), ADR-009 (authorization in the database), ADR-010 (idempotent commands), ADR-012
-- (errors are values), ADR-028 and ADR-044 (health consent on journal writes and reads), contracts C-FO-74, C-FO-75.
--
-- A favourite marks one catalog product or one of the client's own personal foods; exactly one of the two. Owner-only:
-- no trainer policy and no `private.can_read`. The only writer is `food_set_favourite`, which acts as the session
-- account. A removal deletes the row (there is nothing to restore) and needs no health consent (Art. 17, D-494).

create table public.food_favourites (
  id                 uuid primary key default gen_random_uuid(),
  client_id          uuid not null references public.identity_profiles (id) on delete cascade,
  catalog_product_id uuid references public.food_catalog_products (id) on delete cascade,
  personal_food_id   uuid,
  tagged_at          timestamptz not null default now(),
  check (num_nonnulls(catalog_product_id, personal_food_id) = 1),
  -- One row per client and food; also the index of the owning column (T-199).
  unique nulls not distinct (client_id, catalog_product_id, personal_food_id),
  -- Another client's food is refused by the database, even if the command were wrong.
  foreign key (personal_food_id, client_id) references public.food_personal_foods (id, client_id) on delete cascade
);
alter table public.food_favourites enable row level security;
create index food_favourites_personal_food on public.food_favourites (personal_food_id);
create index food_favourites_catalog_product on public.food_favourites (catalog_product_id);
grant select on public.food_favourites to authenticated;
create policy food_favourites_owner on public.food_favourites
  for select to authenticated using (client_id = (select auth.uid()) and (select exists (
    select 1 from public.identity_health_consents h
     where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- A food reference is `{ catalogProductId }` or `{ personalFoodId }`. Null when it names exactly one well formed id,
-- else the error to answer. Existence is each command's own check.
create function private.food_reference_error(p_reference jsonb) returns jsonb language plpgsql immutable
set search_path = '' as $$
declare v_id text;
begin
  if num_nonnulls(p_reference->>'catalogProductId', p_reference->>'personalFoodId') <> 1 then
    return private.err('invalid', '{"field":"reference","code":"exactly_one"}');
  end if;
  v_id := coalesce(p_reference->>'catalogProductId', p_reference->>'personalFoodId');
  if v_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return private.err('invalid', '{"field":"reference","code":"invalid"}');
  end if;
  return null;
end $$;

-- True when the referenced food exists for the account: any catalog product, or a current personal food of its own.
create function private.food_reference_exists(p_account uuid, p_catalog uuid, p_personal uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.food_catalog_products where id = p_catalog)
      or exists (select 1 from public.food_personal_foods
                  where id = p_personal and client_id = p_account and deleted_at is null);
$$;

-- D-494: removing a favourite needs no health consent. The body is that of 20261231094100 (with the exemption added in
-- place by 20261231093300), plus `food_set_favourite` in the list.
create or replace function private.health_consent_subject(p_command text, p_input jsonb) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_client uuid; v_from date;
begin
  if not (p_command like 'food\_%' or p_command like 'strength\_%' or p_command like 'transfer\_%') then
    return null;
  end if;
  if p_command in ('food_set_entry_deleted', 'food_set_water_deleted', 'strength_set_session_deleted',
                   'strength_set_reminder_deleted', 'strength_set_activity_deleted',
                   'strength_remove_schedule_override', 'food_set_favourite')
     and (p_input->>'deleted')::boolean is true then
    return null;
  end if;
  if p_command = 'food_set_trainer_goal' then
    begin
      v_client := (p_input->>'clientId')::uuid;
      v_from := (p_input#>>'{input,effectiveFrom}')::date;
    exception when others then
      return null;   -- malformed input: the command's own validation answers
    end;
    if v_client is null or v_from is null or v_client = auth.uid()
       or not private.can_read(auth.uid(), v_client, 'nutrition', v_from) then
      return null;   -- not authorized: the command answers `denied` itself
    end if;
    return v_client;
  end if;
  return auth.uid();
end $$;

-- C-FO-74 setFavourite. `on` true adds the mark (an existing one keeps its time), false removes it (none is fine).
create function public.food_set_favourite(p_operation_id uuid, p_reference jsonb, p_on boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_error jsonb; v_catalog uuid; v_personal uuid; v_tagged timestamptz; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  -- `deleted: true` marks a removal for the consent exemption above.
  v_prior := private.op_begin(p_operation_id, 'food_set_favourite',
    jsonb_build_object('reference', p_reference, 'deleted', not p_on));
  if v_prior is not null then return v_prior; end if;

  if p_on is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"on","code":"required"}'));
  end if;
  v_error := private.food_reference_error(p_reference);
  if v_error is not null then return private.op_finish(p_operation_id, v_error); end if;
  v_catalog := (p_reference->>'catalogProductId')::uuid;
  v_personal := (p_reference->>'personalFoodId')::uuid;

  if p_on then
    if not private.food_reference_exists(auth.uid(), v_catalog, v_personal) then
      return private.op_finish(p_operation_id, private.err('not_found'));
    end if;
    insert into public.food_favourites (client_id, catalog_product_id, personal_food_id)
    values (auth.uid(), v_catalog, v_personal)
    on conflict (client_id, catalog_product_id, personal_food_id) do nothing;
    select tagged_at into v_tagged from public.food_favourites
     where client_id = auth.uid() and catalog_product_id is not distinct from v_catalog
       and personal_food_id is not distinct from v_personal;
  else
    delete from public.food_favourites
     where client_id = auth.uid() and catalog_product_id is not distinct from v_catalog
       and personal_food_id is not distinct from v_personal;
  end if;

  v_result := private.ok(jsonb_build_object('catalogProductId', v_catalog, 'personalFoodId', v_personal, 'on', p_on,
    'taggedAt', v_tagged));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_set_favourite(uuid, jsonb, boolean) to authenticated;
