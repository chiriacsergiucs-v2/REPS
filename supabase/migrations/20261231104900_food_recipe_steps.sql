-- Recipe steps and the prep session read (Task 177, PT-238; F-114 Batch-prep plan). Sources: Task 177, ADR-025 and
-- Question 53 (one ADR per area: owner-only food tables), ADR-039 (Accepted 2026-12-25: names the table), ADR-012 (errors are
-- values). Forward-only and additive (QG-10): one new table and one new read.
--
-- A step carries what the task names: recipe, position, text and minutes (unknown is null, never zero). The step kind
-- and the ordering rule of ADR-039 are not built here; the ordering is Task 178. No command writes a step yet, so there
-- is no write grant and no write policy.

create table public.food_recipe_steps (
  id        uuid primary key default gen_random_uuid(),
  recipe_id uuid not null,
  client_id uuid not null references public.identity_profiles (id) on delete cascade,
  position  integer not null check (position >= 1),
  text      text not null check (char_length(btrim(text)) between 1 and 2000),
  minutes   integer check (minutes >= 0),
  unique (recipe_id, position),                                                                   -- AC 2
  -- The composite key refuses a step on another client's recipe (AC 1).
  foreign key (recipe_id, client_id) references public.food_recipes (id, client_id) on delete cascade
);
alter table public.food_recipe_steps enable row level security;
create index food_recipe_steps_client on public.food_recipe_steps (client_id);                  -- T-199
grant select on public.food_recipe_steps to authenticated;
create policy food_recipe_steps_owner on public.food_recipe_steps for select to authenticated using (
  client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- food_prep_session: the recipes of one of the caller's plans (draft or active), their steps in position order, and the
-- ingredients of all of them merged by food. `batchGrams` is the cooked grams the plan asks of a recipe (a recipe on two
-- days counts twice); an ingredient is scaled by batchGrams / the recipe's cooked batch weight and summed over recipes
-- before it is rounded to whole grams (AC 3). Planned foods that are not recipes are not prep. Runs as the caller, and
-- every relation is also narrowed to the caller's rows: a trainer's read of a client's recipes never applies (AC 4).
create function public.food_prep_session(p_plan_id uuid)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_recipes jsonb; v_ingredients jsonb;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated')); end if;
  if not exists (select 1 from public.food_meal_plans m where m.id = p_plan_id and m.client_id = auth.uid()) then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'not_found'));
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
      'recipeId', r.id, 'name', r.name,
      'batchGrams', round(p.grams)::text,
      'batchWeightGrams', round(r.batch_weight_grams)::text,
      'steps', coalesce((select jsonb_agg(jsonb_build_object('position', s.position, 'text', s.text,
          'minutes', s.minutes) order by s.position)
        from public.food_recipe_steps s where s.recipe_id = r.id and s.client_id = auth.uid()), '[]'::jsonb))
      order by lower(r.name), r.id), '[]'::jsonb)
    into v_recipes
    from (select i.recipe_id, sum(i.portion) as grams from public.food_meal_plan_items i
           where i.plan_id = p_plan_id and i.client_id = auth.uid() and i.recipe_id is not null
           group by i.recipe_id) p
    join public.food_recipes r on r.id = p.recipe_id and r.client_id = auth.uid();

  select coalesce(jsonb_agg(jsonb_build_object('foodId', m.food_id, 'name', m.name, 'grams', round(m.grams)::text)
      order by lower(m.name), m.food_id), '[]'::jsonb)
    into v_ingredients
    from (select g.food_id, btrim(f.name) as name, sum(g.grams * p.grams / r.batch_weight_grams) as grams
            from (select i.recipe_id, sum(i.portion) as grams from public.food_meal_plan_items i
                   where i.plan_id = p_plan_id and i.client_id = auth.uid() and i.recipe_id is not null
                   group by i.recipe_id) p
            join public.food_recipes r on r.id = p.recipe_id and r.client_id = auth.uid()
            join public.food_recipe_ingredients g on g.recipe_id = r.id and g.client_id = auth.uid()
            join public.food_personal_foods f on f.id = g.food_id and f.client_id = auth.uid()
           group by g.food_id, f.name) m;

  return jsonb_build_object('ok', true, 'value',
    jsonb_build_object('planId', p_plan_id, 'recipes', v_recipes, 'ingredients', v_ingredients));
end $$;

-- Exposed function of this file (§4.8, D-438): last statement of the file.
grant execute on function public.food_prep_session(uuid) to authenticated;
