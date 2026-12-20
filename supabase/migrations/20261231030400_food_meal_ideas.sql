-- food_meal_ideas (Task 313, PT-610; PF-056 meal ideas that fit the remaining calories, F-117). Sources: Task 281
-- (`food_library_recipes`), ADR-025, ADR-009, ADR-012, BR-003 (kcal and kJ are never converted), contract C-FO-63.
-- A read function only; no table, no recipe data change, no filters (cook time and cost are PF-071). The content
-- source of the ideas stays an owner item (Task 281); with no library rows the result is an empty list.
--
-- Inputs: the journal date, the day's energy limit and its unit. The remaining energy is computed here from the day
-- totals view `food_day_totals` (limit minus the day's total in that unit), never on the device. The view is
-- security invoker and filters on the caller, so a caller reads only their own day; this function is security invoker
-- too and derives the actor from the session. Recipes whose unit differs from the limit's unit are never converted and
-- never returned; they are counted in `otherUnitRecipes`. When the day already holds entries in the other unit the
-- remaining energy cannot be computed without converting, so the result is the typed `unit_mismatch` (BR-003) and
-- nothing is returned. A day at or over the limit has remaining energy 0 and returns only recipes of 0 energy.
-- Up to 50 ideas are returned, by energy per portion descending then title (the fullest meal that fits first); the
-- page size is a read bound, not a clamp of any input.

create function public.food_meal_ideas(p_journal_date date, p_limit_energy numeric, p_energy_unit text)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_other text; v_total numeric; v_remaining numeric; v_ideas jsonb; v_other_count integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_journal_date is null then
    return private.err('invalid', '{"field":"journalDate","code":"required"}');                    -- BR-010
  end if;
  if coalesce(p_energy_unit, '') not in ('kcal', 'kJ') then
    return private.err('invalid', '{"field":"energyUnit","code":"required"}');
  end if;
  if p_limit_energy is null or p_limit_energy < 0 then
    return private.err('invalid', '{"field":"limitEnergy","code":"required_non_negative"}');
  end if;
  v_other := case p_energy_unit when 'kcal' then 'kJ' else 'kcal' end;

  if exists (select 1 from public.food_day_totals t
              where t.journal_date = p_journal_date and t.energy_unit = v_other) then
    return private.err('unit_mismatch', jsonb_build_object('energyUnit', p_energy_unit, 'otherUnit', v_other));
  end if;
  select coalesce(sum(t.total_unrounded), 0) into v_total from public.food_day_totals t
   where t.journal_date = p_journal_date and t.energy_unit = p_energy_unit;
  v_remaining := greatest(p_limit_energy - v_total, 0);

  select coalesce(jsonb_agg(private.library_recipe_json(r) order by r.energy_per_portion desc, r.title, r.id),
                  '[]'::jsonb)
    into v_ideas
    from (select * from public.food_library_recipes x
           where x.energy_unit = p_energy_unit and x.energy_per_portion <= v_remaining
           order by x.energy_per_portion desc, x.title, x.id limit 50) r;
  select count(*) into v_other_count from public.food_library_recipes where energy_unit = v_other;

  return private.ok(jsonb_build_object('journalDate', p_journal_date, 'energyUnit', p_energy_unit,
    'remaining', trim_scale(v_remaining)::text, 'ideas', v_ideas, 'otherUnitRecipes', v_other_count));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_meal_ideas(date, numeric, text) to authenticated;
