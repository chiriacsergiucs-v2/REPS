-- food_grocery_lists, food_grocery_items, food_save_grocery_list and food_check_grocery_item (Task 164, PT-225; F-118
-- Grocery list from diary or plan). Sources: ADR-025 (additive owner-only food pattern, which Questions 53 and 64 let
-- this entry cite), ADR-010 (idempotent commands), ADR-012 (errors are values), ADR-044 (health consent on reads),
-- Question 102 (units: mass and volume are never crossed, countables are pieces).
--
-- One list per client. An item is a label, a positive quantity in one unit, a checked mark and, when one recipe alone
-- gave it, that recipe. `label` is null only for a diary entry saved without a name. `serving` is the diary's own
-- "portions" measure and is never counted as pieces.
--
-- Owner-only: no trainer policy and no `private.can_read` call, no insert, update or delete grant; writes go only
-- through the commands. Forward-only and additive (QG-10).

create table public.food_grocery_lists (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null unique references public.identity_profiles (id) on delete cascade,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz,
  revision             integer not null default 1 check (revision >= 1),
  created_operation_id uuid not null unique,
  unique (id, client_id)
);
alter table public.food_grocery_lists enable row level security;                  -- client_id is indexed by `unique`
grant select on public.food_grocery_lists to authenticated;
create policy food_grocery_lists_owner on public.food_grocery_lists for select to authenticated using (
  client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

create table public.food_grocery_items (
  id               uuid primary key default gen_random_uuid(),
  list_id          uuid not null,
  client_id        uuid not null references public.identity_profiles (id) on delete cascade,
  position         integer not null check (position >= 1),
  label            text check (label is null or char_length(btrim(label)) between 1 and 2000),
  quantity         numeric not null check (quantity > 0),                                       -- AC 3
  unit             text not null check (unit in ('g', 'kg', 'ml', 'l', 'piece', 'serving')),
  checked          boolean not null default false,
  source_recipe_id uuid,
  created_at       timestamptz not null default now(),
  unique (list_id, position),
  foreign key (list_id, client_id) references public.food_grocery_lists (id, client_id) on delete cascade,
  foreign key (source_recipe_id, client_id) references public.food_recipes (id, client_id)        -- AC 4
    on delete set null (source_recipe_id)
);
alter table public.food_grocery_items enable row level security;
create index food_grocery_items_client on public.food_grocery_items (client_id);                  -- T-199
create index food_grocery_items_recipe on public.food_grocery_items (source_recipe_id);
grant select on public.food_grocery_items to authenticated;
create policy food_grocery_items_owner on public.food_grocery_items for select to authenticated using (
  client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- The GroceryList value of the contracts (camelCase; quantities as canonical text, D-408). Items in the order added.
create function private.grocery_list_json(l public.food_grocery_lists) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', l.id, 'clientId', l.client_id,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'label', i.label,
      'quantity', trim_scale(i.quantity)::text, 'unit', i.unit, 'checked', i.checked,
      'recipeId', i.source_recipe_id) order by i.position)
      from public.food_grocery_items i where i.list_id = l.id), '[]'::jsonb),
    'createdAt', l.created_at, 'updatedAt', l.updated_at, 'revision', l.revision);
$$;

-- The caller's list, created on first use and locked, so two commands of one client run one after the other.
create function private.grocery_list_for_write(p_operation_id uuid)
returns public.food_grocery_lists language plpgsql security definer set search_path = '' as $$
declare v public.food_grocery_lists;
begin
  insert into public.food_grocery_lists (client_id, created_operation_id)
  values (auth.uid(), p_operation_id) on conflict (client_id) do nothing;
  select * into v from public.food_grocery_lists where client_id = auth.uid() for update;
  return v;
end $$;

