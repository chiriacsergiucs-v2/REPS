-- food_catalog_issues (Task 330, was PT-627; PF-097 report a wrong or missing catalog product with photos). Sources:
-- Question 54 (private storage, signed reads), Question 89 (owner 2026-12-17: a signed-URL read from private file
-- storage is a new runtime origin, EN-5 and QG-08 review, listed; the Files clause of ADR-021 is accepted),
-- Question 53 (one ADR per area: ADR-025 owner-only food tables), Question 132 (reports go to a queue; an admin
-- reviews, corrects and notifies: that reviewer path is NOT designed here).
-- Owner-only: one select policy per table for the owner, no trainer policy, no can_read call. No client write policy
-- and no write grant on the tables: rows are written only by the later command food_report_catalog_issue (Task 331).
-- Not here: any screen, the reviewer's access path, the command, a photo anywhere but the private bucket.
-- Columns are the minimum the task names; the barcode and a status are not invented here (a later additive change).
-- Forward-only and additive (QG-10): new tables, one new bucket, policies on storage.objects only.

create table public.food_catalog_issue_reports (
  id            uuid primary key default gen_random_uuid(),
  client_id     uuid not null references public.identity_profiles (id) on delete cascade,
  description   text check (description is null or btrim(description) <> ''),
  created_at    timestamptz not null default now()
);
alter table public.food_catalog_issue_reports enable row level security;
create index food_catalog_issue_reports_client on public.food_catalog_issue_reports (client_id, created_at);
grant select on public.food_catalog_issue_reports to authenticated;
create policy food_catalog_issue_reports_owner on public.food_catalog_issue_reports
  for select to authenticated using (client_id = (select auth.uid()));

create table public.food_catalog_issue_photos (
  id            uuid primary key default gen_random_uuid(),
  report_id     uuid not null references public.food_catalog_issue_reports (id) on delete cascade,
  client_id     uuid not null references public.identity_profiles (id) on delete cascade,
  storage_path  text not null check (btrim(storage_path) <> ''),      -- object name in the private bucket
  position      integer not null check (position >= 1),
  created_at    timestamptz not null default now(),
  unique (report_id, position)
);
alter table public.food_catalog_issue_photos enable row level security;
create index food_catalog_issue_photos_client on public.food_catalog_issue_photos (client_id);
create index food_catalog_issue_photos_report on public.food_catalog_issue_photos (report_id);
grant select on public.food_catalog_issue_photos to authenticated;
create policy food_catalog_issue_photos_owner on public.food_catalog_issue_photos
  for select to authenticated using (client_id = (select auth.uid()));

-- The private bucket and its policies (Question 54, ADR-009: private files only through a permission-checked request).
-- The CI local stack excludes storage-api (.github/workflows/ci.yml SUPABASE_EXCLUDE) and config.toml has
-- [storage] enabled = false, so schema `storage` has no tables there: the block does nothing in that case. No earlier
-- migration touches storage, so there is no existing guard to copy; this is the first one. On a hosted project
-- (storage enabled) it creates the bucket and the two policies. Objects live under `<client id>/...`: the owner
-- inserts and reads only that folder; there is no update or delete policy, and no policy for anon.
do $storage$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'storage schema not present: bucket food-catalog-issue-photos and its policies not created';
    return;
  end if;
  insert into storage.buckets (id, name, public) values ('food-catalog-issue-photos', 'food-catalog-issue-photos', false)
  on conflict (id) do nothing;
  execute $p$
    create policy food_catalog_issue_photos_owner_insert on storage.objects
      for insert to authenticated
      with check (bucket_id = 'food-catalog-issue-photos'
                  and (storage.foldername(name))[1] = (select auth.uid())::text)
  $p$;
  execute $p$
    create policy food_catalog_issue_photos_owner_select on storage.objects
      for select to authenticated
      using (bucket_id = 'food-catalog-issue-photos'
             and (storage.foldername(name))[1] = (select auth.uid())::text)
  $p$;
end
$storage$;
