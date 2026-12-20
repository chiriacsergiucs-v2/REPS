-- Trainer-home widget type my_clients (Task 761; F-098, ADR-033, BR-050, C-ID-14): migration 20261224030300. On the seeded registry, `identity_set_dashboard_layout` accepts the default trainer-home layout and refuses a client-home type on the trainer_home surface: the answer is `wrong_surface`, because the type exists on the other surface (a type with no row at all is `unknown_type`).
-- T-320, T-321. Synthetic accounts only (FX-01); the seeded registry is used as it is.
begin;
\ir _helpers.psql
select plan(15);

select tap.new_account('e7610000-0000-4000-8000-0000000000a1', 'widgets-761@example.test');
\set a '''e7610000-0000-4000-8000-0000000000a1'''

create function tap.setl(p_sub uuid, p_op uuid, p_surface text, p_layout jsonb, p_base int) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.identity_set_dashboard_layout(%L::uuid, %L, %L::jsonb, %L::int)',
    p_op, p_surface, p_layout, p_base)) -> 'value';
$$;
create function tap.w(p_id text, p_type text, p_size text, p_config jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('id', p_id, 'type', p_type, 'size', p_size, 'config', p_config) $$;
create function tap.layout(p_surface text, variadic p_widgets jsonb[]) returns jsonb language sql as $$
  select jsonb_build_object('version', 1, 'surface', p_surface, 'widgets', to_jsonb(p_widgets)) $$;
create function tap.code(p jsonb) returns text language sql as $$ select p #>> '{error,code}' $$;
create function tap.row_of(p_type text) returns jsonb language sql as $$
  select jsonb_build_object('surface', surface, 'sizes', to_jsonb(sizes), 'removable', removable, 'singleton', singleton,
    'configKeys', to_jsonb(config_keys)) from private.dashboard_widget_types where type = p_type $$;

select is(tap.row_of('my_clients'), '{"surface": "trainer_home", "sizes": ["L", "M"], "removable": true, "singleton": true, "configKeys": []}'::jsonb,
  'the my_clients row: trainer home, sizes L and M, removable, one at most');
select is((select count(*) from private.dashboard_widget_types where surface = 'trainer_home' and not removable), 0::bigint,
  'no trainer-home widget is fixed, so the default layout may hold my_clients alone');

-- The default trainer-home layout (each widget at its first size, id = type): my_clients at L.
select is(tap.setl(:a, 'e7610000-0000-4000-8000-000000000001', 'trainer_home', tap.layout('trainer_home', tap.w('my_clients', 'my_clients', 'L')), null)
  #>> '{value,revision}', '1', 'T-321 the default trainer-home layout is accepted at revision 1');
select is(tap.as_role('authenticated', :a, $$ select public.identity_get_dashboard_layout('trainer_home') $$) #> '{value,value,layout,widgets}',
  '[{"id": "my_clients", "type": "my_clients", "size": "L", "config": {}}]'::jsonb, 'T-321 the saved default reads back');
select is(tap.setl(:a, 'e7610000-0000-4000-8000-000000000002', 'trainer_home', tap.layout('trainer_home', tap.w('my_clients', 'my_clients', 'M')), 1)
  #>> '{value,revision}', '2', 'T-321 my_clients at size M is accepted');
select is(tap.setl(:a, 'e7610000-0000-4000-8000-000000000003', 'trainer_home', tap.layout('trainer_home', variadic '{}'::jsonb[]), 2) #>> '{value,revision}', '3',
  'T-321 my_clients is removable: an empty trainer-home layout is accepted');

-- Sizes, duplicates and the surface.
select is(tap.code(tap.setl(:a, 'e7610000-0000-4000-8000-000000000010', 'trainer_home', tap.layout('trainer_home', tap.w('my_clients', 'my_clients', 'S')), 3)),
  'size_not_allowed', 'T-321 my_clients at size S is size_not_allowed');
select is(tap.setl(:a, 'e7610000-0000-4000-8000-000000000011', 'trainer_home',
  tap.layout('trainer_home', tap.w('my_clients', 'my_clients', 'L'), tap.w('again', 'my_clients', 'M')), 3) #> '{error}',
  '{"kind": "invalid", "field": "layout", "code": "duplicate_singleton", "type": "my_clients"}'::jsonb, 'T-321 two my_clients widgets are duplicate_singleton');
select is(tap.setl(:a, 'e7610000-0000-4000-8000-000000000012', 'trainer_home',
  tap.layout('trainer_home', tap.w('food_today', 'food_today', 'M')), 3) #> '{error}',
  '{"kind": "invalid", "field": "layout", "code": "wrong_surface", "widgetId": "food_today", "type": "food_today"}'::jsonb,
  'T-321 a client-home type on trainer_home is refused as wrong_surface (its row exists on the other surface)');
select is(tap.code(tap.setl(:a, 'e7610000-0000-4000-8000-000000000013', 'trainer_home',
  tap.layout('trainer_home', tap.w('workout_start', 'workout_start', 'M')), 3)), 'wrong_surface', 'T-321 workout_start on trainer_home is wrong_surface');
select is(tap.setl(:a, 'e7610000-0000-4000-8000-000000000014', 'trainer_home',
  tap.layout('trainer_home', tap.w('nope', 'no_such_widget', 'M')), 3) #> '{error}',
  '{"kind": "invalid", "field": "layout", "code": "unknown_type", "widgetId": "nope", "type": "no_such_widget"}'::jsonb,
  'T-321 a type with no registry row is unknown_type');
select is(tap.code(tap.setl(:a, 'e7610000-0000-4000-8000-000000000015', 'client_home',
  tap.layout('client_home', tap.w('workout_start', 'workout_start', 'M'), tap.w('my_clients', 'my_clients', 'M')), null)), 'wrong_surface',
  'T-321 my_clients on client_home is wrong_surface');
select is(tap.code(tap.setl(:a, 'e7610000-0000-4000-8000-000000000016', 'trainer_home',
  jsonb_build_object('version', 1, 'surface', 'client_home', 'widgets', '[]'::jsonb), 3)), 'surface',
  'T-321 a layout that names the other surface is refused as surface');
select is((select jsonb_build_array(revision, jsonb_array_length(layout -> 'widgets')) from public.identity_dashboard_layouts
           where account_id = :a and surface = 'trainer_home'), '[3, 0]'::jsonb, 'T-321 the refused saves stored nothing');
select is((select count(*) from public.identity_dashboard_layouts where account_id = :a and surface = 'client_home'), 0::bigint,
  'T-321 no client-home row was stored by the refused client-home save');

select * from finish();
rollback;
