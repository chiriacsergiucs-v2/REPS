-- strength_calendar (WP-044; F-045). Source: docs/flow-04/data-model.md §4.5 (strength_calendar_days), BR-042, D-409.
-- Owner calendar: confirmed, live sessions counted per session date. Drafts never reach the server, so they are never
-- marked (AC-F045-04); a session's edited date moves its count (AC-F045-03, BR-045). Trainers get no aggregate (D-409).

create view public.strength_calendar_days with (security_invoker = true) as
  select session_date, count(*)::integer as session_count
  from public.strength_sessions
  where client_id = (select auth.uid()) and deleted_at is null
  group by session_date;
grant select on public.strength_calendar_days to authenticated;
