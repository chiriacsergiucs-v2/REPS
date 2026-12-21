-- Task 807 (Question 838, owner answer): a catalog-issue report holds at most 4 photos; the photo bucket accepts only
-- JPEG, PNG and WebP files of at most 5 MB. Forward-only; the bucket update is guarded like 20261222060200 (the storage
-- schema is absent in plain Postgres).
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage schema not present: bucket limits not set';
    return;
  end if;
  update storage.buckets
     set file_size_limit = 5242880,
         allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
   where id = 'food-catalog-issue-photos';
end $$;

create or replace function public.food_report_catalog_issue(p_operation_id uuid, p_report jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_desc text; v_paths jsonb; v_path text; v_pos integer := 0; v_report public.food_catalog_issue_reports;
  v_photos jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_report_catalog_issue', coalesce(p_report, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;
  if char_length(btrim(coalesce(p_report->>'description', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"description","code":"too_long"}')); end if;

  if p_report is null or jsonb_typeof(p_report) is distinct from 'object' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"report","code":"required"}'));
  end if;
  if p_report ? 'description' and jsonb_typeof(p_report->'description') not in ('string', 'null') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"description","code":"wrong_type"}'));
  end if;
  v_desc := nullif(btrim(coalesce(p_report->>'description', '')), '');
  v_paths := coalesce(nullif(p_report->'photoPaths', 'null'::jsonb), '[]'::jsonb);
  if jsonb_typeof(v_paths) is distinct from 'array' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"photoPaths","code":"wrong_type"}'));
  end if;
  if jsonb_array_length(v_paths) > 4 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"photoPaths","code":"too_many","max":4}'));
  end if;
  if v_desc is null and jsonb_array_length(v_paths) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"description","code":"required"}'));
  end if;

  for v_path in select value #>> '{}' from jsonb_array_elements(v_paths) loop
    v_pos := v_pos + 1;
    if v_path is null or btrim(v_path) = '' or left(v_path, length(auth.uid()::text) + 1) <> auth.uid()::text || '/'
       or length(v_path) = length(auth.uid()::text) + 1 or v_path like '%..%' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'photoPaths', 'code', 'invalid_path', 'position', v_pos)));
    end if;
  end loop;

  insert into public.food_catalog_issue_reports (client_id, description)
  values (auth.uid(), v_desc) returning * into v_report;

  v_pos := 0;
  for v_path in select value #>> '{}' from jsonb_array_elements(v_paths) loop
    v_pos := v_pos + 1;
    insert into public.food_catalog_issue_photos (report_id, client_id, storage_path, position)
    values (v_report.id, auth.uid(), v_path, v_pos);
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('position', p.position, 'storagePath', p.storage_path)
                            order by p.position), '[]'::jsonb)
    into v_photos from public.food_catalog_issue_photos p where p.report_id = v_report.id;

  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'reportId', v_report.id, 'description', v_report.description, 'photos', v_photos,
    'createdAt', v_report.created_at)));
end $$;
