-- Copy a library recipe into the caller's own recipes (Task 283; F-128 In-app recipe library). Sources: ADR-025
-- (additive food pattern), ADR-009 (authorization in the database), ADR-010 (idempotent commands), ADR-012 (errors are
-- values). Forward-only (QG-10).
--
-- A library line is a name, a quantity and a measure: it has no personal food, no grams for every measure and no
-- nutrient values, and the library records no cooked batch weight. `food_save_recipe` requires all of these, so a copy
-- cannot go through it and none of them is invented: the copy keeps the lines as text (`ingredient_lines`), its
-- portions, cook time and cost level, and its steps, with no ingredient rows and no batch weight. The per-portion and
-- per-100 g views give no row for such a recipe, so the app says its values cannot be derived until the owner edits it.
-- The library's energy per portion is not copied: an own recipe has no column for a typed energy.

-- Unknown is null, never zero. The check `batch_weight_grams > 0` stays and passes for null.
alter table public.food_recipes alter column batch_weight_grams drop not null;

-- C-FO-101 food_copy_library_recipe. p_input = { libraryRecipeId, entryZone }. The library rows are only read. The same
-- operation id returns the first result, so a repeated copy creates one recipe. The health consent gate is the one of
-- every `food_` command (`op_begin`).
create function public.food_copy_library_recipe(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_lines text[]; src public.food_library_recipes; cur public.food_recipes;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_copy_library_recipe', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'libraryRecipeId', '') !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"libraryRecipeId","code":"invalid"}'));
  end if;
  if not private.valid_zone(p_input->>'entryZone') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  select * into src from public.food_library_recipes where id = (p_input->>'libraryRecipeId')::uuid;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;

  -- The limits of an own recipe (20261231104400, 20261231104900) are refused, not cut.
  select coalesce(array_agg(i.food_name || ': ' || replace(trim_scale(i.quantity)::text, '.', ',') || ' '
      || case i.measure
           when 'serving' then case when i.quantity = 1 then 'porție' else 'porții' end
           when 'piece' then 'buc.'
           when 'mL' then 'ml'
           else i.measure end
      order by i.position), '{}')
    into v_lines from public.food_library_recipe_ingredients i where i.recipe_id = src.id;
  if char_length(btrim(src.title)) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}'));
  end if;
  if cardinality(v_lines) > 100
     or exists (select 1 from unnest(v_lines) l where char_length(l) > 2000) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"ingredientLines","code":"too_long"}'));
  end if;
  if exists (select 1 from public.food_library_recipe_steps s
              where s.recipe_id = src.id and char_length(btrim(s.text)) not between 1 and 2000) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"steps","code":"too_long"}'));
  end if;

  insert into public.food_recipes (client_id, name, batch_weight_grams, cook_minutes, cost_level, portions,
    ingredient_lines, entry_zone, entry_date, created_operation_id)
  values (auth.uid(), btrim(src.title), null, src.cook_minutes, src.cost_level, src.portions, v_lines,
    p_input->>'entryZone', (now() at time zone (p_input->>'entryZone'))::date, p_operation_id)
  returning * into cur;
  insert into public.food_recipe_steps (recipe_id, client_id, position, text)
  select cur.id, auth.uid(), row_number() over (order by s.position), s.text
    from public.food_library_recipe_steps s where s.recipe_id = src.id;

  return private.op_finish(p_operation_id, private.ok(private.recipe_json(cur)));
end $$;

-- Exposed function of this file (§4.8, D-438): last statement of the file.
grant execute on function public.food_copy_library_recipe(uuid, jsonb) to authenticated;
