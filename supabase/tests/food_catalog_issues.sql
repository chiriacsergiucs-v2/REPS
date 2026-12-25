-- Catalog issue reports, tables and bucket (Task 330, PF-097; ADR-025, ADR-009, Questions 53, 54, 89): migration
-- 20261222060200. T-010, T-013, T-017, T-018, T-199. Row-level security on both tables; a client reads only her own
-- rows and another account's id answers like a missing one; no client write grant on the tables; anon is refused on
-- the tables; the bucket is private and its storage.objects policies are exercised as the signed-in role: own folder
-- only, nothing without a health consent, and a file a report names cannot be deleted. Synthetic accounts only
-- (FX-01, FX-04): c4 of the trainer fixture shares both categories with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(40);

select tap.new_account('e3300000-0000-4000-8000-0000000000a1', 'issue-owner@example.test');
select tap.new_account('e3300000-0000-4000-8000-0000000000a2', 'issue-other@example.test');
\set a '''e3300000-0000-4000-8000-0000000000a1'''
\set b '''e3300000-0000-4000-8000-0000000000a2'''

insert into public.food_catalog_issue_reports (id, client_id, description) values
  ('e3300000-0000-4000-8000-0000000000b1', 'e3300000-0000-4000-8000-0000000000a1', 'Produs sintetic cu valori gresite'),
  ('e3300000-0000-4000-8000-0000000000b2', 'e3300000-0000-4000-8000-0000000000a2', 'Alt produs sintetic'),
  ('e3300000-0000-4000-8000-0000000000b4', '7e000000-0000-4000-8000-0000000000c4', 'Raport al unui client cu antrenor');
insert into public.food_catalog_issue_photos (id, report_id, client_id, storage_path, position) values
  ('e3300000-0000-4000-8000-0000000000d1', 'e3300000-0000-4000-8000-0000000000b1', 'e3300000-0000-4000-8000-0000000000a1',
   'e3300000-0000-4000-8000-0000000000a1/eticheta-1.jpg', 1),
  ('e3300000-0000-4000-8000-0000000000d2', 'e3300000-0000-4000-8000-0000000000b1', 'e3300000-0000-4000-8000-0000000000a1',
   'e3300000-0000-4000-8000-0000000000a1/eticheta-2.jpg', 2),
  ('e3300000-0000-4000-8000-0000000000d3', 'e3300000-0000-4000-8000-0000000000b2', 'e3300000-0000-4000-8000-0000000000a2',
   'e3300000-0000-4000-8000-0000000000a2/eticheta-1.jpg', 1),
  ('e3300000-0000-4000-8000-0000000000d4', 'e3300000-0000-4000-8000-0000000000b4', '7e000000-0000-4000-8000-0000000000c4',
   '7e000000-0000-4000-8000-0000000000c4/eticheta-1.jpg', 1);

create function tap.cnt(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql) -> 'value';
$$;
-- The SQLSTATE of a statement run as the test owner, or 'ok'.
create function tap.state(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create function tap.leads(p_table regclass, p_col text) returns boolean language sql as $$
  select exists (select 1 from pg_index i where i.indrelid = p_table and i.indkey[0] =
    (select attnum from pg_attribute where attrelid = p_table and attname = p_col)) $$;
create function tap.bucket_private() returns boolean language sql as $$
  select exists (select 1 from storage.buckets where id = 'food-catalog-issue-photos' and not public) $$;
create function tap.bucket_policies() returns boolean language sql as $$
  -- Each names the account's own folder and its health consent (ADR-044); the delete also refuses a file a report names.
  select coalesce((select count(*) = 3 and bool_and(roles = '{authenticated}'
      and coalesce(qual, with_check) like '%foldername%auth.uid()%identity_health_consents%withdrawn_at%')
      and bool_and(cmd <> 'DELETE' or qual like '%food_catalog_issue_photos%storage_path%')
      and array_agg(cmd order by cmd) = array['DELETE', 'INSERT', 'SELECT']
    from pg_policies where schemaname = 'storage' and tablename = 'objects'
     and policyname like 'food\_catalog\_issue\_photos\_owner\_%'), false) $$;
-- One upload, listing and delete of a file of the bucket, as the signed-in account.
create function tap.upload(p_sub uuid, p_name text) returns text language sql as $$
  select coalesce(tap.as_role('authenticated', p_sub, format(
    'insert into storage.objects (bucket_id, name) values (%L, %L) returning 1',
    'food-catalog-issue-photos', p_name)) ->> 'sqlstate', 'ok') $$;
create function tap.files(p_sub uuid, p_like text) returns jsonb language sql as $$
  select tap.cnt(p_sub, format('select to_jsonb(count(*)) from storage.objects where bucket_id = %L and name like %L',
    'food-catalog-issue-photos', p_like)) $$;
create function tap.remove(p_sub uuid, p_name text) returns jsonb language sql as $$
  select tap.cnt(p_sub, format(
    'with d as (delete from storage.objects where bucket_id = %L and name = %L returning 1) select to_jsonb(count(*)) from d',
    'food-catalog-issue-photos', p_name)) $$;

-- Anonymous (T-013).
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.food_catalog_issue_reports') ->> 'sqlstate', '42501',
  'T-013 anon reads no report');
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.food_catalog_issue_photos') ->> 'sqlstate', '42501',
  'T-013 anon reads no photo reference');

