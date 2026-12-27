-- The text of a copied library recipe keeps its own column (audit COR-3, owner decision 2026-12-26; C-FO-101, F-128
-- In-app recipe library). Sources: ADR-025 (additive food pattern), ADR-009 (authorization in the database), ADR-012
-- (errors are values). Forward-only (QG-10).
--
-- `ingredient_lines` is one text per ingredient row. A copy has no rows, so its text there was hidden or erased once the
-- owner added ingredients. `copied_lines` holds it: only `food_copy_library_recipe` writes it, and `food_save_recipe`
-- (20261231104400) names no such column, so a revise keeps it. The table grant and the select policy of `food_recipes`
-- cover the column, so a trainer with the nutrition grant reads it with the recipe (ADR-043).
--
-- The functions are otherwise as in 20261231104400 (recipe_json) and 20261231200000 (copy); `create or replace` keeps
-- the grants.

alter table public.food_recipes
  add column copied_lines text[] constraint food_recipes_copied_lines_check check (cardinality(copied_lines) <= 100);
comment on column public.food_recipes.copied_lines is
  'The ingredient lines of the library recipe this one was copied from, as text; null on any other recipe.';

-- Existing copies: lines, no cooked weight and no ingredient rows. The table has no triggers; the revision and
-- `updated_at` stay, so a save in progress is not refused as stale.
update public.food_recipes r
   set copied_lines = r.ingredient_lines, ingredient_lines = null
 where r.ingredient_lines is not null and r.batch_weight_grams is null
   and not exists (select 1 from public.food_recipe_ingredients i where i.recipe_id = r.id);

create or replace function private.recipe_json(r public.food_recipes) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'clientId', r.client_id, 'name', r.name,
    'batchWeightGrams', trim_scale(r.batch_weight_grams)::text, 'sourceUrl', r.source_url,
    'cookMinutes', r.cook_minutes, 'costLevel', r.cost_level, 'portions', r.portions,
    'instructions', r.instructions, 'ingredientLines', to_jsonb(r.ingredient_lines),
    'copiedLines', to_jsonb(r.copied_lines),
    'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodId', i.food_id,
      'grams', trim_scale(i.grams)::text) order by i.position)
      from public.food_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb),
    'createdAt', r.created_at, 'updatedAt', r.updated_at, 'revision', r.revision);
$$;

-- C-FO-101 food_copy_library_recipe: the lines go to `copied_lines`; `ingredient_lines` stays null.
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
