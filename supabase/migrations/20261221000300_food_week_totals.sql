-- Owner-only weekly food totals (PT-417; PF-052 over F-017 Food journal day view and daily totals). Source: ADR-025 (one
-- additive owner-only food pattern, cited, no ADR of its own: a view over an existing table, no trainer read, no new
-- column), BR-003, BR-010, BR-012, BR-025. Forward-only and additive: one view, nothing else.
--
-- Per week and energy unit, the sum of the entries' energy values and their count. A week starts on Monday (D-334) and
-- an entry counts on its journal date only (BR-010), so the weeks follow the journal dates and not the save time. The
-- unit the client confirmed is kept: kcal and kJ are separate rows and never converted or combined (BR-003). Owner-only:
-- the view filters on the caller, so a trainer or another account reads no row, with or without a grant (BR-025,
-- AC-F003-04). `food_day_totals` is unchanged. The filter on the owner and the live entries is the one of the index
-- `food_entries_client_day`.
create view public.food_week_totals with (security_invoker = true) as
  select date_trunc('week', journal_date)::date as week_start, energy_unit,
    sum(energy_value) as total_unrounded, count(*) as entry_count
  from public.food_entries
  where client_id = (select auth.uid()) and deleted_at is null
  group by date_trunc('week', journal_date)::date, energy_unit;
grant select on public.food_week_totals to authenticated;
