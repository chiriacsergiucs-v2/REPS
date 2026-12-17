-- Owner-only day macro totals (PT-001; PF-002 over F-017 Food journal day view and daily totals). Source: ADR-025 (one
-- additive owner-only food pattern, cited, no ADR of its own: a view over an existing table, no trainer read, no new
-- column), contracts C-FO-32, BR-012, BR-025. Forward-only and additive: one view, nothing else.
--
-- Per journal date and macro (protein, fat, carbohydrate), the total of value x portion per basis over the live entries
-- that entered the value, with the same factors as energy (BR-001), and the entries with and without the value. An
-- entry without a value adds nothing to the sum and is counted as without, never as 0 (AC-F094-02 reading). An
-- energy-only entry has no per-basis value, so it counts as without. Owner-only: the view filters on the caller, so a
-- trainer or another account reads no row, with or without a grant (BR-025, AC-F003-04). `food_day_totals` is unchanged.
create view public.food_day_macro_totals with (security_invoker = true) as
  select e.journal_date, m.macro,
    coalesce(sum(m.value * e.portion_quantity * case e.basis when 'per_serving' then 1 else 0.01 end)
      filter (where m.value is not null and e.portion_quantity is not null), 0) as total_unrounded,
    count(*) filter (where m.value is not null and e.portion_quantity is not null) as entries_with_value,
    count(*) filter (where m.value is null or e.portion_quantity is null) as entries_without
  from public.food_entries e
  cross join lateral (values
    ('protein', e.protein_per_basis), ('fat', e.fat_per_basis),
    ('carbohydrate', e.carbohydrate_per_basis)) as m(macro, value)
  where e.client_id = (select auth.uid()) and e.deleted_at is null
  group by e.journal_date, m.macro;
grant select on public.food_day_macro_totals to authenticated;
