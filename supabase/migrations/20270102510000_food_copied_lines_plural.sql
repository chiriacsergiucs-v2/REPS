-- food_copied_lines_plural (Task 1075; C-FO-101, F-128 In-app recipe library). A copied library recipe said "20 porții".
-- Romanian takes "de" after a whole number from 20 on whose last two digits are not 01 to 19: "20 de porții",
-- "100 de porții", but "101 porții" and "20,5 porții", as `food.measure.servingsCount` has it in the app.
-- Forward-only (QG-10).

-- Existing copies. The table has no triggers; the revision and `updated_at` stay, so a save in progress is not refused
-- as stale.
update public.food_recipes r
   set copied_lines = (select array_agg(regexp_replace(l.line, ': ([0-9]*[2-9][0-9]|[0-9]+00) porții$', ': \1 de porții')
                                        order by l.position)
                         from unnest(r.copied_lines) with ordinality l(line, position))
 where exists (select 1 from unnest(r.copied_lines) line where line ~ ': ([0-9]*[2-9][0-9]|[0-9]+00) porții$');

-- C-FO-101 food_copy_library_recipe: otherwise as in 20261231220000; `create or replace` keeps the grants.
create or replace function public.food_copy_library_recipe(p_operation_id uuid, p_input jsonb)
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
           when 'serving' then case
             when i.quantity = 1 then 'porție'
             when i.quantity >= 20 and i.quantity = trunc(i.quantity) and i.quantity % 100 not between 1 and 19
               then 'de porții'
             else 'porții' end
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
    copied_lines, entry_zone, entry_date, created_operation_id)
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
