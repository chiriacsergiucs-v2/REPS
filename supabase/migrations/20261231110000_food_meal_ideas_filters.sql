-- Cook time and cost filters on the meal ideas (Task 326, PT-623; PF-071, F-116 Budget and time-friendly meal options).
-- C-FO-63 gains the optional `maxCookMinutes` and `maxCostLevel`, with the meaning they have in food_search_library
-- (C-FO-62): an idea is at or under the asked cook time and cost band (cheap < medium < expensive), and a recipe whose
-- value is empty does not match that filter. A filtered idea must still fit the remaining energy. A call without them
-- behaves as before; `otherUnitRecipes` keeps counting every recipe in the other unit. Redefined from 20261231097000;
-- the three-argument function is dropped, or a three-argument call would be ambiguous.
drop function public.food_meal_ideas(date, numeric, text);

create function public.food_meal_ideas(p_journal_date date, p_limit_energy numeric, p_energy_unit text,
  p_max_cook_minutes integer default null, p_max_cost_level text default null)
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
  if p_limit_energy is null or p_limit_energy < 0 or p_limit_energy in ('NaN', 'Infinity') then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'limitEnergy', 'code', 'required_non_negative'));
  end if;
  if p_max_cook_minutes < 0 then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'maxCookMinutes', 'code', 'invalid'));
  end if;
  if p_max_cost_level not in ('cheap', 'medium', 'expensive') then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'maxCostLevel', 'code', 'invalid'));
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
      'cookMinutes', r.cook_minutes, 'costLevel', r.cost_level,
      'steps', coalesce((select jsonb_agg(s.text order by s.position)
        from public.food_library_recipe_steps s where s.recipe_id = r.id), '[]'::jsonb),
      'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodName', i.food_name,
        'quantity', trim_scale(i.quantity)::text, 'measure', i.measure) order by i.position)
        from public.food_library_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb))
      order by r.energy_per_portion desc, r.title, r.id), '[]'::jsonb)
    into v_ideas
    from (select * from public.food_library_recipes x
           where x.energy_unit = p_energy_unit and x.energy_per_portion <= v_remaining
             and (p_max_cook_minutes is null or x.cook_minutes <= p_max_cook_minutes)
             and (p_max_cost_level is null or array_position(array['cheap', 'medium', 'expensive'], x.cost_level)
                  <= array_position(array['cheap', 'medium', 'expensive'], p_max_cost_level))
           order by x.energy_per_portion desc, x.title, x.id limit 50) r;
  select count(*) into v_other_count from public.food_library_recipes where energy_unit = v_other;

  return jsonb_build_object('ok', true, 'value', jsonb_build_object('journalDate', p_journal_date,
    'energyUnit', p_energy_unit, 'remaining', trim_scale(v_remaining)::text, 'ideas', v_ideas,
    'otherUnitRecipes', v_other_count));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_meal_ideas(date, numeric, text, integer, text) to authenticated;
