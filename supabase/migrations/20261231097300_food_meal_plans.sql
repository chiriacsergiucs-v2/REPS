-- food_meal_plans, food_meal_plan_items, food_save_plan and food_activate_plan (Task 169, PT-230; F-109 User-built
-- weekly meal plan with drafts). Sources: ADR-034 decisions 2 and 10 (one shared Plan entity in food with a source of
-- self, generator or trainer; its tables are covered by that ADR) and revision 2026-12-20 (G13b: a draft is a saved
-- row, online-first), ADR-010 (idempotent commands), ADR-012 (errors are values), ADR-044 (health consent on reads).
--
-- A plan is one Monday to Sunday week (`week_start` is its Monday, Epic 150). An item puts a recipe or a personal food
-- of the same client on a weekday and a meal slot. `portion` is an amount as the food model uses the word: grams of
-- cooked food for a recipe, and grams or millilitres of the food's basis for a food.
--
-- Owner-only (acceptance 4): no trainer policy and no `private.can_read` call, no insert, update or delete grant;
-- writes go only through the two commands. A trainer plan (`source = 'trainer'`) has no write path yet: it is a later
-- entry with its own authorization decision. Forward-only and additive (QG-10).

alter table public.food_recipes add constraint food_recipes_id_client unique (id, client_id);

