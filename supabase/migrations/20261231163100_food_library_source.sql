-- Source of a library recipe and its server-side load (F-128 In-app recipe library, F-117 Meal ideas; PA-003).
-- Sources: the outside-data import of 2026-12-26, ADR-025 (additive food table pattern), ADR-009 (authorization in the
-- database). Forward-only and additive (QG-10): two nullable columns, one more ingredient measure (`piece`, for lines
-- the source counts in pieces) and one private function. No client role gains a right.

alter table public.food_library_recipes
  add column source text constraint food_library_recipes_source_check check (source in ('ro_army_l12')),
  add column source_code text constraint food_library_recipes_source_code_check
    check (char_length(btrim(source_code)) between 1 and 200),
  add constraint food_library_recipes_source_key unique (source, source_code);

alter table public.food_library_recipe_ingredients
  drop constraint food_library_recipe_ingredients_measure_check,
  add constraint food_library_recipe_ingredients_measure_check check (measure in ('g', 'mL', 'serving', 'piece'));

-- Idempotent per (source, source_code): a rerun replaces the recipe's steps and ingredient lines. Energy is kcal.
create function private.food_library_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_row jsonb;
  v_id uuid;
  v_count integer := 0;
begin
  for v_row in select value from jsonb_array_elements(p_rows) loop
    insert into public.food_library_recipes (source, source_code, title, portions, energy_per_portion, energy_unit)
    values (v_row->>'source', v_row->>'sourceCode', v_row->>'title', (v_row->>'portions')::integer,
      (v_row->>'energyPerPortion')::numeric, 'kcal')
    on conflict (source, source_code) do update set
      title = excluded.title, portions = excluded.portions, energy_per_portion = excluded.energy_per_portion,
      energy_unit = excluded.energy_unit
    returning id into v_id;
    delete from public.food_library_recipe_steps where recipe_id = v_id;
    delete from public.food_library_recipe_ingredients where recipe_id = v_id;
    insert into public.food_library_recipe_steps (recipe_id, position, text)
    select v_id, t.ordinality, t.value from jsonb_array_elements_text(v_row->'steps') with ordinality t;
    insert into public.food_library_recipe_ingredients (recipe_id, position, food_name, quantity, measure)
    select v_id, t.ordinality, t.value->>'foodName', (t.value->>'quantity')::numeric, t.value->>'measure'
      from jsonb_array_elements(v_row->'ingredients') with ordinality t;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
revoke all on function private.food_library_upsert(jsonb) from public;
