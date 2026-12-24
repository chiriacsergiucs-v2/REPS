-- A recipe's instructions and its ingredient text lines (Task 440, PT-829; PF-058 Recipe builder and dictation).
-- Sources: ADR-025 (additive food pattern, Question 64), ADR-043 (trainer read of recipes), ADR-012 (errors are values),
-- C-FO-65. Forward-only and additive (QG-10): an existing recipe keeps both columns null, nothing is backfilled.
--
-- `ingredient_lines` holds the lines the client confirmed, as typed and in their order. They are text only: the
-- ingredients that give the nutrition stay in `food_recipe_ingredients`. Only the owner writes, through
-- `food_save_recipe`; the existing select policy of `food_recipes` covers both columns, so a trainer with the nutrition
-- grant reads them with the recipe (ADR-043). The limits are the recorded ones: 2000 characters of a text (20261231091800)
-- and 100 lines of a recipe (audit N52). Nothing is trimmed or rewritten (ADR-012).
--
-- `instructions` and `ingredientLines` in `food_save_recipe` are optional: absent keeps the stored value on a revise,
-- JSON `null` removes it. The functions are otherwise as in 20261231097350 (recipe_json) and 20261231098500
-- (saveRecipe); `create or replace` keeps the grants.

alter table public.food_recipes
  add column instructions text constraint food_recipes_instructions_check check (char_length(instructions) between 1 and 2000),
  add column ingredient_lines text[] constraint food_recipes_ingredient_lines_check check (cardinality(ingredient_lines) <= 100);

create or replace function private.recipe_json(r public.food_recipes) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'clientId', r.client_id, 'name', r.name,
    'batchWeightGrams', trim_scale(r.batch_weight_grams)::text, 'sourceUrl', r.source_url,
    'cookMinutes', r.cook_minutes, 'costLevel', r.cost_level, 'portions', r.portions,
    'instructions', r.instructions, 'ingredientLines', to_jsonb(r.ingredient_lines),
    'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodId', i.food_id,
      'grams', trim_scale(i.grams)::text) order by i.position)
      from public.food_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb),
    'createdAt', r.created_at, 'updatedAt', r.updated_at, 'revision', r.revision);
$$;

