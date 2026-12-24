-- Cook time and cost level of a recipe, and the two library filters (Task 324, PT-621; PF-071, F-116 Budget and
-- time-friendly meal options). Sources: ADR-025 (additive food pattern), Question 104 (owner 2026-12-17: three cost bands
-- per serving: cheap, medium, expensive), ADR-012 (errors are values), C-FO-62, C-FO-65. Forward-only and additive
-- (QG-10): existing rows keep both columns empty, nothing is backfilled, no price or currency is stored.
--
-- `cook_minutes` is a whole number of minutes, 0 or more; no upper bound is recorded by the owner, so none is invented
-- (the command reads at most 9 digits so the cast cannot overflow). `cost_level` is the owner's band.

alter table public.food_recipes
  add column cook_minutes integer constraint food_recipes_cook_minutes_check check (cook_minutes >= 0),
  add column cost_level text constraint food_recipes_cost_level_check
    check (cost_level in ('cheap', 'medium', 'expensive'));
alter table public.food_library_recipes
  add column cook_minutes integer constraint food_library_recipes_cook_minutes_check check (cook_minutes >= 0),
  add column cost_level text constraint food_library_recipes_cost_level_check
    check (cost_level in ('cheap', 'medium', 'expensive'));

-- The Recipe value of the contracts, plus `cookMinutes` and `costLevel` (null when empty).
create or replace function private.recipe_json(r public.food_recipes) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'clientId', r.client_id, 'name', r.name,
    'batchWeightGrams', trim_scale(r.batch_weight_grams)::text, 'sourceUrl', r.source_url,
    'cookMinutes', r.cook_minutes, 'costLevel', r.cost_level,
    'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodId', i.food_id,
      'grams', trim_scale(i.grams)::text) order by i.position)
      from public.food_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb),
    'createdAt', r.created_at, 'updatedAt', r.updated_at, 'revision', r.revision);
$$;

-- C-FO-65 saveRecipe: as 20261231096700, plus the optional `cookMinutes` and `costLevel` (same rule as `sourceUrl`:
-- absent keeps the stored value on a revise, JSON null removes it).
create or replace function public.food_save_recipe(p_operation_id uuid, p_recipe jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_line jsonb; v_pos integer := 0; cur public.food_recipes; v_result jsonb;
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
  if jsonb_typeof(p_recipe->'ingredients') is distinct from 'array' or jsonb_array_length(p_recipe->'ingredients') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"ingredients","code":"required"}'));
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
    if not exists (select 1 from public.food_personal_foods
                    where id = (v_line->>'foodId')::uuid and client_id = auth.uid() and deleted_at is null) then
      return private.op_finish(p_operation_id, private.err('not_found', jsonb_build_object('line', v_pos)));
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
      updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    if not private.valid_zone(p_recipe->>'entryZone') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
    end if;
    insert into public.food_recipes (client_id, name, batch_weight_grams, source_url, cook_minutes, cost_level,
      entry_zone, entry_date, created_operation_id)
    values (auth.uid(), v_name, trim_scale((p_recipe->>'batchWeightGrams')::numeric), p_recipe->>'sourceUrl',
      (p_recipe->>'cookMinutes')::integer, p_recipe->>'costLevel', p_recipe->>'entryZone', (now() at time zone (p_recipe->>'entryZone'))::date,              -- ADR-043 decision 2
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

-- C-FO-62 searchLibrary: as 20261231092500, plus two optional filters and the two values in each recipe. A filter keeps
-- the recipes at or under the asked cook time, and at or under the asked cost band (cheap < medium < expensive); a
-- recipe whose value is empty does not match that filter. A filter left out changes nothing, so a call with `p_query`
-- alone behaves as before. The one-argument function is dropped, or that call would be ambiguous.
drop function public.food_search_library(text);
create function public.food_search_library(p_query text, p_max_cook_minutes integer default null,
  p_max_cost_level text default null)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_q text := btrim(coalesce(p_query, ''));
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated')); end if;
  if v_q = '' then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'query', 'code', 'required'));
  end if;
  if p_max_cook_minutes < 0 then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'maxCookMinutes', 'code', 'invalid'));
  end if;
  if p_max_cost_level not in ('cheap', 'medium', 'expensive') then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'maxCostLevel', 'code', 'invalid'));
  end if;
  return jsonb_build_object('ok', true, 'value', jsonb_build_object('recipes', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'portions', r.portions,
      'energyPerPortion', trim_scale(r.energy_per_portion)::text, 'energyUnit', r.energy_unit,
      'cookMinutes', r.cook_minutes, 'costLevel', r.cost_level,
      'steps', coalesce((select jsonb_agg(s.text order by s.position)
        from public.food_library_recipe_steps s where s.recipe_id = r.id), '[]'::jsonb),
      'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodName', i.food_name,
        'quantity', trim_scale(i.quantity)::text, 'measure', i.measure) order by i.position)
        from public.food_library_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb))
      order by r.title, r.id)
    from (select * from public.food_library_recipes x
           where to_tsvector('simple', x.title) @@ websearch_to_tsquery('simple', v_q)
             and (p_max_cook_minutes is null or x.cook_minutes <= p_max_cook_minutes)
             and (p_max_cost_level is null or array_position(array['cheap', 'medium', 'expensive'], x.cost_level)
                  <= array_position(array['cheap', 'medium', 'expensive'], p_max_cost_level))
           order by x.title, x.id limit 50) r), '[]'::jsonb)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.food_save_recipe(uuid, jsonb) to authenticated;
grant execute on function public.food_search_library(text, integer, text) to authenticated;
