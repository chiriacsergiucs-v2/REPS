-- food_build_grocery_list (Task 165, PT-226; F-118). Sources: Question 102 (owner 2026-12-17: merge by food id; convert
-- within the mass and volume families, never between them; countables summed as pieces; round up to a buyable step),
-- ADR-010, ADR-012, ADR-025, ADR-044. Forward-only and additive (QG-10).
--
-- p_input = { recipeIds?: [uuid], from?: date, to?: date }. A chosen recipe gives each ingredient's grams of one batch.
-- A diary entry of the range gives its portion: its food id is the catalog product it came from, and an entry with no
-- food id is merged with nothing and stays its own line. An energy-only entry has no quantity and gives nothing.
-- Lines are merged by food id and unit only, so grams, millilitres and portions never meet. A line keeps a recipe as
-- its source when that recipe alone gave it.
--
-- Not applied: "round up to a buyable step" (Question 102). No step is recorded, so sums stay exact (12 decimals).
--
-- A build fills an empty list only (`list`, `not_empty`): nothing the client added or ticked is replaced, and a second
-- build never doubles a line. What a rebuild over a filled list does is not specified. With nothing to build the list
-- stays empty and the answer is ok (acceptance 4). Only the caller's rows are read (acceptance 3).

create function public.food_build_grocery_list(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_recipes jsonb; v_from date; v_to date; v_field text; v_text text; cur public.food_grocery_lists;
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
  if (select count(*) from public.food_recipes where client_id = auth.uid()
        and id in (select (r #>> '{}')::uuid from jsonb_array_elements(v_recipes) r))
     <> jsonb_array_length(v_recipes) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;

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
          select g.food_id as food_key, btrim(p.name) as label, 'g' as unit, g.grams as quantity, g.recipe_id
            from public.food_recipe_ingredients g
            join public.food_personal_foods p on p.id = g.food_id and p.client_id = g.client_id
           where g.client_id = auth.uid()
             and g.recipe_id in (select (r #>> '{}')::uuid from jsonb_array_elements(v_recipes) r)
          union all
          select coalesce(e.catalog_product_id, e.id), nullif(btrim(e.food_name), ''),
            case e.portion_measure when 'mL' then 'ml' else e.portion_measure end, e.portion_quantity, null::uuid
            from public.food_entries e
           where e.client_id = auth.uid() and e.deleted_at is null and e.portion_quantity is not null
             and e.journal_date between v_from and v_to
        ) s
       group by s.food_key, s.unit
    ) m;

  if found then
    update public.food_grocery_lists set updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.grocery_list_json(cur)));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_build_grocery_list(uuid, jsonb) to authenticated;
