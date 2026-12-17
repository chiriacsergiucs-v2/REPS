-- Owner-only weekly strength summary (PT-418; PF-052 over F-008 and F-045). Source: the strength table pattern of
-- WP-041 (owner-only reads, no trainer aggregate, D-409), BR-016, BR-042. Forward-only and additive: one view, nothing
-- else, no food data.
--
-- Per week (Monday start, D-334), the confirmed live sessions of the caller by session date, and the sets and reps of
-- those sessions. Sets flagged excluded from comparison stay out of the set and rep counts (BR-016); a session whose
-- sets are all excluded still counts as a session. No load total is made: kg and lb are never combined or converted,
-- and no volume rule is in the register. Owner-only: the view filters on the caller, so a trainer or another account
-- reads no row (D-409). The filter on the owner and the live sessions is the one of `strength_sessions_client_date`.
create view public.strength_week_summary with (security_invoker = true) as
  select date_trunc('week', s.session_date)::date as week_start,
    count(distinct s.id)::integer as session_count,
    count(t.id)::integer as set_count,
    coalesce(sum(t.reps), 0)::integer as rep_count
  from public.strength_sessions s
  left join public.strength_sets t
    on t.session_id = s.id and t.client_id = s.client_id and not t.excluded_from_comparison
  where s.client_id = (select auth.uid()) and s.deleted_at is null
  group by date_trunc('week', s.session_date)::date;
grant select on public.strength_week_summary to authenticated;