create table public.food_meal_plans (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  week_start           date not null check (extract(isodow from week_start) = 1),
  status               text not null default 'draft' check (status in ('draft', 'active')),       -- AC 1
  source               text not null default 'self' check (source in ('self', 'generator', 'trainer')),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz,
  revision             integer not null default 1 check (revision >= 1),
  created_operation_id uuid not null unique,
  unique (id, client_id)
);
alter table public.food_meal_plans enable row level security;
create index food_meal_plans_client on public.food_meal_plans (client_id, week_start);           -- T-199
grant select on public.food_meal_plans to authenticated;
create policy food_meal_plans_owner on public.food_meal_plans for select to authenticated using (
  client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- The composite foreign keys refuse another client's plan, recipe, food or slot in the database (AC 5). A deleted meal
-- slot keeps the planned item without a slot, as an entry does (ADR-036).
create table public.food_meal_plan_items (
  id           uuid primary key default gen_random_uuid(),
  plan_id      uuid not null,
  client_id    uuid not null references public.identity_profiles (id) on delete cascade,
  position     integer not null check (position >= 1),
  weekday      integer not null check (weekday between 1 and 7),                                 -- 1 = Monday
  meal_slot_id uuid,
  recipe_id    uuid,
  food_id      uuid,
  portion      numeric not null check (portion > 0),
  unique (plan_id, position),
  check (num_nonnulls(recipe_id, food_id) = 1),
  foreign key (plan_id, client_id) references public.food_meal_plans (id, client_id) on delete cascade,
  foreign key (meal_slot_id, client_id) references public.food_meal_slots (id, client_id)
    on delete set null (meal_slot_id),
  foreign key (recipe_id, client_id) references public.food_recipes (id, client_id),
  foreign key (food_id, client_id) references public.food_personal_foods (id, client_id)
);
alter table public.food_meal_plan_items enable row level security;
create index food_meal_plan_items_client on public.food_meal_plan_items (client_id);             -- T-199
create index food_meal_plan_items_recipe on public.food_meal_plan_items (recipe_id);
create index food_meal_plan_items_food on public.food_meal_plan_items (food_id);
create index food_meal_plan_items_slot on public.food_meal_plan_items (meal_slot_id);
grant select on public.food_meal_plan_items to authenticated;
create policy food_meal_plan_items_owner on public.food_meal_plan_items for select to authenticated using (
  client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- The Plan value of the contracts (camelCase; portions as canonical text, D-408). Items in the order saved.
create function private.meal_plan_json(p public.food_meal_plans) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'clientId', p.client_id, 'weekStart', p.week_start, 'status', p.status,
    'source', p.source,
    'items', coalesce((select jsonb_agg(jsonb_build_object('weekday', i.weekday, 'mealSlotId', i.meal_slot_id,
      'recipeId', i.recipe_id, 'foodId', i.food_id, 'portion', trim_scale(i.portion)::text) order by i.position)
      from public.food_meal_plan_items i where i.plan_id = p.id), '[]'::jsonb),
    'createdAt', p.created_at, 'updatedAt', p.updated_at, 'revision', p.revision);
$$;

-- saveMealPlan. p_plan = { planId?, baseRevision?, weekStart, source?, items: [{ weekday, mealSlotId, recipeId |
-- foodId, portion }] }. Without `planId` a draft is created (`source` `self`, the default, or `generator`); with it the
-- caller's plan is replaced whole, `baseRevision` required, and keeps its status and source. A refusal is a typed
-- value naming the field and, for an item, its 1-based `line`, and stores nothing; a recipe, food or slot that is not
-- the caller's current one is `not_found` with the line. The same operation id returns the first result (AC 2).
create function public.food_save_plan(p_operation_id uuid, p_plan jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_item jsonb; v_pos integer := 0; v_week date; v_field text; v_code text; v_found boolean;
  cur public.food_meal_plans;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_plan', coalesce(p_plan, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_plan->>'weekStart', '') ~ '^\d{4}-\d{2}-\d{2}$' then
    begin
      v_week := (p_plan->>'weekStart')::date;
    exception when datetime_field_overflow or invalid_datetime_format then
      v_week := null;
    end;
  end if;
  if v_week is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"required"}'));
  end if;
  if extract(isodow from v_week) <> 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"not_monday"}'));
  end if;
  if p_plan ? 'source' and coalesce(p_plan->>'source', '') not in ('self', 'generator') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"source","code":"invalid"}'));
  end if;
  if jsonb_typeof(p_plan->'items') is distinct from 'array' or jsonb_array_length(p_plan->'items') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"items","code":"required"}'));
  end if;

  for v_item in select value from jsonb_array_elements(p_plan->'items') loop
    v_pos := v_pos + 1;
    v_field := null;
    if jsonb_typeof(v_item) is distinct from 'object' then
      v_field := 'items'; v_code := 'required';
    elsif coalesce(v_item->>'weekday', '') !~ '^[1-7]$' then
      v_field := 'weekday'; v_code := 'invalid';
    elsif coalesce(v_item->>'mealSlotId', '') !~* v_uuid then
      v_field := 'mealSlotId'; v_code := 'invalid';
    elsif num_nonnulls(v_item->>'recipeId', v_item->>'foodId') <> 1 then
      v_field := 'reference'; v_code := 'one_of';
    elsif coalesce(v_item->>'recipeId', v_item->>'foodId') !~* v_uuid then
      v_field := 'reference'; v_code := 'invalid';
    elsif coalesce(v_item->>'portion', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
      v_field := 'portion'; v_code := 'positive';
    elsif (v_item->>'portion')::numeric <= 0 then
      v_field := 'portion'; v_code := 'positive';
    end if;
    if v_field is not null then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_field, 'code', v_code, 'line', v_pos)));
    end if;
    -- The referenced rows are locked, so none is deleted or changes basis before the items are written.
    perform 1 from public.food_meal_slots
      where id = (v_item->>'mealSlotId')::uuid and client_id = auth.uid() for share;
    v_found := found;
    if v_item->>'recipeId' is not null then
      perform 1 from public.food_recipes
        where id = (v_item->>'recipeId')::uuid and client_id = auth.uid() for share;
    else
      perform 1 from public.food_personal_foods
        where id = (v_item->>'foodId')::uuid and client_id = auth.uid() and deleted_at is null for share;
    end if;
    if not (v_found and found) then
      return private.op_finish(p_operation_id, private.err('not_found', jsonb_build_object('line', v_pos)));
    end if;
  end loop;

  if p_plan ? 'planId' then
    if coalesce(p_plan->>'planId', '') !~* v_uuid then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"planId","code":"invalid"}'));
    end if;
    if coalesce(p_plan->>'baseRevision', '') !~ '^\d{1,9}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
    end if;
    select * into cur from public.food_meal_plans
     where id = (p_plan->>'planId')::uuid and client_id = auth.uid() for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision <> (p_plan->>'baseRevision')::integer then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.meal_plan_json(cur))));
    end if;
    delete from public.food_meal_plan_items where plan_id = cur.id;
    update public.food_meal_plans set week_start = v_week, updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    insert into public.food_meal_plans (client_id, week_start, source, created_operation_id)
    values (auth.uid(), v_week, coalesce(p_plan->>'source', 'self'), p_operation_id)
    returning * into cur;
  end if;

  insert into public.food_meal_plan_items (plan_id, client_id, position, weekday, meal_slot_id, recipe_id, food_id,
    portion)
  select cur.id, auth.uid(), t.ord::integer, (t.item->>'weekday')::integer, (t.item->>'mealSlotId')::uuid,
    (t.item->>'recipeId')::uuid, (t.item->>'foodId')::uuid, trim_scale((t.item->>'portion')::numeric)
    from jsonb_array_elements(p_plan->'items') with ordinality as t(item, ord);

  return private.op_finish(p_operation_id, private.ok(private.meal_plan_json(cur)));
end $$;

-- activateMealPlan. p_input = { planId, baseRevision }. The caller's draft becomes active; a plan already active is
-- answered as it is. A mismatched revision answers `stale_revision` with the current value.
create function public.food_activate_plan(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_meal_plans;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_activate_plan', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'planId', '') !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"planId","code":"invalid"}'));
  end if;
  if coalesce(p_input->>'baseRevision', '') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into cur from public.food_meal_plans
   where id = (p_input->>'planId')::uuid and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> (p_input->>'baseRevision')::integer then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.meal_plan_json(cur))));
  end if;
  if cur.status = 'draft' then
    update public.food_meal_plans set status = 'active', updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.meal_plan_json(cur)));
end $$;

