-- food_plan_days, food_plan_day_items, food_add_plan_day_item and food_set_plan_day_item_state (Task 446, PT-835;
-- F-066 Today checklist; Question 123). Sources: ADR-025 (owner-only class), ADR-034 decisions 2 and 10 (food plan
-- tables), ADR-010 (idempotent commands), ADR-012 (errors are values), ADR-044 (health consent on reads).
--
-- An item is a meal or a workout with a label, a position and a state. Saving a generated meal plan creates the planned
-- meals (a deferred trigger on the plan's items, so save, swap and replace all reach it); the athlete adds other items
-- by hand. Owner-only: no trainer policy, no `private.can_read` call, no write grant. Only the owner sets a state.
-- Forward-only and additive (QG-10).

create table public.food_plan_days (
  id        uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.identity_profiles (id) on delete cascade,
  day       date not null check (isfinite(day)),
  unique (client_id, day),
  unique (id, client_id)
);
alter table public.food_plan_days enable row level security;
grant select on public.food_plan_days to authenticated;
create policy food_plan_days_owner on public.food_plan_days for select to authenticated using (
  client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- `plan_id` is set on a meal that a generated plan created and goes with that plan. A deleted meal slot keeps the item.
create table public.food_plan_day_items (
  id                   uuid primary key default gen_random_uuid(),
  day_id               uuid not null,
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  position             integer not null check (position >= 1),
  kind                 text not null check (kind in ('meal', 'workout')),
  label                text not null check (char_length(label) between 1 and 2000 and label = btrim(label)),
  state                text not null default 'planned' check (state in ('planned', 'done', 'skipped')),
  plan_id              uuid,
  meal_slot_id         uuid,
  revision             integer not null default 1 check (revision >= 1),
  updated_at           timestamptz,
  created_operation_id uuid unique,
  unique (day_id, position),
  foreign key (day_id, client_id) references public.food_plan_days (id, client_id) on delete cascade,
  foreign key (plan_id, client_id) references public.food_meal_plans (id, client_id) on delete cascade,
  foreign key (meal_slot_id, client_id) references public.food_meal_slots (id, client_id)
    on delete set null (meal_slot_id)
);
alter table public.food_plan_day_items enable row level security;
create index food_plan_day_items_client on public.food_plan_day_items (client_id);               -- T-199
create index food_plan_day_items_plan on public.food_plan_day_items (plan_id);
create index food_plan_day_items_slot on public.food_plan_day_items (meal_slot_id);
grant select on public.food_plan_day_items to authenticated;
create policy food_plan_day_items_owner on public.food_plan_day_items for select to authenticated using (
  client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

create function private.plan_day_item_json(i public.food_plan_day_items) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'date', (select d.day from public.food_plan_days d where d.id = i.day_id),
    'position', i.position, 'kind', i.kind, 'label', i.label, 'state', i.state, 'planId', i.plan_id,
    'mealSlotId', i.meal_slot_id, 'revision', i.revision);
$$;

-- The day row of a date, created when missing and locked until the transaction ends, so positions do not collide.
create function private.plan_day(p_client uuid, p_day date) returns uuid language sql volatile
set search_path = '' as $$
  insert into public.food_plan_days as d (client_id, day) values (p_client, p_day)
  on conflict (client_id, day) do update set day = d.day
  returning id;
$$;

-- Makes the planned meals of a generated plan match its items. Items already done or skipped stay, and their meal (same
-- date, slot and label) is not planned again.
create function private.sync_plan_day_items(p_plan_id uuid) returns void language plpgsql
set search_path = '' as $$
declare
  p public.food_meal_plans; r record; v_day uuid;
begin
  select * into p from public.food_meal_plans where id = p_plan_id and source = 'generator';
  if not found then return; end if;
  -- Only the newest generated plan of a week is shown; a change to an older one adds nothing.
  if exists (select 1 from public.food_meal_plans n
              where n.client_id = p.client_id and n.week_start = p.week_start and n.source = 'generator'
                and (n.created_at, n.id) > (p.created_at, p.id)) then
    return;
  end if;
  delete from public.food_plan_day_items where plan_id = p.id and state = 'planned';
  -- A newer generated plan of the same week replaces the planned meals of the older one.
  delete from public.food_plan_day_items x using public.food_meal_plans o
   where x.plan_id = o.id and o.client_id = p.client_id and o.week_start = p.week_start and o.id <> p.id
     and o.source = 'generator' and x.state = 'planned';
  for r in
    with wanted as (
      select p.week_start + (i.weekday - 1) as day, i.meal_slot_id,
             left(btrim(coalesce(rc.name, f.name)), 2000) as label, i.position,
             row_number() over (partition by i.weekday, i.meal_slot_id, coalesce(rc.name, f.name)
                                order by i.position) as nth
        from public.food_meal_plan_items i
        left join public.food_recipes rc on rc.id = i.recipe_id
        left join public.food_personal_foods f on f.id = i.food_id
       where i.plan_id = p.id
    )
    select w.* from wanted w
     where w.nth > (select count(*) from public.food_plan_day_items x
                      join public.food_plan_days d on d.id = x.day_id
                     where x.plan_id = p.id and d.day = w.day and x.meal_slot_id is not distinct from w.meal_slot_id
                       and x.label = w.label)
     order by w.day, w.position
  loop
    v_day := private.plan_day(p.client_id, r.day);
    insert into public.food_plan_day_items (day_id, client_id, position, kind, label, plan_id, meal_slot_id)
    values (v_day, p.client_id,
      (select coalesce(max(position), 0) + 1 from public.food_plan_day_items where day_id = v_day),
      'meal', r.label, p.id, r.meal_slot_id);
  end loop;
end $$;

create function private.food_meal_plan_items_sync() returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  perform private.sync_plan_day_items(case when tg_op = 'DELETE' then old.plan_id else new.plan_id end);
  return null;
end $$;

-- Deferred: a command rewrites a plan's items in several statements and the sync reads the final ones. A position or
-- lock change alone does not fire it.
create constraint trigger food_meal_plan_items_days
  after insert or delete or update of weekday, meal_slot_id, recipe_id, food_id on public.food_meal_plan_items
  deferrable initially deferred for each row execute function private.food_meal_plan_items_sync();

-- p_input = { date, kind: 'meal' | 'workout', label }. Adds one item at the end of the caller's day.
create function public.food_add_plan_day_item(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_date date; v_label text; v_day uuid; cur public.food_plan_day_items;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_add_plan_day_item', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'date', '') ~ '^\d{4}-\d{2}-\d{2}$' then
    begin
      v_date := (p_input->>'date')::date;
    exception when datetime_field_overflow or invalid_datetime_format then
      v_date := null;
    end;
  end if;
  if v_date is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"date","code":"required"}'));
  end if;
  if coalesce(p_input->>'kind', '') not in ('meal', 'workout') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"kind","code":"invalid"}'));
  end if;
  v_label := btrim(coalesce(p_input->>'label', ''));
  if v_label = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"label","code":"required"}'));
  end if;
  if char_length(v_label) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"label","code":"too_long"}'));
  end if;

  v_day := private.plan_day(auth.uid(), v_date);
  insert into public.food_plan_day_items (day_id, client_id, position, kind, label, created_operation_id)
  values (v_day, auth.uid(),
    (select coalesce(max(position), 0) + 1 from public.food_plan_day_items where day_id = v_day),
    p_input->>'kind', v_label, p_operation_id)
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.plan_day_item_json(cur)));
end $$;

-- p_input = { itemId, baseRevision, state: 'planned' | 'done' | 'skipped' }. Only the owner's item; `planned` undoes.
create function public.food_set_plan_day_item_state(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_plan_day_items;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_plan_day_item_state', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'itemId', '') !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"itemId","code":"invalid"}'));
  end if;
  if coalesce(p_input->>'baseRevision', '') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if coalesce(p_input->>'state', '') not in ('planned', 'done', 'skipped') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"state","code":"invalid"}'));
  end if;
  select * into cur from public.food_plan_day_items
   where id = (p_input->>'itemId')::uuid and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> (p_input->>'baseRevision')::integer then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.plan_day_item_json(cur))));
  end if;
  update public.food_plan_day_items set state = p_input->>'state', revision = cur.revision + 1, updated_at = now()
   where id = cur.id returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.plan_day_item_json(cur)));
end $$;

grant execute on function public.food_add_plan_day_item(uuid, jsonb),
  public.food_set_plan_day_item_state(uuid, jsonb) to authenticated;