-- Owner reads (T-018).
select is(tap.cnt(:a, 'select to_jsonb(count(*)) from public.food_catalog_issue_reports'), '1', 'T-018 the owner reads her one report');
select is(tap.cnt(:a, 'select to_jsonb(count(*)) from public.food_catalog_issue_photos'), '2', 'T-018 the owner reads her two photo references');
select is(tap.cnt(:a, $$ select to_jsonb(description) from public.food_catalog_issue_reports $$), '"Produs sintetic cu valori gresite"',
  'T-018 the owner reads her description');
select is(tap.cnt(:b, 'select to_jsonb(count(*)) from public.food_catalog_issue_reports'), '1', 'T-018 another account reads only her own report');
select is(tap.cnt(:b, 'select to_jsonb(count(*)) from public.food_catalog_issue_photos'), '1', 'T-018 another account reads only her own photo');

-- Another account's id answers like a missing one (T-017, T-018).
select is(tap.as_role('authenticated', :b, $$ select to_jsonb(count(*)) from public.food_catalog_issue_reports
    where id = 'e3300000-0000-4000-8000-0000000000b1' $$),
  tap.as_role('authenticated', :b, $$ select to_jsonb(count(*)) from public.food_catalog_issue_reports
    where id = 'e3300000-0000-4000-8000-0000000000ff' $$), 'T-018 another account''s report id answers like a missing id');
select is(tap.as_role('authenticated', :b, $$ select to_jsonb(count(*)) from public.food_catalog_issue_photos
    where report_id = 'e3300000-0000-4000-8000-0000000000b1' $$),
  tap.as_role('authenticated', :b, $$ select to_jsonb(count(*)) from public.food_catalog_issue_photos
    where report_id = 'e3300000-0000-4000-8000-0000000000ff' $$), 'T-018 another account''s photos answer like a missing report');
select is(tap.cnt(:b, $$ select to_jsonb(count(*)) from public.food_catalog_issue_photos where storage_path like 'e3300000-0000-4000-8000-0000000000a1/%' $$),
  '0', 'T-018 another account reads no path of the owner''s folder');

-- A trainer with both categories shared reads nothing (T-010); an unrelated trainer neither (T-013).
select is(tap.cnt(:c4, 'select to_jsonb(count(*)) from public.food_catalog_issue_reports'), '1', 'control: the client of the trainer reads her own report');
select is(tap.cnt(:t, 'select to_jsonb(count(*)) from public.food_catalog_issue_reports'), '0', 'T-010 the trainer reads no report');
select is(tap.cnt(:t, 'select to_jsonb(count(*)) from public.food_catalog_issue_photos'), '0', 'T-010 the trainer reads no photo reference');
select is(tap.cnt(:t2, 'select to_jsonb(count(*)) from public.food_catalog_issue_reports'), '0', 'T-013 an unrelated trainer reads no report');

-- No client write path (T-017).
select ok((select bool_and(relrowsecurity) from pg_class where oid in
  ('public.food_catalog_issue_reports'::regclass, 'public.food_catalog_issue_photos'::regclass)),
  'T-017 row-level security is enabled on both tables');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r, unnest(array['public.food_catalog_issue_reports',
    'public.food_catalog_issue_photos']) t where has_table_privilege(r, t, 'INSERT, UPDATE, DELETE, TRUNCATE')),
  'T-017 client roles hold no write grant on either table');
select is(tap.as_role('authenticated', :a, $$ insert into public.food_catalog_issue_reports (client_id, description)
  values (auth.uid(), 'direct') returning 1 $$) ->> 'sqlstate', '42501', 'T-017 a direct insert of a report is refused');
select is(tap.as_role('authenticated', :a, $$ insert into public.food_catalog_issue_photos (report_id, client_id, storage_path, position)
  values ('e3300000-0000-4000-8000-0000000000b1', auth.uid(), 'e3300000-0000-4000-8000-0000000000a1/x.jpg', 3) returning 1 $$)
  ->> 'sqlstate', '42501', 'T-017 a direct insert of a photo reference is refused');
select is(tap.as_role('authenticated', :a, $$ with u as (update public.food_catalog_issue_reports set description = 'x' returning 1)
  select to_jsonb(count(*)) from u $$) ->> 'sqlstate', '42501', 'T-017 a direct update of a report is refused');