-- A food in a plan keeps its basis: food_save_personal_food as 20261231097200, plus that one check.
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
  if char_length(btrim(coalesce(p_food->>'name', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;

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
  if coalesce(p_food->>'energyValue', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"energyValue","code":"required_non_negative"}'));
  end if;
  v_energy := (p_food->>'energyValue')::numeric;
  foreach v_k in array array['proteinPerBasis', 'fatPerBasis', 'carbohydratePerBasis'] loop
    if p_food->>v_k is not null and p_food->>v_k !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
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
    if coalesce(p_food->>'foodId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodId","code":"invalid"}'));
    end if;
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
    -- Recipe lines are in grams, so a food one of them uses keeps its basis (Task 143 acceptance 4).
    if v_basis <> cur.basis and exists (select 1 from public.food_recipe_ingredients where food_id = cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"in_use"}'));
    end if;
    -- A serving is a gram or millilitre amount of the basis, and recipe totals need one energy unit across the lines.
    if v_basis <> cur.basis and exists (select 1 from public.food_personal_servings where food_id = cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"in_use"}'));
    end if;
    -- A plan portion is in the basis measure (Task 169).
    if v_basis <> cur.basis and exists (select 1 from public.food_meal_plan_items where food_id = cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"in_use"}'));
    end if;
    if v_unit <> cur.energy_unit and exists (select 1 from public.food_recipe_ingredients where food_id = cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyUnit","code":"in_use"}'));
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


-- transfer_export_journal as 20261231094200; a deleted personal food that a plan item still names (and its servings) is
-- also kept, as one that a recipe names is.
create or replace function public.transfer_export_journal()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
  v_where text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  for r in
    select c.relname as rel,
           bool_or(a.attname = 'deleted_at') as soft_delete,
           string_agg(format('%L, t.%I::text', a.attname, a.attname), ', ' order by a.attnum)
             filter (where a.atttypid = 'pg_catalog.numeric'::pg_catalog.regtype) as decimals
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname ~ '^(food|strength|transfer)_'
     group by c.relname
    having bool_or(a.attname = 'client_id')
     order by c.relname
  loop
    v_where := 't.client_id = $1';
    if r.rel = 'food_personal_foods' then
      v_where := v_where || ' and (t.deleted_at is null or exists (select 1 from public.food_recipe_ingredients i '
        || 'where i.food_id = t.id and i.client_id = $1) or exists (select 1 from public.food_meal_plan_items p '
        || 'where p.food_id = t.id and p.client_id = $1))';
    elsif r.soft_delete then
      v_where := v_where || ' and t.deleted_at is null';
    end if;
    if r.rel = 'strength_sets' then
      v_where := v_where || ' and exists (select 1 from public.strength_sessions s '
        || 'where s.id = t.session_id and s.deleted_at is null)';
    elsif r.rel = 'transfer_import_rows' then
      v_where := v_where || ' and not exists (select 1 from public.strength_sessions s '
        || 'where s.id = t.session_id and s.deleted_at is not null)';
    elsif r.rel = 'food_personal_servings' then
      v_where := v_where || ' and exists (select 1 from public.food_personal_foods f where f.id = t.food_id '
        || 'and (f.deleted_at is null or exists (select 1 from public.food_recipe_ingredients i '
        || 'where i.food_id = f.id and i.client_id = $1) or exists (select 1 from public.food_meal_plan_items p '
        || 'where p.food_id = f.id and p.client_id = $1)))';
    elsif r.rel = 'food_entry_details' then
      v_where := v_where || ' and exists (select 1 from public.food_entries e '
        || 'where e.id = t.entry_id and e.deleted_at is null)';
    elsif r.rel = 'food_goals' then
      v_where := v_where || ' and (t.set_by = t.client_id or exists (select 1 from public.consent_relationships l '
        || 'cross join lateral (select g.state from public.consent_grant_versions g where g.relationship_id = l.id '
        || 'and g.category = ''nutrition'' order by g.version desc limit 1) cur where l.client_id = t.client_id '
        || 'and l.trainer_id = t.set_by and l.state = ''accepted'' and cur.state = ''shared''))';
    end if;
    execute format(
      'select coalesce(jsonb_agg(x.doc), ''[]''::jsonb) from '
      || '(select (to_jsonb(t) || jsonb_build_object(%s)) - ''{client_id,created_operation_id,last_operation_id,'
      || 'operation_id,name_key,fingerprint,file_fingerprint,storage_path}''::text[] as doc from public.%I t where %s) x',
      coalesce(r.decimals, ''), r.rel, v_where)
      into v_rows using auth.uid();
    v_tables := v_tables || jsonb_build_object(r.rel, v_rows);
  end loop;
  return private.ok(jsonb_build_object('tables', v_tables));
end $$;


-- Exposed functions of this group (§4.8, D-438): last statements of the file. `create or replace` keeps older grants.
grant execute on function public.food_save_plan(uuid, jsonb) to authenticated;
grant execute on function public.food_activate_plan(uuid, jsonb) to authenticated;
