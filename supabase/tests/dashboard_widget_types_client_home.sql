-- Client-home widget types (Task 757; F-098, ADR-033, BR-050, C-ID-14): migration 20261224030200. On the seeded registry
-- (no rows are replaced here), `identity_set_dashboard_layout` accepts the app's default client-home layout and answers
-- `fixed_removed` for one without `workout_start`. T-320, T-321. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(21);

select tap.new_account('e7570000-0000-4000-8000-0000000000a1', 'home-owner@example.test');
select tap.new_account('e7570000-0000-4000-8000-0000000000a2', 'home-other@example.test');
\set a '''e7570000-0000-4000-8000-0000000000a1'''
\set b '''e7570000-0000-4000-8000-0000000000a2'''

create function tap.setl(p_sub uuid, p_op uuid, p_surface text, p_layout jsonb, p_base int) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.identity_set_dashboard_layout(%L::uuid, %L, %L::jsonb, %L::int)',
    p_op, p_surface, p_layout, p_base)) -> 'value';
$$;
create function tap.w(p_id text, p_type text, p_size text) returns jsonb language sql as $$
  select jsonb_build_object('id', p_id, 'type', p_type, 'size', p_size, 'config', '{}'::jsonb) $$;
create function tap.client_layout(variadic p_widgets jsonb[]) returns jsonb language sql as $$
  select jsonb_build_object('version', 1, 'surface', 'client_home', 'widgets', to_jsonb(p_widgets)) $$;
create function tap.code(p jsonb) returns text language sql as $$ select p #>> '{error,code}' $$;

-- The two seeded rows.
select is((select jsonb_build_object('surface', surface, 'sizes', to_jsonb(sizes), 'removable', removable, 'singleton', singleton,
    'configKeys', to_jsonb(config_keys)) from private.dashboard_widget_types where type = 'food_today'),
  '{"surface": "client_home", "sizes": ["M", "L"], "removable": true, "singleton": true, "configKeys": []}'::jsonb,
  'the food_today row: client home, sizes M and L, removable, one at most');
select is((select jsonb_build_object('surface', surface, 'sizes', to_jsonb(sizes), 'removable', removable, 'singleton', singleton,
    'configKeys', to_jsonb(config_keys)) from private.dashboard_widget_types where type = 'workout_start'),
  '{"surface": "client_home", "sizes": ["M"], "removable": false, "singleton": true, "configKeys": []}'::jsonb,
  'the workout_start row: client home, size M, fixed, one at most');
select is((select array_agg(type order by type) from private.dashboard_widget_types where surface = 'client_home' and not removable),
  array['workout_start'], 'workout_start is the only fixed client-home widget');

-- The app's default client-home layout (each widget at its first size, id = type) is accepted.
select is(tap.setl(:a, 'e7570000-0000-4000-8000-000000000001', 'client_home',
  tap.client_layout(tap.w('food_today', 'food_today', 'M'), tap.w('workout_start', 'workout_start', 'M')), null) #>> '{value,revision}', '1',
  'T-321 the default client-home layout is accepted at revision 1');
select is(tap.as_role('authenticated', :a, $$ select public.identity_get_dashboard_layout('client_home') $$) #> '{value,value,layout,widgets}',
  '[{"id": "food_today", "type": "food_today", "size": "M", "config": {}}, {"id": "workout_start", "type": "workout_start", "size": "M", "config": {}}]'::jsonb,
  'T-321 the saved default reads back in order');
select is(tap.setl(:a, 'e7570000-0000-4000-8000-000000000002', 'client_home',
  tap.client_layout(tap.w('workout_start', 'workout_start', 'M'), tap.w('food_today', 'food_today', 'L')), 1) #>> '{value,revision}', '2',
  'T-321 food_today at size L and in another order is accepted');
select is(tap.setl(:b, 'e7570000-0000-4000-8000-000000000003', 'client_home',
  tap.client_layout(tap.w('workout_start', 'workout_start', 'M')), null) #>> '{value,revision}', '1',
  'T-321 food_today is removable: a layout with workout_start alone is accepted');

