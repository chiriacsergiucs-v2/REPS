-- food_recipes, food_recipe_ingredients and food_save_recipe (Task 142, PT-203; PF-004 custom foods and recipes, F-099).
-- Sources: ADR-025 (additive owner-only food pattern), ADR-035 (personal foods), ADR-010 (idempotent commands), ADR-012
-- (errors are values), D-431 (revision on every edit), Question 67 (a new data kind is owner-only), contract C-FO-65.
-- Owner decision 2026-12-20 (G11): this is the recipe-tables task that Tasks 279 and 324 follow.
--
-- A recipe is a named dish made of the client's own personal foods with the cooked batch weight in grams. Out of this
-- task (PT-203): no portions column or per-portion view (PF-067), no steps table (PF-065), no instructions text, no URL.
--
-- Owner-only: acceptance 5 of the task lets a trainer read recipes through the nutrition predicate, but Question 67
-- makes a new data kind owner-only and ADR-035 covers personal foods only; no ADR gives a trainer a read of recipes, so
-- neither table has a trainer policy and nothing here calls `private.can_read` (ADR-025 rule 1; the trainer read is
-- logged as debt on Task 142 and needs its own ADR). Reads go through row-level security; there is no insert, update
-- or delete policy and no table grant besides select, so writes go only through `food_save_recipe`.
--
-- The ingredient food reference points to a personal food of the same client only (AC 2): the pair (food id, client id)
-- references the unique pair added to `food_personal_foods` in 20261231092600, so another client's food is refused by
-- the database. The foreign keys stay inside the food domain (EN-8). Nothing is converted or clamped (ADR-012).
--
-- Digits: a number text is limited to 20 digits before and after the point, so a cast never overflows into a raw error
-- (QG-15); the name is limited to 2000 characters as in 20261231091800. No value cap on grams is recorded by the owner.
-- Ruling: a recipe with no ingredient is refused (`ingredients` `required`), as a saved meal with no line is; no cap on
-- the number of ingredients is recorded by the owner, so none is invented.

create table public.food_recipes (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  name                 text not null check (char_length(btrim(name)) between 1 and 2000),
  batch_weight_grams   numeric not null check (batch_weight_grams > 0),                         -- AC 3
  created_at           timestamptz not null default now(),
  updated_at           timestamptz,
  revision             integer not null default 1 check (revision >= 1),
  created_operation_id uuid not null unique
);
alter table public.food_recipes enable row level security;
create index food_recipes_client on public.food_recipes (client_id);                           -- T-199
grant select on public.food_recipes to authenticated;
create policy food_recipes_owner on public.food_recipes
  for select to authenticated using (client_id = (select auth.uid()));

create table public.food_recipe_ingredients (
  id        uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.food_recipes (id) on delete cascade,
  client_id uuid not null references public.identity_profiles (id) on delete cascade,
  food_id   uuid not null,
  position  integer not null check (position >= 1),
  grams     numeric not null check (grams > 0),
  unique (recipe_id, position),
  foreign key (food_id, client_id) references public.food_personal_foods (id, client_id)
);
alter table public.food_recipe_ingredients enable row level security;
create index food_recipe_ingredients_client on public.food_recipe_ingredients (client_id);     -- T-199
create index food_recipe_ingredients_food on public.food_recipe_ingredients (food_id);
grant select on public.food_recipe_ingredients to authenticated;
create policy food_recipe_ingredients_owner on public.food_recipe_ingredients
  for select to authenticated using (client_id = (select auth.uid()));

-- The Recipe value of the contracts (camelCase; grams as canonical text, D-408). Ingredients in position order.
create function private.recipe_json(r public.food_recipes) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'clientId', r.client_id, 'name', r.name,
    'batchWeightGrams', trim_scale(r.batch_weight_grams)::text,
    'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodId', i.food_id,
      'grams', trim_scale(i.grams)::text) order by i.position)
      from public.food_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb),
    'createdAt', r.created_at, 'updatedAt', r.updated_at, 'revision', r.revision);
$$;

-- C-FO-65 saveRecipe. p_recipe = { recipeId?, baseRevision?, name, batchWeightGrams, ingredients: [{ foodId, grams }] }.
-- Without `recipeId` a recipe is created; with it the caller's recipe is replaced whole (lines included), `baseRevision`
-- required (D-431), a mismatch is `stale_revision` with the current value. The recipe and its lines are written in one
-- transaction (AC 1). A refusal is a typed `invalid` naming the field (`line` is the 1-based position of a bad
-- ingredient) and stores nothing. An ingredient food that is not one of the caller's current personal foods is
-- `not_found` with the line. The same operation id returns the first result (AC 4). The actor is the session account.
create function public.food_save_recipe(p_operation_id uuid, p_recipe jsonb)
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
    insert into public.food_recipes (client_id, name, batch_weight_grams, created_operation_id)
    values (auth.uid(), v_name, trim_scale((p_recipe->>'batchWeightGrams')::numeric), p_operation_id)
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

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_save_recipe(uuid, jsonb) to authenticated;