create or replace function public.food_save_recipe(p_operation_id uuid, p_recipe jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_line jsonb; v_pos integer := 0; v_basis text; v_unit text; v_first_unit text; cur public.food_recipes; v_result jsonb;
  v_lines text[];
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_recipe', coalesce(p_recipe, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(coalesce(p_recipe->>'name', ''));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then                                                            -- typed_bounds convention
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}'));
  end if;
  if coalesce(p_recipe->>'batchWeightGrams', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$'
     or (p_recipe->>'batchWeightGrams')::numeric <= 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"batchWeightGrams","code":"positive"}'));
  end if;
  if p_recipe ? 'sourceUrl' and jsonb_typeof(p_recipe->'sourceUrl') <> 'null' then             -- Task 279
    if char_length(p_recipe->>'sourceUrl') > 2000 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sourceUrl","code":"too_long"}'));
    end if;
    if jsonb_typeof(p_recipe->'sourceUrl') <> 'string' or not private.valid_source_url(p_recipe->>'sourceUrl') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sourceUrl","code":"invalid"}'));
    end if;
  end if;
  if p_recipe ? 'cookMinutes' and jsonb_typeof(p_recipe->'cookMinutes') <> 'null'              -- Task 324
     and p_recipe->>'cookMinutes' !~ '^[0-9]{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"cookMinutes","code":"invalid"}'));
  end if;
  if p_recipe ? 'costLevel' and jsonb_typeof(p_recipe->'costLevel') <> 'null'
     and p_recipe->>'costLevel' not in ('cheap', 'medium', 'expensive') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"costLevel","code":"invalid"}'));
  end if;
  if p_recipe ? 'portions' and jsonb_typeof(p_recipe->'portions') <> 'null'                   -- Task 180
     and p_recipe->>'portions' !~ '^[1-9][0-9]{0,8}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"portions","code":"positive"}'));
  end if;
  if p_recipe ? 'instructions' and jsonb_typeof(p_recipe->'instructions') <> 'null' then       -- Task 440
    if jsonb_typeof(p_recipe->'instructions') <> 'string' or btrim(p_recipe->>'instructions', E' \t\r\n') = '' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"instructions","code":"invalid"}'));
    end if;
    if char_length(p_recipe->>'instructions') > 2000 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"instructions","code":"too_long"}'));
    end if;
  end if;
  if p_recipe ? 'ingredientLines' and jsonb_typeof(p_recipe->'ingredientLines') <> 'null' then
    if jsonb_typeof(p_recipe->'ingredientLines') <> 'array' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"ingredientLines","code":"invalid"}'));
    end if;
    if jsonb_array_length(p_recipe->'ingredientLines') > 100 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"ingredientLines","code":"too_many"}'));
    end if;
    for v_line in select value from jsonb_array_elements(p_recipe->'ingredientLines') loop
      v_pos := v_pos + 1;
      if jsonb_typeof(v_line) <> 'string' or btrim(v_line #>> '{}', E' \t\r\n') = '' then
        return private.op_finish(p_operation_id, private.err('invalid',
          jsonb_build_object('field', 'ingredientLines', 'code', 'invalid', 'line', v_pos)));
      end if;
      if char_length(v_line #>> '{}') > 2000 then
        return private.op_finish(p_operation_id, private.err('invalid',
          jsonb_build_object('field', 'ingredientLines', 'code', 'too_long', 'line', v_pos)));
      end if;
    end loop;
    select coalesce(array_agg(value order by ordinality), '{}') into v_lines
      from jsonb_array_elements_text(p_recipe->'ingredientLines') with ordinality;
    v_pos := 0;
  end if;
  if jsonb_typeof(p_recipe->'ingredients') is distinct from 'array' or jsonb_array_length(p_recipe->'ingredients') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"ingredients","code":"required"}'));
  end if;

  -- At most 100 lines (audit N52). A recipe saved before the bound may still be saved as long as it does not grow.
  if jsonb_array_length(p_recipe->'ingredients') > greatest(100, (select count(*) from public.food_recipe_ingredients g
       where g.client_id = auth.uid() and g.recipe_id::text = lower(p_recipe->>'recipeId'))) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"ingredients","code":"too_many"}'));
  end if;

  for v_line in select value from jsonb_array_elements(p_recipe->'ingredients') loop
    v_pos := v_pos + 1;
    if jsonb_typeof(v_line) is distinct from 'object' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'ingredients', 'code', 'required', 'line', v_pos)));
    end if;
    if coalesce(v_line->>'foodId', '') !~* v_uuid then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'foodId', 'code', 'invalid', 'line', v_pos)));
    end if;
    if coalesce(v_line->>'grams', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' or (v_line->>'grams')::numeric <= 0 then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'grams', 'code', 'positive', 'line', v_pos)));
    end if;
    -- `for share` holds the food until commit, so its basis and unit cannot change between this check and the insert.
    select basis, energy_unit into v_basis, v_unit from public.food_personal_foods
     where id = (v_line->>'foodId')::uuid and client_id = auth.uid() and deleted_at is null for share;
    if not found then
      return private.op_finish(p_operation_id, private.err('not_found', jsonb_build_object('line', v_pos)));
    end if;
    if v_basis <> 'per_100_g' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'foodId', 'code', 'mass_only', 'line', v_pos)));
    end if;
    v_first_unit := coalesce(v_first_unit, v_unit);
    if v_unit <> v_first_unit then                                                              -- BR-003
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'energyUnit', 'code', 'mismatch', 'line', v_pos)));
    end if;
  end loop;

  if p_recipe ? 'recipeId' then
    if coalesce(p_recipe->>'recipeId', '') !~* v_uuid then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"recipeId","code":"invalid"}'));
    end if;
    if p_recipe->>'baseRevision' is null or p_recipe->>'baseRevision' !~ '^\d{1,9}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
    end if;
    select * into cur from public.food_recipes
     where id = (p_recipe->>'recipeId')::uuid and client_id = auth.uid() for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision <> (p_recipe->>'baseRevision')::integer then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.recipe_json(cur))));
    end if;
    delete from public.food_recipe_ingredients where recipe_id = cur.id;
    update public.food_recipes set name = v_name, batch_weight_grams = trim_scale((p_recipe->>'batchWeightGrams')::numeric),
      source_url = case when p_recipe ? 'sourceUrl' then p_recipe->>'sourceUrl' else source_url end,
      cook_minutes = case when p_recipe ? 'cookMinutes' then (p_recipe->>'cookMinutes')::integer else cook_minutes end,
      cost_level = case when p_recipe ? 'costLevel' then p_recipe->>'costLevel' else cost_level end,
      portions = case when p_recipe ? 'portions' then (p_recipe->>'portions')::integer else portions end,
      instructions = case when p_recipe ? 'instructions' then p_recipe->>'instructions' else instructions end,
      ingredient_lines = case when p_recipe ? 'ingredientLines' then v_lines else ingredient_lines end,
      updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    if not private.valid_zone(p_recipe->>'entryZone') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
    end if;
    insert into public.food_recipes (client_id, name, batch_weight_grams, source_url, cook_minutes, cost_level,
      portions, instructions, ingredient_lines, entry_zone, entry_date, created_operation_id)
    values (auth.uid(), v_name, trim_scale((p_recipe->>'batchWeightGrams')::numeric), p_recipe->>'sourceUrl',
      (p_recipe->>'cookMinutes')::integer, p_recipe->>'costLevel', (p_recipe->>'portions')::integer,
      p_recipe->>'instructions', v_lines,
      p_recipe->>'entryZone', (now() at time zone (p_recipe->>'entryZone'))::date,              -- ADR-043 decision 2
      p_operation_id)
    returning * into cur;
  end if;

  v_pos := 0;
  for v_line in select value from jsonb_array_elements(p_recipe->'ingredients') loop
    v_pos := v_pos + 1;
    insert into public.food_recipe_ingredients (recipe_id, client_id, food_id, position, grams)
    values (cur.id, auth.uid(), (v_line->>'foodId')::uuid, v_pos, trim_scale((v_line->>'grams')::numeric));
  end loop;

  v_result := private.ok(private.recipe_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;