-- A layout without workout_start is refused (AC-F098-09).
select is(tap.setl(:b, 'e7570000-0000-4000-8000-000000000010', 'client_home',
  tap.client_layout(tap.w('food_today', 'food_today', 'M')), 1) #> '{error}',
  '{"kind": "invalid", "field": "layout", "code": "fixed_removed", "type": "workout_start"}'::jsonb,
  'T-321 a layout without workout_start answers fixed_removed');
select is(tap.setl(:b, 'e7570000-0000-4000-8000-000000000011', 'client_home', tap.client_layout(variadic '{}'::jsonb[]), 1) #> '{error}',
  '{"kind": "invalid", "field": "layout", "code": "fixed_removed", "type": "workout_start"}'::jsonb,
  'T-321 an empty layout answers fixed_removed');
select is(tap.setl(:b, 'e7570000-0000-4000-8000-000000000012', 'client_home', tap.client_layout(variadic '{}'::jsonb[]), null) #>> '{error,code}', 'fixed_removed',
  'T-321 a first save with an empty layout answers fixed_removed too');
select is((select revision from public.identity_dashboard_layouts where account_id = :b and surface = 'client_home'), 1,
  'T-321 the refused saves stored nothing (revision stays 1)');
select is((select jsonb_array_length(layout -> 'widgets') from public.identity_dashboard_layouts where account_id = :b and surface = 'client_home'), 1,
  'T-321 and the stored layout still holds workout_start');

-- Sizes and duplicates of the two types.
select is(tap.code(tap.setl(:b, 'e7570000-0000-4000-8000-000000000013', 'client_home',
  tap.client_layout(tap.w('workout_start', 'workout_start', 'L')), 1)), 'size_not_allowed', 'T-321 workout_start at size L is size_not_allowed');
select is(tap.code(tap.setl(:b, 'e7570000-0000-4000-8000-000000000014', 'client_home',
  tap.client_layout(tap.w('workout_start', 'workout_start', 'M'), tap.w('food_today', 'food_today', 'S')), 1)), 'size_not_allowed',
  'T-321 food_today at size S is size_not_allowed');
select is(tap.setl(:b, 'e7570000-0000-4000-8000-000000000015', 'client_home',
  tap.client_layout(tap.w('workout_start', 'workout_start', 'M'), tap.w('food_two', 'food_today', 'M'), tap.w('food_one', 'food_today', 'L')), 1)
  #> '{error}', '{"kind": "invalid", "field": "layout", "code": "duplicate_singleton", "type": "food_today"}'::jsonb,
  'T-321 two food_today widgets are duplicate_singleton');
select is(tap.code(tap.setl(:b, 'e7570000-0000-4000-8000-000000000016', 'client_home',
  tap.client_layout(tap.w('workout_start', 'workout_start', 'M'), tap.w('w2', 'workout_start', 'M')), 1)), 'duplicate_singleton',
  'T-321 two workout_start widgets are duplicate_singleton');
select is(tap.code(tap.setl(:b, 'e7570000-0000-4000-8000-000000000017', 'trainer_home',
  jsonb_build_object('version', 1, 'surface', 'trainer_home', 'widgets', jsonb_build_array(tap.w('workout_start', 'workout_start', 'M'))), null)),
  'wrong_surface', 'T-321 a client-home type on trainer_home is wrong_surface');
select is(tap.code(tap.setl(:b, 'e7570000-0000-4000-8000-000000000018', 'client_home',
  tap.client_layout(tap.w('workout_start', 'workout_start', 'M'), tap.w('nope', 'no_such_widget', 'S')), 1)), 'unknown_type',
  'T-321 a type with no registry row is unknown_type');

-- The server's validator answers the same as the command.
select is(private.dashboard_validate('client_home', tap.client_layout(tap.w('food_today', 'food_today', 'M'), tap.w('workout_start', 'workout_start', 'M'))),
  null, 'private.dashboard_validate accepts the default layout');
select is(private.dashboard_validate('client_home', tap.client_layout(tap.w('food_today', 'food_today', 'M'))) #>> '{error,code}', 'fixed_removed',
  'private.dashboard_validate answers fixed_removed without workout_start');
select is(tap.as_role('authenticated', :a, 'select private.dashboard_validate(''client_home'', ''{}''::jsonb)') ->> 'sqlstate', '42501',
  'API roles cannot run the validator or read the registry through it');

select * from finish();
rollback;
