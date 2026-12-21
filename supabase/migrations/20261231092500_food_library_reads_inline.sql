-- food_search_library and food_meal_ideas run for API roles (Tasks 281 and 313 follow-up; ADR-009, ADR-012, D-436).
-- Both functions are `security invoker`, so they run as `authenticated`, which may not execute any `private` function
-- except `private.can_read` (identity_foundation: the default privileges revoke EXECUTE from PUBLIC; D-436). They called
-- `private.ok`, `private.err` and `private.library_recipe_json`, so every signed-in call failed with 42501 (found by the
-- test catch-up run of 2026-12-20, docs/goal-progress.md). The fix builds the same result values inline and widens no
-- grant: the signature, the inputs, the typed errors and the result shape of C-FO-62 and C-FO-63 are unchanged, and the
-- select policy on the library tables still decides what is read. The two helpers stay for the other commands.

create or replace function public.food_search_library(p_query text)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_q text := btrim(coalesce(p_query, ''));
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated')); end if;
  if v_q = '' then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'query', 'code', 'required'));
  end if;
  return jsonb_build_object('ok', true, 'value', jsonb_build_object('recipes', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'portions', r.portions,
      'energyPerPortion', trim_scale(r.energy_per_portion)::text, 'energyUnit', r.energy_unit,
      'steps', coalesce((select jsonb_agg(s.text order by s.position)
        from public.food_library_recipe_steps s where s.recipe_id = r.id), '[]'::jsonb),
      'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodName', i.food_name,
        'quantity', trim_scale(i.quantity)::text, 'measure', i.measure) order by i.position)
        from public.food_library_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb))
      order by r.title, r.id)
    from (select * from public.food_library_recipes x
           where to_tsvector('simple', x.title) @@ websearch_to_tsquery('simple', v_q)
           order by x.title, x.id limit 50) r), '[]'::jsonb)));
end $$;

create or replace function public.food_meal_ideas(p_journal_date date, p_limit_energy numeric, p_energy_unit text)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_other text; v_total numeric; v_remaining numeric; v_ideas jsonb; v_other_count integer;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated')); end if;
  if p_journal_date is null then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'journalDate', 'code', 'required'));          -- BR-010
  end if;
  if coalesce(p_energy_unit, '') not in ('kcal', 'kJ') then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'energyUnit', 'code', 'required'));
  end if;
  if p_limit_energy is null or p_limit_energy < 0 then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'limitEnergy', 'code', 'required_non_negative'));
  end if;
  v_other := case p_energy_unit when 'kcal' then 'kJ' else 'kcal' end;

  if exists (select 1 from public.food_day_totals t
              where t.journal_date = p_journal_date and t.energy_unit = v_other) then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'unit_mismatch', 'energyUnit', p_energy_unit, 'otherUnit', v_other));
  end if;
  select coalesce(sum(t.total_unrounded), 0) into v_total from public.food_day_totals t
   where t.journal_date = p_journal_date and t.energy_unit = p_energy_unit;
  v_remaining := greatest(p_limit_energy - v_total, 0);

  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'portions', r.portions,
      'energyPerPortion', trim_scale(r.energy_per_portion)::text, 'energyUnit', r.energy_unit,
      'steps', coalesce((select jsonb_agg(s.text order by s.position)
        from public.food_library_recipe_steps s where s.recipe_id = r.id), '[]'::jsonb),
      'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodName', i.food_name,
        'quantity', trim_scale(i.quantity)::text, 'measure', i.measure) order by i.position)
        from public.food_library_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb))
      order by r.energy_per_portion desc, r.title, r.id), '[]'::jsonb)
    into v_ideas
    from (select * from public.food_library_recipes x
           where x.energy_unit = p_energy_unit and x.energy_per_portion <= v_remaining
           order by x.energy_per_portion desc, x.title, x.id limit 50) r;
  select count(*) into v_other_count from public.food_library_recipes where energy_unit = v_other;

  return jsonb_build_object('ok', true, 'value', jsonb_build_object('journalDate', p_journal_date,
    'energyUnit', p_energy_unit, 'remaining', trim_scale(v_remaining)::text, 'ideas', v_ideas,
    'otherUnitRecipes', v_other_count));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file. `create or replace` keeps the grants; they
-- are stated again so the file reads on its own.
grant execute on function public.food_search_library(text) to authenticated;
grant execute on function public.food_meal_ideas(date, numeric, text) to authenticated;
