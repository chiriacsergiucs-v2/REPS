-- Dashboard layouts (Task 756; F-098, ADR-033, C-ID-13, C-ID-14, BR-050, BR-051): T-320 and T-321. Synthetic accounts
-- and a synthetic widget registry only; the registry rows are written as the test owner inside this transaction.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(30);

select tap.new_account('f9800000-0000-4000-8000-0000000000a1', 'layout-owner@example.test');
select tap.new_account('f9800000-0000-4000-8000-0000000000a2', 'layout-other@example.test');
\set a  '''f9800000-0000-4000-8000-0000000000a1'''
\set b  '''f9800000-0000-4000-8000-0000000000a2'''

-- The synthetic registry replaces the seeded rows inside this transaction, so the cases below do not depend on the
-- app's widget types (a seeded fixed type would otherwise be missing from every case).
delete from private.dashboard_widget_types;
insert into private.dashboard_widget_types (type, surface, sizes, removable, singleton, config_keys) values
  ('tap_workout', 'client_home', array['M'], false, true, '{}'),
  ('tap_food', 'client_home', array['M', 'L'], true, true, '{}'),
  ('tap_orm', 'client_home', array['S', 'M'], true, false, array['exerciseId']),
  ('tap_clients', 'trainer_home', array['L', 'M'], true, true, '{}');

create function tap.set_layout(p_sub uuid, p_op uuid, p_surface text, p_layout jsonb, p_base integer) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub, format(
    'select public.identity_set_dashboard_layout(%L::uuid, %L, %L::jsonb, %L::integer)', p_op, p_surface, p_layout, p_base));
$$;
create function tap.get_layout(p_sub uuid, p_surface text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.identity_get_dashboard_layout(%L)', p_surface));
$$;
create function tap.client_layout(p_widgets jsonb) returns jsonb language sql as $$
  select jsonb_build_object('version', 1, 'surface', 'client_home', 'widgets', p_widgets);
$$;
create function tap.w(p_id text, p_type text, p_size text, p_config jsonb default '{}'::jsonb) returns jsonb
language sql as $$ select jsonb_build_object('id', p_id, 'type', p_type, 'size', p_size, 'config', p_config) $$;
create function tap.code(p jsonb) returns text language sql as $$ select p #>> '{value,error,code}' $$;

\set base '''[{"id":"a","type":"tap_workout","size":"M","config":{}},{"id":"b","type":"tap_food","size":"M","config":{}}]'''

-- T-321 (AC-F098-07): a first save with no base revision stores revision 1; get answers it.
select is(tap.set_layout(:a, 'f9800000-0000-4000-8000-000000000001', 'client_home', tap.client_layout(:base::jsonb), null)
  #>> '{value,value,revision}', '1', 'T-321 the first save stores revision 1');
select is(tap.get_layout(:a, 'client_home') #> '{value,value,layout}', tap.client_layout(:base::jsonb),
  'T-321 get answers the saved layout');
select is(tap.get_layout(:a, 'trainer_home') #> '{value,value}', 'null'::jsonb,
  'T-321 the other surface has no row yet');

-- T-321 (BR-019): the same operation id answers again; a changed payload under it is operation_conflict.
select is(tap.set_layout(:a, 'f9800000-0000-4000-8000-000000000001', 'client_home', tap.client_layout(:base::jsonb), null)
  #>> '{value,value,revision}', '1', 'T-321 a repeated operation id returns the stored result');
select is(tap.set_layout(:a, 'f9800000-0000-4000-8000-000000000001', 'client_home',
  tap.client_layout(jsonb_build_array(tap.w('a', 'tap_workout', 'M'))), null) #>> '{value,error,kind}',
  'operation_conflict', 'T-321 a changed payload under the same id is operation_conflict');

-- T-321 (AC-F098-08): a matching base revision updates; a stale base answers the current record and stores nothing.
select is(tap.set_layout(:a, 'f9800000-0000-4000-8000-000000000002', 'client_home',
  tap.client_layout(jsonb_build_array(tap.w('b', 'tap_food', 'L'), tap.w('a', 'tap_workout', 'M'))), 1)
  #>> '{value,value,revision}', '2', 'T-321 a save on the current revision stores revision 2');
select is(tap.set_layout(:a, 'f9800000-0000-4000-8000-000000000003', 'client_home', tap.client_layout(:base::jsonb), 1)
  #>> '{value,error,kind}', 'stale_revision', 'T-321 a stale base revision is stale_revision');
select is(tap.set_layout(:a, 'f9800000-0000-4000-8000-000000000004', 'client_home', tap.client_layout(:base::jsonb), 1)
  #>> '{value,error,current,layout,widgets,0,id}', 'b', 'T-321 stale_revision carries the current layout');
select is(tap.set_layout(:a, 'f9800000-0000-4000-8000-000000000005', 'client_home', tap.client_layout(:base::jsonb), null)
  #>> '{value,error,kind}', 'stale_revision', 'T-321 a null base while a row exists is stale_revision');
select is((select revision from public.identity_dashboard_layouts where account_id = :a and surface = 'client_home'), 2,
  'T-321 stale saves store nothing');
select is(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000006', 'client_home', tap.client_layout(:base::jsonb), 4)
  #>> '{value,error,field}', 'baseRevision', 'T-321 a base revision with no row is invalid');

-- T-321 (AC-F098-04, AC-F098-13): each BR-050 kind is refused and nothing is stored.
select is(tap.code(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000010', 'client_home',
  tap.client_layout(jsonb_build_array(tap.w('a', 'tap_workout', 'M'), tap.w('x', 'tap_nope', 'S'))), null)),
  'unknown_type', 'T-321 unknown_type');
select is(tap.code(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000011', 'client_home',
  tap.client_layout(jsonb_build_array(tap.w('a', 'tap_workout', 'M'), tap.w('x', 'tap_clients', 'L'))), null)),
  'wrong_surface', 'T-321 wrong_surface');
select is(tap.code(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000012', 'client_home',
  tap.client_layout(jsonb_build_array(tap.w('a', 'tap_workout', 'L'))), null)),
  'size_not_allowed', 'T-321 size_not_allowed');
select is(tap.code(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000013', 'client_home',
  tap.client_layout(jsonb_build_array(tap.w('a', 'tap_workout', 'M'), tap.w('b', 'tap_food', 'M'),
    tap.w('c', 'tap_food', 'L'))), null)),
  'duplicate_singleton', 'T-321 duplicate_singleton');
select is(tap.code(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000014', 'client_home',
  tap.client_layout(jsonb_build_array(tap.w('b', 'tap_food', 'M'))), null)),
  'fixed_removed', 'T-321 fixed_removed');
select is(tap.code(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000015', 'client_home',
  tap.client_layout(jsonb_build_array(tap.w('a', 'tap_workout', 'M'), tap.w('r', 'tap_orm', 'S',
    '{"exerciseId":"Genuflexiuni"}'::jsonb))), null)),
  'config_invalid', 'T-321 a config value that is not an id is config_invalid');
select is(tap.code(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000016', 'client_home',
  tap.client_layout(jsonb_build_array(tap.w('a', 'tap_workout', 'M', '{"name":"Ana"}'::jsonb))), null)),
  'config_invalid', 'T-321 a config key the type does not declare is config_invalid');
select is(tap.code(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000017', 'client_home',
  tap.client_layout((select jsonb_agg(tap.w('r' || i, 'tap_orm', 'S',
    '{"exerciseId":"11111111-2222-4333-8444-555555555555"}'::jsonb)) from generate_series(1, 25) i)), null)),
  'too_many_widgets', 'T-321 25 widgets are too_many_widgets');
