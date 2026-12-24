-- A recipe's portions count and the per-portion view (Task 180, PT-241; F-115 Recipes with calories and macros per
-- portion). Sources: ADR-034 decision 10 (an added column of a food planning table cites it), ADR-025, Question 130
-- (owner rule: a per-portion value is derived by a SQL view, never on the device), BR-003 (kcal and kJ are never summed
-- or converted), ADR-012. Forward-only and additive (QG-10): an existing recipe keeps no portions count, nothing is
-- backfilled. The protein, fat and carbohydrate per basis of an ingredient line are those of the line's personal food
-- (the line references it), so they are not copied onto the line.

alter table public.food_recipes add column portions integer constraint food_recipes_portions_check check (portions >= 1);

-- One row per recipe of the caller, values unrounded. A value is null (unknown, never zero) when the recipe has no
-- portions count, a line is not a per-100-g food, or, for a macro, a line's food has no value; energy also when the
-- lines are not in one energy unit. Owner-only, although a trainer with the grant reads the recipe rows (ADR-043).
create view public.food_recipe_nutrition with (security_invoker = true) as
  select r.id as recipe_id, r.client_id, r.portions, t.energy_unit,
    trim_scale(t.energy / r.portions) as energy_per_portion,
    trim_scale(t.protein / r.portions) as protein_g_per_portion,
    trim_scale(t.fat / r.portions) as fat_g_per_portion,
    trim_scale(t.carbohydrate / r.portions) as carbohydrate_g_per_portion
  from public.food_recipes r
  cross join lateral (
    select
      case when count(distinct f.energy_unit) = 1 then min(f.energy_unit) end as energy_unit,
      case when count(*) filter (where f.basis = 'per_100_g') = count(*) and count(distinct f.energy_unit) = 1
        then sum(f.energy_value * i.grams * 0.01) end as energy,
      case when count(*) filter (where f.basis = 'per_100_g') = count(*) and count(f.protein_per_basis) = count(*)
        then sum(f.protein_per_basis * i.grams * 0.01) end as protein,
      case when count(*) filter (where f.basis = 'per_100_g') = count(*) and count(f.fat_per_basis) = count(*)
        then sum(f.fat_per_basis * i.grams * 0.01) end as fat,
      case when count(*) filter (where f.basis = 'per_100_g') = count(*) and count(f.carbohydrate_per_basis) = count(*)
        then sum(f.carbohydrate_per_basis * i.grams * 0.01) end as carbohydrate
    from public.food_recipe_ingredients i
    left join public.food_personal_foods f on f.id = i.food_id
    where i.recipe_id = r.id) t
  where r.client_id = (select auth.uid());
grant select on public.food_recipe_nutrition to authenticated;

-- The Recipe value of the contracts, as 20261231096710, plus `portions` (null when empty).
create or replace function private.recipe_json(r public.food_recipes) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'clientId', r.client_id, 'name', r.name,
    'batchWeightGrams', trim_scale(r.batch_weight_grams)::text, 'sourceUrl', r.source_url,
    'cookMinutes', r.cook_minutes, 'costLevel', r.cost_level, 'portions', r.portions,
    'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodId', i.food_id,
      'grams', trim_scale(i.grams)::text) order by i.position)
      from public.food_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb),
    'createdAt', r.created_at, 'updatedAt', r.updated_at, 'revision', r.revision);
$$;

-- C-FO-65 saveRecipe: as 20261231097100, plus the optional `portions` (a whole number, 1 or more; absent keeps the
-- stored one on a revise, JSON null removes it).
create or replace function public.food_save_recipe(p_operation_id uuid, p_recipe jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_line jsonb; v_pos integer := 0; v_basis text; v_unit text; v_first_unit text; cur public.food_recipes; v_result jsonb;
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
      updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    if not private.valid_zone(p_recipe->>'entryZone') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
    end if;
    insert into public.food_recipes (client_id, name, batch_weight_grams, source_url, cook_minutes, cost_level,
      portions,      entry_zone, entry_date, created_operation_id)
    values (auth.uid(), v_name, trim_scale((p_recipe->>'batchWeightGrams')::numeric), p_recipe->>'sourceUrl',
      (p_recipe->>'cookMinutes')::integer, p_recipe->>'costLevel', (p_recipe->>'portions')::integer,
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

-- Exposed function of this group (§4.8, D-438): last statement of the file. `create or replace` keeps the grant.
grant execute on function public.food_save_recipe(uuid, jsonb) to authenticated;