select is(tap.as_role('authenticated', :a, $$ with d as (delete from public.food_catalog_issue_photos returning 1)
  select to_jsonb(count(*)) from d $$) ->> 'sqlstate', '42501', 'T-017 a direct delete of a photo reference is refused');
select is((select count(*) from pg_policies where schemaname = 'public'
  and tablename in ('food_catalog_issue_reports', 'food_catalog_issue_photos') and cmd = 'SELECT'
  and roles = '{authenticated}' and qual like '%auth.uid()%'), 2::bigint,
  'T-017 each table has one owner select policy for the signed-in role');
select is((select count(*) from pg_policies where schemaname = 'public'
  and tablename in ('food_catalog_issue_reports', 'food_catalog_issue_photos')), 2::bigint,
  'T-017 and no other policy, so no trainer policy and no write policy');

-- Table checks.
select is(tap.state($$ insert into public.food_catalog_issue_reports (client_id, description)
  values ('e3300000-0000-4000-8000-0000000000a1', '   ') $$), '23514', 'a blank description is refused by the database');
select is(tap.state($$ insert into public.food_catalog_issue_reports (client_id, description)
  values ('e3300000-0000-4000-8000-0000000000a1', null) $$), 'ok', 'a null description is stored (the photos may carry the report)');
select is(tap.state($$ insert into public.food_catalog_issue_photos (report_id, client_id, storage_path, position)
  values ('e3300000-0000-4000-8000-0000000000b1', 'e3300000-0000-4000-8000-0000000000a1', 'e3300000-0000-4000-8000-0000000000a1/y.jpg', 0) $$),
  '23514', 'a photo position below 1 is refused');
select is(tap.state($$ insert into public.food_catalog_issue_photos (report_id, client_id, storage_path, position)
  values ('e3300000-0000-4000-8000-0000000000b1', 'e3300000-0000-4000-8000-0000000000a1', 'e3300000-0000-4000-8000-0000000000a1/z.jpg', 2) $$),
  '23505', 'a second photo at the same position of one report is refused');

-- T-199: owning columns are indexed.
select ok(tap.leads('public.food_catalog_issue_reports', 'client_id') and tap.leads('public.food_catalog_issue_photos', 'client_id')
      and tap.leads('public.food_catalog_issue_photos', 'report_id'),
  'T-199 the owning client column and the report column lead an index');

-- Bucket (Question 54): private, with an owner insert, select and delete policy on storage.objects (migration
-- 20261231095300).
select ok(tap.bucket_private(), 'the bucket food-catalog-issue-photos is private');
select ok(tap.bucket_policies(), 'the three owner policies on storage.objects exist');

-- The provider refuses a direct SQL delete of a file row unless this is set; its storage API sets it.
set local storage.allow_delete_query = 'true';
update public.identity_health_consents set withdrawn_at = now() where account_id = :a;
select is(tap.upload(:a, 'e3300000-0000-4000-8000-0000000000a1/x.jpg'), '42501', 'ADR-044 no upload without a health consent');
update public.identity_health_consents set withdrawn_at = null where account_id = :a;
select is(tap.upload(:a, 'e3300000-0000-4000-8000-0000000000a1/eticheta-1.jpg'), 'ok', 'T-018 the owner uploads into her folder');
select is(tap.upload(:a, 'e3300000-0000-4000-8000-0000000000a1/netrimis.jpg'), 'ok', 'T-018 and a second file no report names');
select is(tap.upload(:b, 'e3300000-0000-4000-8000-0000000000a1/y.jpg'), '42501', 'T-018 another account cannot upload into her folder');
select is(tap.files(:a, '%'), '2', 'T-018 the owner lists her files');
select is(tap.files(:b, '%'), '0', 'T-018 another account lists no file of hers');
select is(tap.remove(:b, 'e3300000-0000-4000-8000-0000000000a1/netrimis.jpg'), '0', 'T-018 another account deletes no file of hers');
select is(tap.remove(:a, 'e3300000-0000-4000-8000-0000000000a1/eticheta-1.jpg'), '0', 'a file a report names is not deleted');
update public.identity_health_consents set withdrawn_at = now() where account_id = :a;
select is(tap.files(:a, '%'), '0', 'ADR-044 without a consent the files are not read');
select is(tap.remove(:a, 'e3300000-0000-4000-8000-0000000000a1/netrimis.jpg'), '0', 'ADR-044 and not deleted');
update public.identity_health_consents set withdrawn_at = null where account_id = :a;
select is(tap.remove(:a, 'e3300000-0000-4000-8000-0000000000a1/netrimis.jpg'), '1', 'the owner deletes a file no report names');

select * from finish();
rollback;
