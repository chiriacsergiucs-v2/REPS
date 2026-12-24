-- Trainer read of recipes, ingredient lines and servings through the nutrition grant (Task 888, Task 142 acceptance 5;
-- ADR-043 option B, accepted by the owner 2026-12-24; ADR-009, F-003, QG-13). No trainer write, no new command, no new
-- grant. Forward-only and additive (QG-10).
--
-- `food_recipes.entry_date` (decision 2) is the civil date of `created_at`, written once at insert and kept by a revise,
-- as for `food_personal_foods`: the create sends `entryZone` (an IANA zone) and the zone is stored beside the date. An
-- existing recipe has no recorded zone, so it takes the zone of its first ingredient's food (the same client's), else
-- UTC (no recipe without a line can be made by the command).
--
-- The trainer branch names another account (`client_id <> auth.uid()`), because `private.can_read` answers true for the
-- owner's own rows; written without it, the branch would give an owner the rows the health consent gate hides (ADR-044).
-- The owner branch keeps that consent condition; trainer reads follow the grant only.

alter table public.food_recipes add column entry_zone text, add column entry_date date;

update public.food_recipes r
   set entry_zone = z.zone, entry_date = (r.created_at at time zone z.zone)::date
  from (select x.id, coalesce((select f.entry_zone from public.food_recipe_ingredients i
                                 join public.food_personal_foods f on f.id = i.food_id
                                where i.recipe_id = x.id order by i.position limit 1), 'UTC') as zone
          from public.food_recipes x) z
 where z.id = r.id;

alter table public.food_recipes alter column entry_zone set not null, alter column entry_date set not null;

drop policy food_recipes_owner on public.food_recipes;
create policy food_recipes_owner_or_granted on public.food_recipes for select to authenticated using (
  (client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
                     where h.account_id = (select auth.uid()) and h.withdrawn_at is null)))
  or (client_id <> (select auth.uid())
    and private.can_read((select auth.uid()), client_id, 'nutrition', entry_date)));

-- A line is readable by a trainer only when its recipe is (decision 3). It stays readable when its food was
-- soft-deleted; the food itself is not (decision 4).
drop policy food_recipe_ingredients_owner on public.food_recipe_ingredients;
create policy food_recipe_ingredients_owner_or_granted on public.food_recipe_ingredients
  for select to authenticated using (
    (client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
                       where h.account_id = (select auth.uid()) and h.withdrawn_at is null)))
    or (client_id <> (select auth.uid()) and exists (select 1 from public.food_recipes r
          where r.id = food_recipe_ingredients.recipe_id and r.client_id = food_recipe_ingredients.client_id
            and private.can_read((select auth.uid()), r.client_id, 'nutrition', r.entry_date))));

-- A serving is readable by a trainer only when its food is current and readable (decision 3).
drop policy food_personal_servings_owner on public.food_personal_servings;
create policy food_personal_servings_owner_or_granted on public.food_personal_servings
  for select to authenticated using (
    (client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
                       where h.account_id = (select auth.uid()) and h.withdrawn_at is null)))
    or (client_id <> (select auth.uid()) and exists (select 1 from public.food_personal_foods f
          where f.id = food_personal_servings.food_id and f.client_id = food_personal_servings.client_id
            and f.deleted_at is null
            and private.can_read((select auth.uid()), f.client_id, 'nutrition', f.entry_date))));

-- C-FO-65 saveRecipe: as 20261231092700, plus `entryZone` on a create.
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
      updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    if not private.valid_zone(p_recipe->>'entryZone') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
    end if;
    insert into public.food_recipes (client_id, name, batch_weight_grams, entry_zone, entry_date, created_operation_id)
    values (auth.uid(), v_name, trim_scale((p_recipe->>'batchWeightGrams')::numeric), p_recipe->>'entryZone',
      (now() at time zone (p_recipe->>'entryZone'))::date, p_operation_id)                      -- ADR-043 decision 2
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