-- saveGroceryList. p_list = { add?: [{ label, quantity, unit, recipeId? }], removeIds?: [uuid] }. Only what is named
-- changes: added lines go after the others and only the named ids are removed, so a line the client did not send is
-- never dropped, rewritten or merged. An id that is already gone is skipped. A refusal is a typed value naming the
-- field and, for an added line, its 1-based `line`, and stores nothing. The same operation id returns the first result.
create function public.food_save_grocery_list(p_operation_id uuid, p_list jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_add jsonb; v_remove jsonb; v_item jsonb; v_pos integer := 0; v_field text; v_code text;
  v_last integer; v_removed integer; cur public.food_grocery_lists;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_grocery_list', coalesce(p_list, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_add := coalesce(p_list->'add', '[]'::jsonb);
  v_remove := coalesce(p_list->'removeIds', '[]'::jsonb);
  if jsonb_typeof(v_add) <> 'array' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"add","code":"invalid"}'));
  end if;
  if jsonb_typeof(v_remove) <> 'array' or exists (select 1 from jsonb_array_elements(v_remove) r
      where jsonb_typeof(r) <> 'string' or r #>> '{}' !~* v_uuid) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"removeIds","code":"invalid"}'));
  end if;
  if jsonb_array_length(v_add) = 0 and jsonb_array_length(v_remove) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"add","code":"required"}'));
  end if;

  for v_item in select value from jsonb_array_elements(v_add) loop
    v_pos := v_pos + 1;
    v_field := null;
    if jsonb_typeof(v_item) is distinct from 'object' then
      v_field := 'add'; v_code := 'required';
    elsif btrim(coalesce(v_item->>'label', '')) = '' then
      v_field := 'label'; v_code := 'required';
    elsif char_length(btrim(v_item->>'label')) > 2000 then
      v_field := 'label'; v_code := 'too_long';
    elsif coalesce(v_item->>'quantity', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
      v_field := 'quantity'; v_code := 'positive';
    elsif (v_item->>'quantity')::numeric <= 0 then
      v_field := 'quantity'; v_code := 'positive';
    elsif coalesce(v_item->>'unit', '') not in ('g', 'kg', 'ml', 'l', 'piece', 'serving') then
      v_field := 'unit'; v_code := 'required';
    elsif v_item->>'recipeId' is not null and v_item->>'recipeId' !~* v_uuid then
      v_field := 'recipeId'; v_code := 'invalid';
    end if;
    if v_field is not null then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_field, 'code', v_code, 'line', v_pos)));
    end if;
    if v_item->>'recipeId' is not null and not exists (select 1 from public.food_recipes
         where id = (v_item->>'recipeId')::uuid and client_id = auth.uid()) then
      return private.op_finish(p_operation_id, private.err('not_found', jsonb_build_object('line', v_pos)));
    end if;
  end loop;

  -- Removing from a list that does not exist is the typed missing list.
  if jsonb_array_length(v_add) = 0
     and not exists (select 1 from public.food_grocery_lists where client_id = auth.uid()) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  cur := private.grocery_list_for_write(p_operation_id);

  delete from public.food_grocery_items i
   where i.list_id = cur.id and i.id in (select (r #>> '{}')::uuid from jsonb_array_elements(v_remove) r);
  get diagnostics v_removed = row_count;
  select coalesce(max(position), 0) into v_last from public.food_grocery_items where list_id = cur.id;
  insert into public.food_grocery_items (list_id, client_id, position, label, quantity, unit, source_recipe_id)
  select cur.id, auth.uid(), v_last + t.ord::integer, btrim(t.item->>'label'),
    trim_scale((t.item->>'quantity')::numeric), t.item->>'unit', (t.item->>'recipeId')::uuid
    from jsonb_array_elements(v_add) with ordinality as t(item, ord);

  if v_removed > 0 or jsonb_array_length(v_add) > 0 then
    update public.food_grocery_lists set updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.grocery_list_json(cur)));
end $$;

-- checkGroceryItem. p_input = { itemId, checked }. Sets the mark (never toggles it) and answers the whole list. The
-- same operation id changes it once; an item that is not one of the caller's is `not_found`.
create function public.food_check_grocery_item(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_grocery_lists; v_item public.food_grocery_items;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_check_grocery_item', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'itemId', '') !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"itemId","code":"invalid"}'));
  end if;
  if jsonb_typeof(p_input->'checked') is distinct from 'boolean' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"checked","code":"required"}'));
  end if;
  select * into cur from public.food_grocery_lists where client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  select * into v_item from public.food_grocery_items
   where id = (p_input->>'itemId')::uuid and list_id = cur.id;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if v_item.checked <> (p_input->>'checked')::boolean then
    update public.food_grocery_items set checked = (p_input->>'checked')::boolean where id = v_item.id;
    update public.food_grocery_lists set updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.grocery_list_json(cur)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_save_grocery_list(uuid, jsonb), public.food_check_grocery_item(uuid, jsonb)
  to authenticated;
