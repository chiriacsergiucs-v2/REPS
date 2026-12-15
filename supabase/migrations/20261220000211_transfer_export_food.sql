-- transfer_export_food (Task 96, PT-021; Epic 142 Data export, PF-049). Source: ADR-025 (one additive owner-only food
-- pattern, cited, no ADR of its own: a read over the existing `food_entries` table and `food_day_totals` view, no new
-- table, no column), contracts C-TR-10, BR-012, BR-025, BR-037 (export scope). Forward-only and additive: one function
-- and its grant. It is the first transfer-owned SQL object that reads food, so it brings the transfer -> food domain
-- edge (docs/flow-04/domains.md, Task 95 note; owner answers to Questions 49 and 86).
--
-- The caller's own live entries in [p_from, p_to] only, as transfer_export_workouts: there is no client id parameter,
-- so another account's data cannot be named, and a trainer gets only their own (usually empty) diary, with or without
-- a grant (BR-025, AC-F003-04). A deleted entry is absent. The day totals are the rows of the owner-only view
-- `food_day_totals` for the same dates, so the device formats them and never recomputes them (D-409, RV2-026). The
-- answer is the authenticated response of this call; nothing is stored and no link is made.
--
-- Legal 31 (export rights and retention) is open; the owner acknowledged it on 2026-12-15 for this build. The date
-- range has no upper bound here: none is recorded (no invented limit).
create function public.transfer_export_food(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_entries jsonb; v_totals jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_from is null then return private.err('invalid', '{"field":"from","code":"required"}'); end if;
  if p_to is null then return private.err('invalid', '{"field":"to","code":"required"}'); end if;
  if p_to < p_from then return private.err('invalid', '{"field":"to","code":"before_from"}'); end if;

  select coalesce(jsonb_agg(private.food_entry_json(e) order by e.journal_date, e.recorded_at, e.id), '[]'::jsonb)
    into v_entries
    from public.food_entries e
   where e.client_id = auth.uid() and e.deleted_at is null and e.journal_date between p_from and p_to;

  select coalesce(jsonb_agg(jsonb_build_object('journalDate', t.journal_date, 'energyUnit', t.energy_unit,
           'totalUnrounded', trim_scale(t.total_unrounded)::text, 'entryCount', t.entry_count)
           order by t.journal_date, t.energy_unit), '[]'::jsonb)
    into v_totals
    from public.food_day_totals t
   where t.journal_date between p_from and p_to;

  return private.ok(jsonb_build_object('entries', v_entries, 'totals', v_totals));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.transfer_export_food(date, date) to authenticated;