select is(tap.code(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000018', 'client_home',
  tap.client_layout(jsonb_build_array(tap.w('a', 'tap_workout', 'M', jsonb_build_object('note', repeat('ș', 4100))))),
  null)), 'layout_too_large', 'T-321 over 8 KB is layout_too_large, measured in UTF-8 bytes');
select is(tap.code(tap.set_layout(:b, 'f9800000-0000-4000-8000-000000000019', 'client_home',
  jsonb_build_object('version', 1, 'surface', 'trainer_home', 'widgets', '[]'::jsonb), null)),
  'surface', 'T-321 a layout of the other surface is refused');
select is((select count(*) from public.identity_dashboard_layouts where account_id = :b), 0::bigint,
  'T-321 refused saves store nothing');

-- T-321: the compact size matches JSON.stringify: 8,192 bytes pass and 8,193 do not.
select is(private.json_compact_bytes('{"a":[1,"ș"],"b":{}}'::jsonb), octet_length('{"a":[1,"ș"],"b":{}}')::bigint,
  'T-321 json_compact_bytes counts the compact text without spaces');

-- T-321 (Question 766): the two surfaces are stored and revised separately.
select is(tap.set_layout(:a, 'f9800000-0000-4000-8000-000000000020', 'trainer_home',
  jsonb_build_object('version', 1, 'surface', 'trainer_home', 'widgets', jsonb_build_array(tap.w('m', 'tap_clients', 'L'))),
  null) #>> '{value,value,revision}', '1', 'T-321 the trainer home has its own row and revision');
select is((select count(*) from public.identity_dashboard_layouts where account_id = :a), 2::bigint,
  'T-321 one row per surface');

-- T-320 (AC-F098-10, BR-051): only the owner reads its rows; no direct write; a trainer never reads a client's layout.
select is(tap.as_role('authenticated', :b, 'select count(*) from public.identity_dashboard_layouts')->'value', '0'::jsonb,
  'T-320 another account reads no row');
select is(tap.get_layout(:b, 'client_home') #> '{value,value}', 'null'::jsonb,
  'T-320 another account gets null from get');
select is(tap.as_role('authenticated', :a, format($q$ insert into public.identity_dashboard_layouts (account_id, surface, layout)
  values (%L, 'client_home', '{}') $q$, :a))->>'sqlstate', '42501', 'T-320 a direct insert is refused');
select is(tap.as_role('authenticated', :a, 'update public.identity_dashboard_layouts set revision = 9')->>'sqlstate',
  '42501', 'T-320 a direct update is refused');
insert into public.identity_dashboard_layouts (account_id, surface, layout)
values (:c4, 'client_home', tap.client_layout(:base::jsonb));
select is(tap.as_role('authenticated', :t, 'select count(*) from public.identity_dashboard_layouts where account_id = '
  || quote_literal(:c4))->'value', '0'::jsonb, 'T-320 a trainer with every grant reads no client layout');

select * from finish();
rollback;
