-- A diary entry with neither a catalog product nor a personal food merges by identical name and unit (owner,
-- 2026-12-24, on ADR-051); one without a name stays on its own line. Forward-only (QG-10): as 20261231098900, the diary
-- key alone changes.
create or replace function public.food_build_grocery_list(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_recipes jsonb; v_from date; v_to date; v_field text; v_text text; v_plan uuid;
  cur public.food_grocery_lists; v_lines integer;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_build_grocery_list', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_recipes := coalesce(p_input->'recipeIds', '[]'::jsonb);
  if jsonb_typeof(v_recipes) <> 'array' or exists (select 1 from jsonb_array_elements(v_recipes) r
      where jsonb_typeof(r) <> 'string' or r #>> '{}' !~* v_uuid)
     or (select count(*) <> count(distinct lower(r #>> '{}')) from jsonb_array_elements(v_recipes) r) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"recipeIds","code":"invalid"}'));
  end if;
  -- A range is both ends or neither.
  if p_input->>'from' is not null or p_input->>'to' is not null then
    foreach v_field in array array['from', 'to'] loop
      v_text := coalesce(p_input->>v_field, '');
      begin
        if v_text !~ '^\d{4}-\d{2}-\d{2}$' then v_text := null; end if;
        if v_field = 'from' then v_from := v_text::date; else v_to := v_text::date; end if;
      exception when datetime_field_overflow or invalid_datetime_format then
        v_text := null;
      end;
      if v_text is null then
        return private.op_finish(p_operation_id,
          private.err('invalid', jsonb_build_object('field', v_field, 'code', 'required')));
      end if;
    end loop;
    if v_to < v_from then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"to","code":"before_from"}'));
    end if;
  end if;
  if p_input->>'planId' is not null and p_input->>'planId' !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"planId","code":"invalid"}'));
  end if;
  v_plan := (p_input->>'planId')::uuid;
  if (select count(*) from public.food_recipes where client_id = auth.uid()
        and id in (select (r #>> '{}')::uuid from jsonb_array_elements(v_recipes) r))
     <> jsonb_array_length(v_recipes)
     or (v_plan is not null
       and not exists (select 1 from public.food_meal_plans where id = v_plan and client_id = auth.uid())) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;

  -- A build over 100 lines stores nothing, not even the empty list (audit N52): the block is rolled back.
  begin
    cur := private.grocery_list_for_write(p_operation_id);
    if exists (select 1 from public.food_grocery_items where list_id = cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"list","code":"not_empty"}'));
    end if;

    insert into public.food_grocery_items (list_id, client_id, position, label, quantity, unit, source_recipe_id)
    select cur.id, auth.uid(),
      (row_number() over (order by lower(m.label), m.unit, m.food_key))::integer,
      m.label, m.quantity, m.unit, m.recipe_id
      from (
        select s.food_key, s.unit, min(s.label) as label,
          greatest(round(sum(s.quantity), 12), 0.000000000001) as quantity,
          case when count(*) = count(s.recipe_id) and min(s.recipe_id::text) = max(s.recipe_id::text)
            then min(s.recipe_id::text)::uuid end as recipe_id
          from (
            select g.food_id::text as food_key, btrim(p.name) as label, 'g' as unit, g.grams as quantity, g.recipe_id
              from public.food_recipe_ingredients g
              join public.food_personal_foods p on p.id = g.food_id and p.client_id = g.client_id
             where g.client_id = auth.uid()
               and g.recipe_id in (select (r #>> '{}')::uuid from jsonb_array_elements(v_recipes) r)
            union all
            select coalesce(e.catalog_product_id::text, e.personal_food_id::text,
              'name:' || nullif(btrim(e.food_name), ''), e.id::text), nullif(btrim(e.food_name), ''),
              case e.portion_measure when 'mL' then 'ml' else e.portion_measure end, e.portion_quantity, null::uuid
              from public.food_entries e
             where e.client_id = auth.uid() and e.deleted_at is null and e.portion_quantity is not null
               and e.journal_date between v_from and v_to
            union all
            select g.food_id::text, btrim(p.name), 'g', g.grams * i.portion / r.batch_weight_grams, g.recipe_id
              from public.food_meal_plan_items i
              join public.food_recipes r on r.id = i.recipe_id and r.client_id = i.client_id
              join public.food_recipe_ingredients g on g.recipe_id = r.id and g.client_id = i.client_id
              join public.food_personal_foods p on p.id = g.food_id and p.client_id = i.client_id
             where i.plan_id = v_plan and i.client_id = auth.uid()
            union all
            select p.id::text, btrim(p.name), case p.basis when 'per_100_ml' then 'ml' else 'g' end, i.portion, null::uuid
              from public.food_meal_plan_items i
              join public.food_personal_foods p on p.id = i.food_id and p.client_id = i.client_id
             where i.plan_id = v_plan and i.client_id = auth.uid()
          ) s
         group by s.food_key, s.unit
      ) m;
    get diagnostics v_lines = row_count;
    if v_lines > 100 then raise exception using errcode = 'P0N52'; end if;
  exception when sqlstate 'P0N52' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"items","code":"too_many"}'));
  end;

  if v_lines > 0 then
    update public.food_grocery_lists set updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.grocery_list_json(cur)));
end $$;
