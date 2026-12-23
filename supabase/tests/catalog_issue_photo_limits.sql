-- Catalog-issue photo limits (Task 807, Question 838): migration 20261231091900. A report holds at most 4 photos. The
-- bucket limits (5 MB; JPEG, PNG, WebP) bind only where the storage schema exists; the local and CI stacks exclude it, so
-- that assertion is skipped there. Synthetic accounts only.
begin;
\ir _helpers.psql
select plan(5);

select tap.new_account('80700000-0000-4000-8000-000000000001', 'photo@example.test');
\set c '''80700000-0000-4000-8000-000000000001'''

create function tap.report(p_sub uuid, p_n int) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_report_catalog_issue(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('photoPaths', (select jsonb_agg(p_sub || '/p' || i || '.jpg') from generate_series(1, p_n) i)))) -> 'value' $$;
create function tap.photos() returns bigint language sql as $$
  select count(*) from public.food_catalog_issue_photos where client_id = '80700000-0000-4000-8000-000000000001' $$;

select is(tap.report(:c, 5) -> 'error', '{"kind": "invalid", "field": "photoPaths", "code": "too_many", "max": 4}'::jsonb,
  'Question 838 five photos answer too_many with the maximum');
select is((select count(*) from public.food_catalog_issue_reports where client_id = :c) + tap.photos(), 0::bigint,
  'the refused report stored nothing');
select is(tap.report(:c, 4) #>> '{ok}', 'true', 'Question 838 four photos are accepted');
select is(tap.photos(), 4::bigint, 'four photo references are stored');

create function tap.bucket_check() returns setof text language plpgsql as $$
begin
  if to_regclass('storage.buckets') is null then
    return next skip('storage schema not present: bucket limits cannot be asserted here', 1);
    return;
  end if;
  return query execute $q$ select extensions.is((select jsonb_build_array(file_size_limit, to_jsonb(allowed_mime_types))
    from storage.buckets where id = 'food-catalog-issue-photos'),
    '[5242880, ["image/jpeg", "image/png", "image/webp"]]'::jsonb, 'Question 838 the bucket limits size and type') $q$;
end $$;
select * from tap.bucket_check();

select * from finish();
rollback;
