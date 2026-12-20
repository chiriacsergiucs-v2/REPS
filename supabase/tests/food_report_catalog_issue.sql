-- Report a catalog issue (Task 331, PF-097; C-FO-48 food_report_catalog_issue; ADR-025, ADR-010, ADR-012, QG-05):
-- migration 20261223030100. T-017, T-018, T-020, T-181, T-203, T-204. One report with its photo references per
-- operation id and a repeat returns the first result; a blank description with no photo is `invalid` description
-- `required`; a photo path outside the caller's own folder is `invalid` photoPaths `invalid_path` with its position; the
-- report is owned by the session's account and another account reads none; anon is refused; nothing is written to the
-- event log. `api_surface.sql` lists the function. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(39);

select tap.new_account('e3310000-0000-4000-8000-0000000000a1', 'report-owner@example.test');
select tap.new_account('e3310000-0000-4000-8000-0000000000a2', 'report-other@example.test');
select tap.new_account_without_consent('e3310000-0000-4000-8000-0000000000a3', 'report-noconsent@example.test');
\set a  '''e3310000-0000-4000-8000-0000000000a1'''
\set b  '''e3310000-0000-4000-8000-0000000000a2'''
\set nc '''e3310000-0000-4000-8000-0000000000a3'''

create function tap.report(p_sub uuid, p_op uuid, p_report jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_report_catalog_issue(%L::uuid, %L::jsonb)', p_op, p_report));
$$;
create function tap.reports_of(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_catalog_issue_reports where client_id = p_client $$;
create function tap.photos_of(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_catalog_issue_photos where client_id = p_client $$;
-- Event rows relative to the rows already on the stack (append-only events from earlier local runs).
create temp table base_events as select count(*) as n from public.measurement_events;
create function tap.new_events() returns bigint language sql as $$
  select count(*) - (select n from base_events) from public.measurement_events $$;

-- Authorization first (T-020).
select is(tap.as_role('anon', null, $$ select public.food_report_catalog_issue(gen_random_uuid(),
  '{"description": "x"}'::jsonb) $$) ->> 'sqlstate', '42501', 'T-020 an anonymous report is refused');
select is(tap.report(null, 'e3310000-0000-4000-8000-000000000001', '{"description": "x"}') #>> '{value,error,kind}',
  'unauthenticated', 'T-020 a report without a signed-in actor is refused');
select is(tap.report(:nc, 'e3310000-0000-4000-8000-000000000002', '{"description": "x"}') #>> '{value,error,kind}',
  'consent_required', 'D-494 without a health consent the report answers consent_required');
select is(tap.reports_of(:nc), 0::bigint, 'D-494 the consent gate stored no report');
select is(tap.report(:a, null, '{"description": "x"}') #>> '{value,error,field}', 'operationId', 'a missing operation id is invalid');

-- A report with a description and two photos (the marker only proves the event log below).
create temp table r1 as select tap.report(:a, 'e3310000-0000-4000-8000-000000000010', jsonb_build_object(
  'description', '  ' || tap.marker(1) || ' valori gresite  ',
  'photoPaths', jsonb_build_array('e3310000-0000-4000-8000-0000000000a1/fata.jpg', 'e3310000-0000-4000-8000-0000000000a1/spate.jpg'))) as v;
select is((select v #>> '{value,ok}' from r1), 'true', 'C-FO-48 a report with a description and two photos succeeds');
select is(tap.reports_of(:a), 1::bigint, 'C-FO-48 one report is stored');
select is(tap.photos_of(:a), 2::bigint, 'C-FO-48 two photo references are stored');
select ok((select description = tap.marker(1) || ' valori gresite' from public.food_catalog_issue_reports where client_id = :a),
  'C-FO-48 the description is stored trimmed');
select is((select array_agg(storage_path order by position)::text from public.food_catalog_issue_photos where client_id = :a),
  '{e3310000-0000-4000-8000-0000000000a1/fata.jpg,e3310000-0000-4000-8000-0000000000a1/spate.jpg}',
  'C-FO-48 the photos keep the order given');
select is((select array_agg(position order by position) from public.food_catalog_issue_photos where client_id = :a),
  array[1, 2], 'C-FO-48 the positions are 1 and 2');
select is((select v #>> '{value,value,reportId}' from r1), (select id::text from public.food_catalog_issue_reports where client_id = :a),
  'C-FO-48 the answer names the stored report');
select is((select jsonb_array_length(v #> '{value,value,photos}') from r1), 2, 'C-FO-48 the answer lists both photos');
select is((select v #>> '{value,value,photos,1,position}' from r1), '2', 'C-FO-48 the answer carries the position of the second photo');
select ok((select r.client_id = :a::uuid from public.food_catalog_issue_reports r), 'T-018 the report is owned by the session''s account');
select is(tap.new_events(), 0::bigint, 'T-181 the report wrote nothing to the event log');
select ok(not exists (select 1 from public.measurement_events where attrs::text like '%' || tap.marker(1) || '%'),
  'T-181 no event carries the description');

-- Idempotent retry (T-020): the same operation id answers the first result.
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000010', jsonb_build_object(
  'description', '  ' || tap.marker(1) || ' valori gresite  ',
  'photoPaths', jsonb_build_array('e3310000-0000-4000-8000-0000000000a1/fata.jpg', 'e3310000-0000-4000-8000-0000000000a1/spate.jpg'))),
  (select v from r1), 'T-020 the same operation id answers the first result');
select is(tap.reports_of(:a), 1::bigint, 'T-020 the repeat stored no second report');
select is(tap.photos_of(:a), 2::bigint, 'T-020 the repeat stored no second photo');
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000010', '{"description": "alt text"}') #>> '{value,error,kind}',
  'operation_conflict', 'T-020 the same id with another body is operation_conflict');
select is(tap.reports_of(:a), 1::bigint, 'T-020 the conflict stored nothing');

-- A photo only, and a description only.
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000011', '{"photoPaths": ["e3310000-0000-4000-8000-0000000000a1/doar.jpg"]}')
          #>> '{value,ok}', 'true', 'C-FO-48 a photo with no description is a report');
select is((select description from public.food_catalog_issue_reports r join public.food_catalog_issue_photos p on p.report_id = r.id
           where p.storage_path = 'e3310000-0000-4000-8000-0000000000a1/doar.jpg'), null, 'C-FO-48 its description is null');
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000012', '{"description": "Doar text", "photoPaths": null}') #>> '{value,ok}',
  'true', 'C-FO-48 a description with no photos is a report');

-- Refusals store nothing.
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000020', '{"description": "   "}') #> '{value,error}',
  '{"kind": "invalid", "field": "description", "code": "required"}'::jsonb, 'C-FO-48 a blank description with no photo is invalid');
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000021', '{"photoPaths": []}') #> '{value,error}',
  '{"kind": "invalid", "field": "description", "code": "required"}'::jsonb, 'C-FO-48 no description and no photo is invalid');
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000022', '{"description": "x", "photoPaths": ["e3310000-0000-4000-8000-0000000000a2/alt.jpg"]}')
          #> '{value,error}', '{"kind": "invalid", "field": "photoPaths", "code": "invalid_path", "position": 1}'::jsonb,
  'C-FO-48 a path in another account''s folder is invalid_path');
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000023', jsonb_build_object('description', 'x', 'photoPaths',
  jsonb_build_array('e3310000-0000-4000-8000-0000000000a1/bun.jpg', 'afara/cale.jpg', 'e3310000-0000-4000-8000-0000000000a1/alt.jpg')))
  #> '{value,error}', '{"kind": "invalid", "field": "photoPaths", "code": "invalid_path", "position": 2}'::jsonb,
  'C-FO-48 the invalid_path answer names the position of the first bad path');
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000024', '{"description": "x", "photoPaths": ["e3310000-0000-4000-8000-0000000000a1/"]}')
          #>> '{value,error,code}', 'invalid_path', 'C-FO-48 a folder with no object name is invalid_path');
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000025', '{"description": "x", "photoPaths": ["e3310000-0000-4000-8000-0000000000a1/../e3310000-0000-4000-8000-0000000000a2/x.jpg"]}')
          #>> '{value,error,code}', 'invalid_path', 'C-FO-48 a path with .. is invalid_path');
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000026', '{"description": 5}') #> '{value,error}',
  '{"kind": "invalid", "field": "description", "code": "wrong_type"}'::jsonb, 'C-FO-48 a description that is not text is invalid');
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000027', '{"description": "x", "photoPaths": "a"}') #> '{value,error}',
  '{"kind": "invalid", "field": "photoPaths", "code": "wrong_type"}'::jsonb, 'C-FO-48 photoPaths that is not a list is invalid');
select is(tap.report(:a, 'e3310000-0000-4000-8000-000000000028', '[1]') #> '{value,error}',
  '{"kind": "invalid", "field": "report", "code": "required"}'::jsonb, 'C-FO-48 a report that is not an object is invalid');
select is(tap.reports_of(:a), 3::bigint, 'C-FO-48 the refusals stored no report (three reports remain)');

-- Another account reads none (T-017, T-018).
select is(tap.report(:b, 'e3310000-0000-4000-8000-000000000030', '{"description": "Al doilea cont"}') #>> '{value,ok}', 'true',
  'control: another account files her own report');
select is(tap.as_role('authenticated', :b, 'select to_jsonb(count(*)) from public.food_catalog_issue_reports') #>> '{value}', '1',
  'T-018 the other account reads only her own report');
select is(tap.as_role('authenticated', :b, 'select to_jsonb(count(*)) from public.food_catalog_issue_photos') #>> '{value}', '0',
  'T-018 the other account reads none of the owner''s photo references');
select is(tap.new_events(), 0::bigint, 'T-181 no report of any account wrote to the event log');

select * from finish();
rollback;
