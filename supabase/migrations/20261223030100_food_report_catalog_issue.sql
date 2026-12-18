-- food_report_catalog_issue (Task 331, was PT-628; PF-097 report a wrong or missing catalog product with photos).
-- Sources: Task 330 (tables food_catalog_issue_reports and food_catalog_issue_photos, private bucket
-- food-catalog-issue-photos, objects under `<client id>/...`), ADR-025 and Question 53 (owner-only food pattern),
-- ADR-010 (idempotent commands, one operation receipt), ADR-012 (errors are values), QG-05 (no content in logs).
-- Out: no reviewer notice, no change to the shared catalog, no read for anyone but the owner (Question 132: the
-- reviewer path is not designed here). Forward-only and additive (QG-10): one new function, no table change.
--
-- C-FO-48 reportCatalogIssue. p_report = { description?: text, photoPaths?: text[] }: the report and its photo
-- references in one call and one transaction. The actor is the session (`auth.uid()`), never a parameter. A report
-- needs a description or at least one photo; a blank description with no photo is a typed `invalid` (field
-- `description`, code `required`). A photo reference is an object name in the private bucket and must sit under the
-- caller's own folder (`<caller id>/...`), the folder Task 330's storage policies allow; anything else is `invalid`
-- (`photoPaths`, `invalid_path`, with the 1-based `position`). Photos keep the order given. The same operation id
-- returns the first result and writes nothing twice; the same id with another body is `operation_conflict`.
-- The function writes no event and no log line. The description and the photo paths are stored in the two owner-only
-- tables, and the success result (the owner's own operation receipt) repeats them to that same owner (QG-05).

create function public.food_report_catalog_issue(p_operation_id uuid, p_report jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_desc text; v_paths jsonb; v_path text; v_pos integer := 0; v_report public.food_catalog_issue_reports;
  v_photos jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_report_catalog_issue', coalesce(p_report, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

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

-- Exposed function of this file (§4.8, D-438): last statement of the file.
grant execute on function public.food_report_catalog_issue(uuid, jsonb) to authenticated;
