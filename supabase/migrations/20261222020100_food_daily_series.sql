-- food_daily_series(from, to) (Task 131, PT-101; PF-024 over F-017 Food journal day view and daily totals). Source: ADR-025
-- (one additive owner-only food pattern, cited, no ADR of its own: a read function over existing views, no table, no
-- column, no trainer path), BR-010, BR-012, BR-025, contracts C-FO-35. Forward-only and additive: one function.
--
-- Per journal date in the range (inclusive) that has live entries: the energy totals per unit (`food_day_totals`) and the
-- macro totals (`food_day_macro_totals`). A day follows the civil journal date of the entry, never the save time
-- (BR-010). Dates with no live entry have no row, as in the views. A macro that no entry of the day entered a value for
-- has total null: unknown stays unknown and is never returned as 0 (AC-F094-02 reading); `entriesWithout` counts the
-- entries lacking it. Totals are unrounded decimal text (D-408). kcal and kJ stay separate (BR-003).
--
-- Owner-only, decided in the database: `security invoker` over the two views, which filter on the caller, so another
-- account or a trainer reads no row, with or without a grant (BR-025, AC-F003-04); no grant to anon. The range read uses
-- the index `food_entries_client_day` (client_id, journal_date) under both views. A range with a missing bound or
-- from after to is refused as `invalid`, never clamped (QG-15); no upper bound on the range is recorded by the owner,
-- so none is invented.
create function public.food_daily_series(p_from date, p_to date)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated'));
  end if;
  if p_from is null or p_to is null then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'invalid',
      'field', 'range', 'code', 'required'));
  end if;
  if p_from > p_to then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'invalid',
      'field', 'range', 'code', 'from_after_to'));
  end if;
  return jsonb_build_object('ok', true, 'value', jsonb_build_object('days', coalesce((
    select jsonb_agg(jsonb_build_object(
      'journalDate', d.journal_date,
      'energy', (select jsonb_agg(jsonb_build_object('energyUnit', t.energy_unit,
                   'totalUnrounded', trim_scale(t.total_unrounded)::text, 'entryCount', t.entry_count)
                 order by t.energy_unit)
                 from public.food_day_totals t where t.journal_date = d.journal_date),
      'macros', (select jsonb_agg(jsonb_build_object('macro', m.macro,
                   'totalUnrounded', case when m.entries_with_value > 0
                                          then trim_scale(m.total_unrounded)::text end,
                   'entriesWithValue', m.entries_with_value, 'entriesWithout', m.entries_without)
                 order by m.macro)
                 from public.food_day_macro_totals m where m.journal_date = d.journal_date))
      order by d.journal_date)
    from (select distinct journal_date from public.food_day_totals
          where journal_date between p_from and p_to) d), '[]'::jsonb)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_daily_series(date, date) to authenticated;
