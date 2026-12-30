-- consent_sharing_by_recipient (Task 1039; F-064 Review current sharing by recipient). Sources: B:53, ADR-009, owner
-- answer to Question 885 (2026-12-30). Forward-only and additive (QG-10). No access changes.
--
-- One row per accepted trainer of the signed-in client and journal category: the newest server-confirmed grant version.
-- A trainer reads no row. The window columns are the grant's own: null is no bound, and they are all null while
-- `consent_grant_versions_windows_open_304` holds, so a shared category shows its whole history until revoked.
-- Invoker rights: the tables' policies apply under the explicit filter.
create view public.consent_sharing_by_recipient with (security_invoker = true) as
  select distinct on (r.id, g.category)
         r.id as relationship_id, r.trainer_id, p.display_name as trainer_display_name, g.category, g.state,
         g.version, g.changed_at, g.entries_from, g.entries_until, g.access_from, g.access_until
  from public.consent_relationships r
  join public.consent_counterpart_profiles p on p.id = r.trainer_id
  join public.consent_grant_versions g on g.relationship_id = r.id
  where r.client_id = (select auth.uid()) and r.state = 'accepted'
  order by r.id, g.category, g.version desc;
grant select on public.consent_sharing_by_recipient to authenticated;
