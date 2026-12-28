-- food_plan_templates and food_apply_plan_template (Task 451 acceptance 1-3; PF-075). Sources: ADR-025 (shared
-- read-only food reference table, as food_library_recipes), ADR-034 (the food-owned Plan), ADR-048 (one plan per client
-- and week), ADR-010 (idempotent commands), ADR-012 (errors are values), ADR-044 (health consent). Forward-only (QG-10).
--
-- Structure only: no row is loaded. The content source, reviewer and licence are open (Question 865) and no diet content
-- is written before the owner supplies them. Rows are loaded by an owner or migration process outside the client roles.
--
-- `body` is { "items": [ { "weekday": 1..7, "meal": n, "portion": "decimal",
--   "food": { "name", "basis": "per_100_g" | "per_100_ml", "energyUnit": "kcal" | "kJ", "energyValue": "decimal",
--             "proteinPerBasis"?, "fatPerBasis"?, "carbohydratePerBasis"? } } ] }, 1 to 100 items.
-- `meal` is the position of one of the client's own meal slots. `portion` is grams or millilitres of the food's basis.
-- A template carries the food values itself, so it names no row of any client.

create table public.food_plan_templates (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 200),
  goal       text not null check (char_length(btrim(goal)) between 1 and 200),
  body       jsonb not null constraint food_plan_templates_body_check check (
    case when jsonb_typeof(body->'items') = 'array' then jsonb_array_length(body->'items') between 1 and 100
    else false end),
  created_at timestamptz not null default now()
);
alter table public.food_plan_templates enable row level security;
grant select on public.food_plan_templates to authenticated;
create policy food_plan_templates_read on public.food_plan_templates for select to authenticated using (true);

-- applyPlanTemplate. p_input = { templateId, weekStart, entryZone }. Creates a draft plan (`source` `self`) of the
-- week from the template. A week that already has a plan, draft or accepted, is never changed: `stale_revision` with that
-- plan, as food_save_plan answers (ADR-048). Each food of the template is the caller's current personal food with the
-- same name and values, else it is created. A refusal stores nothing. The health consent is checked by op_begin.
create function public.food_apply_plan_template(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_week date; v_zone text; v_body jsonb; v_item jsonb; v_food jsonb; v_pos integer := 0;
  v_ok boolean; v_key text; v_slot uuid; v_slots uuid[] := '{}'; v_food_id uuid; cur public.food_meal_plans;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_decimal constant text := '^[0-9]{1,20}(\.[0-9]{1,20})?$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_apply_plan_template', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'templateId', '') !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"templateId","code":"invalid"}'));
  end if;
  if coalesce(p_input->>'weekStart', '') ~ '^\d{4}-\d{2}-\d{2}$' then
    begin
      v_week := (p_input->>'weekStart')::date;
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
  v_zone := p_input->>'entryZone';
  if not private.valid_zone(v_zone) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  select t.body into v_body from public.food_plan_templates t where t.id = (p_input->>'templateId')::uuid;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;

  -- First pass: every line is checked and its meal slot found and locked; nothing is written yet.
  for v_item in select value from jsonb_array_elements(v_body->'items') loop
    v_pos := v_pos + 1;
    v_food := v_item->'food';
    v_ok := coalesce(v_item->>'weekday', '') ~ '^[1-7]$' and coalesce(v_item->>'meal', '') ~ '^[1-9][0-9]?$'
      and coalesce(v_item->>'portion', '') ~ v_decimal and jsonb_typeof(v_food) is not distinct from 'object'
      and char_length(btrim(coalesce(v_food->>'name', ''))) between 1 and 2000
      and coalesce(v_food->>'basis', '') in ('per_100_g', 'per_100_ml')
      and coalesce(v_food->>'energyUnit', '') in ('kcal', 'kJ')
      and coalesce(v_food->>'energyValue', '') ~ v_decimal;
    foreach v_key in array array['proteinPerBasis', 'fatPerBasis', 'carbohydratePerBasis'] loop
      v_ok := v_ok and (v_food->>v_key is null or v_food->>v_key ~ v_decimal);
    end loop;
    if v_ok then v_ok := (v_item->>'portion')::numeric > 0; end if;
    if not coalesce(v_ok, false) then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', 'template', 'code', 'invalid', 'line', v_pos)));
    end if;
    select s.id into v_slot from public.food_meal_slots s
     where s.client_id = auth.uid() and s.position = (v_item->>'meal')::integer for share;
    if not found then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', 'mealSlots', 'code', 'missing', 'line', v_pos)));
    end if;
    v_slots := v_slots || v_slot;
  end loop;

  -- One plan per client and week (ADR-048). The unique index decides, so a save at the same time cannot be replaced.
  insert into public.food_meal_plans (client_id, week_start, created_operation_id)
  values (auth.uid(), v_week, p_operation_id)
  on conflict (client_id, week_start) do nothing
  returning * into cur;
  if cur.id is null then
    select * into cur from public.food_meal_plans where client_id = auth.uid() and week_start = v_week;
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.meal_plan_json(cur))));
  end if;

  v_pos := 0;
  for v_item in select value from jsonb_array_elements(v_body->'items') loop
    v_pos := v_pos + 1;
    v_food := v_item->'food';
    select f.id into v_food_id from public.food_personal_foods f
     where f.client_id = auth.uid() and f.deleted_at is null and f.name = btrim(v_food->>'name')
       and f.basis = v_food->>'basis' and f.energy_unit = v_food->>'energyUnit'
       and f.energy_value = (v_food->>'energyValue')::numeric
       and f.protein_per_basis is not distinct from (v_food->>'proteinPerBasis')::numeric
       and f.fat_per_basis is not distinct from (v_food->>'fatPerBasis')::numeric
       and f.carbohydrate_per_basis is not distinct from (v_food->>'carbohydratePerBasis')::numeric
     order by f.created_at, f.id limit 1 for share;
    if not found then
      insert into public.food_personal_foods (client_id, name, basis, energy_unit, energy_value, protein_per_basis,
        fat_per_basis, carbohydrate_per_basis, entry_zone, entry_date, created_operation_id)
      values (auth.uid(), btrim(v_food->>'name'), v_food->>'basis', v_food->>'energyUnit',
        trim_scale((v_food->>'energyValue')::numeric), (v_food->>'proteinPerBasis')::numeric,
        (v_food->>'fatPerBasis')::numeric, (v_food->>'carbohydratePerBasis')::numeric, v_zone,
        (now() at time zone v_zone)::date, md5(p_operation_id::text || ':' || v_pos)::uuid)            -- ADR-035
      returning id into v_food_id;
    end if;
    insert into public.food_meal_plan_items (plan_id, client_id, position, weekday, meal_slot_id, food_id, portion)
    values (cur.id, auth.uid(), v_pos, (v_item->>'weekday')::integer, v_slots[v_pos], v_food_id,
      trim_scale((v_item->>'portion')::numeric));
  end loop;

  return private.op_finish(p_operation_id, private.ok(private.meal_plan_json(cur)));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_apply_plan_template(uuid, jsonb) to authenticated;
