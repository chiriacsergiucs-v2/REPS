-- Catalog-issue photo files (F-135; Tasks 330, 906; ADR-009, ADR-044): two gaps of the bucket policies of 20261222060200.
-- 1 An upload is a write of health data, so it needs a current health consent, as the report command and the reads do.
-- 2 An owner can delete a file of her folder that no report names (an upload whose report was never sent). A file a
--   report names stays; account deletion removes it (docs/runbooks/account-deletion.md).
-- No limit on the number of files is set here: none is decided.
-- Forward-only: policies on storage.objects only, with the guard of 20261222060200 (plain Postgres has no storage schema).

do $storage$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'storage schema not present: policies of bucket food-catalog-issue-photos not changed';
    return;
  end if;
  execute $p$
    alter policy food_catalog_issue_photos_owner_insert on storage.objects
      with check (bucket_id = 'food-catalog-issue-photos'
                  and (storage.foldername(name))[1] = (select auth.uid())::text
                  and (select exists (select 1 from public.identity_health_consents h
                                      where h.account_id = (select auth.uid()) and h.withdrawn_at is null)))
  $p$;
  -- The consent condition is required for the reference check to be right: without a consent the owner policy of
  -- food_catalog_issue_photos hides the rows, and every file would look unreferenced. It takes nothing away: the select
  -- policy (20261231093900) already hides the file itself without a consent, so such a delete finds no object.
  execute $p$
    create policy food_catalog_issue_photos_owner_delete on storage.objects
      for delete to authenticated
      using (bucket_id = 'food-catalog-issue-photos'
             and (storage.foldername(name))[1] = (select auth.uid())::text
             and (select exists (select 1 from public.identity_health_consents h
                                 where h.account_id = (select auth.uid()) and h.withdrawn_at is null))
             and not exists (select 1 from public.food_catalog_issue_photos p
                             where p.client_id = (select auth.uid()) and p.storage_path = objects.name))
  $p$;
end
$storage$;
