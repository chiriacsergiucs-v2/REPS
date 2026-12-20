-- food_library_recipes, its steps and ingredient lines, and food_search_library (Task 281, PT-533; PF-069 library of
-- ready recipes, F-128 In-app recipe library). Sources: ADR-025 (additive food table pattern), ADR-009 (authorization
-- in the database), ADR-012 (errors are values), contract C-FO-62.
--
-- The tables are shared, read-only reference data (PA-003): every signed-in user reads them, no client role writes
-- them (no insert, update or delete policy, select is the only grant), and an anonymous caller has no grant. This task
-- adds structure only: no content, no import job, no screen, no filters (the source of the content, PA-022, is still
-- an owner item; nothing is invented here). The task text says the lines mirror `food_recipes`; that table does not
-- exist in the repo (Task 281 history 2026-12-17), so the shape below is the minimum the library reads need and the
-- task's source names: a title, a portion count, the energy per portion with its unit (BR-003: kcal and kJ are never
-- converted), ordered steps and ordered ingredient lines. It does not pre-empt `food_recipes`; a later task may align
-- the two. Rows are loaded by an owner or migration process outside the client roles.

create table public.food_library_recipes (
  id                 uuid primary key default gen_random_uuid(),
  title              text not null check (char_length(btrim(title)) >= 1),
  portions           integer not null check (portions >= 1),
  energy_per_portion numeric not null check (energy_per_portion >= 0),
  energy_unit        text not null check (energy_unit in ('kcal', 'kJ')),
  created_at         timestamptz not null default now()
);
alter table public.food_library_recipes enable row level security;
-- Search index (T-199): the title is searched through this full-text index (simple configuration: no language stemming
-- is assumed, no extension is added).
create index food_library_recipes_title_search on public.food_library_recipes
  using gin (to_tsvector('simple', title));
grant select on public.food_library_recipes to authenticated;
create policy food_library_recipes_read on public.food_library_recipes
  for select to authenticated using (true);

create table public.food_library_recipe_steps (
  recipe_id uuid not null references public.food_library_recipes (id) on delete cascade,
  position  integer not null check (position >= 1),
  text      text not null check (char_length(btrim(text)) >= 1),
  primary key (recipe_id, position)
);
alter table public.food_library_recipe_steps enable row level security;
grant select on public.food_library_recipe_steps to authenticated;
create policy food_library_recipe_steps_read on public.food_library_recipe_steps
  for select to authenticated using (true);

create table public.food_library_recipe_ingredients (
  recipe_id uuid not null references public.food_library_recipes (id) on delete cascade,
  position  integer not null check (position >= 1),
  food_name text not null check (char_length(btrim(food_name)) >= 1),
  quantity  numeric not null check (quantity > 0),
  measure   text not null check (measure in ('g', 'mL', 'serving')),
  primary key (recipe_id, position)
);
alter table public.food_library_recipe_ingredients enable row level security;
grant select on public.food_library_recipe_ingredients to authenticated;
create policy food_library_recipe_ingredients_read on public.food_library_recipe_ingredients
  for select to authenticated using (true);

-- The LibraryRecipe value of the contracts (camelCase; decimals as canonical text, D-408). Steps and ingredients in
-- position order.
create function private.library_recipe_json(r public.food_library_recipes) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'title', r.title, 'portions', r.portions,
    'energyPerPortion', trim_scale(r.energy_per_portion)::text, 'energyUnit', r.energy_unit,
    'steps', coalesce((select jsonb_agg(s.text order by s.position)
      from public.food_library_recipe_steps s where s.recipe_id = r.id), '[]'::jsonb),
    'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodName', i.food_name,
      'quantity', trim_scale(i.quantity)::text, 'measure', i.measure) order by i.position)
      from public.food_library_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb));
$$;

-- C-FO-62 searchLibrary. p_query is matched against the title as whole words (simple full-text search, index
-- food_library_recipes_title_search). An empty or blank query is `invalid` (field `query`, code `required`); it is not
-- widened to "all recipes". Up to 50 recipes are returned, by title then id; the fixed page size is a read bound, not a
-- clamp of any input. Runs as the caller, so the select policy decides.
create function public.food_search_library(p_query text)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_q text := btrim(coalesce(p_query, ''));
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if v_q = '' then return private.err('invalid', '{"field":"query","code":"required"}'); end if;
  return private.ok(jsonb_build_object('recipes', coalesce((
    select jsonb_agg(private.library_recipe_json(r) order by r.title, r.id)
    from (select * from public.food_library_recipes x
           where to_tsvector('simple', x.title) @@ websearch_to_tsquery('simple', v_q)
           order by x.title, x.id limit 50) r), '[]'::jsonb)));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_search_library(text) to authenticated;
