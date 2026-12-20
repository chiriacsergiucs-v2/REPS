-- Trainer widget types (Task 762; F-098, ADR-033, BR-050, C-ID-14): migration 20261224030500. `identity_set_dashboard_layout` accepts each trainer type on trainer_home with `relationshipId` set to a UUID, accepts two pinned widgets of one type, and refuses them on client_home.
-- T-320, T-321. Synthetic accounts only (FX-01); the seeded registry is used as it is.
begin;
\ir _helpers.psql
select plan(24);

select tap.new_account('e7620000-0000-4000-8000-0000000000a1', 'widgets-762@example.test');
\set a '''e7620000-0000-4000-8000-0000000000a1'''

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

\set r1 '''e7620000-0000-4000-8000-0000000000f1'''
\set r2 '''e7620000-0000-4000-8000-0000000000f2'''
create function tap.trainer(variadic p_extra jsonb[]) returns jsonb language sql as $$
  select tap.layout('trainer_home', variadic p_extra) $$;
create function tap.pin(p_id text, p_type text, p_size text, p_rel text) returns jsonb language sql as $$
  select tap.w(p_id, p_type, p_size, jsonb_build_object('relationshipId', p_rel)) $$;

-- The seven rows.
select is(tap.row_of('pending_invitations'), '{"surface": "trainer_home", "sizes": ["S"], "removable": true, "singleton": true, "configKeys": []}'::jsonb, 'row pending_invitations');
select is(tap.row_of('weekly_tags'), '{"surface": "trainer_home", "sizes": ["M", "L"], "removable": true, "singleton": true, "configKeys": []}'::jsonb, 'row weekly_tags');
select is(tap.row_of('pinned_client'), '{"surface": "trainer_home", "sizes": ["S"], "removable": true, "singleton": false, "configKeys": ["relationshipId"]}'::jsonb, 'row pinned_client');
select is(tap.row_of('client_last_session'), '{"surface": "trainer_home", "sizes": ["M"], "removable": true, "singleton": false, "configKeys": ["relationshipId"]}'::jsonb, 'row client_last_session');
select is(tap.row_of('client_food_today'), '{"surface": "trainer_home", "sizes": ["M", "L"], "removable": true, "singleton": false, "configKeys": ["relationshipId"]}'::jsonb, 'row client_food_today');
select is(tap.row_of('client_prep_note'), '{"surface": "trainer_home", "sizes": ["S", "M"], "removable": true, "singleton": false, "configKeys": ["relationshipId"]}'::jsonb, 'row client_prep_note');
select is(tap.row_of('client_goal'), '{"surface": "trainer_home", "sizes": ["S"], "removable": true, "singleton": false, "configKeys": ["relationshipId"]}'::jsonb, 'row client_goal');

-- Each trainer type is accepted at each allowed size (pinned ones with a UUID relationship id).
select ok((select bool_and(private.dashboard_validate('trainer_home', tap.trainer(tap.w(t.type, t.type, sz,
    case when r.config_keys = array['relationshipId'] then jsonb_build_object('relationshipId', :r1::text) else '{}'::jsonb end))) is null)
  from (values ('pending_invitations'), ('weekly_tags'), ('pinned_client'), ('client_last_session'), ('client_food_today'),
    ('client_prep_note'), ('client_goal')) t(type)
  join private.dashboard_widget_types r on r.type = t.type cross join unnest(r.sizes) sz),
  'T-321 every one of the seven types is accepted at each of its allowed sizes');

-- The command accepts the whole set, with two pinned widgets of one type.
select is(tap.setl(:a, 'e7620000-0000-4000-8000-000000000001', 'trainer_home', tap.trainer(
  tap.w('pending_invitations', 'pending_invitations', 'S'), tap.w('weekly_tags', 'weekly_tags', 'L'),
  tap.pin('pin-1', 'pinned_client', 'S', :r1::text), tap.pin('pin-2', 'pinned_client', 'S', :r2::text),
  tap.pin('last', 'client_last_session', 'M', :r1::text), tap.pin('food', 'client_food_today', 'L', :r1::text),
  tap.pin('prep', 'client_prep_note', 'M', :r2::text), tap.pin('goal', 'client_goal', 'S', :r2::text)), null) #>> '{value,revision}', '1',
  'T-321 a trainer-home layout with all seven types and two pinned_client widgets is accepted');
select is((select jsonb_array_length(layout -> 'widgets') from public.identity_dashboard_layouts where account_id = :a and surface = 'trainer_home'), 8,
  'T-321 all eight widgets are stored');
select is(tap.setl(:a, 'e7620000-0000-4000-8000-000000000002', 'trainer_home', tap.trainer(
  tap.pin('a', 'client_goal', 'S', :r1::text), tap.pin('b', 'client_goal', 'S', :r1::text)), 1) #>> '{value,revision}', '2',
  'T-321 two pinned widgets of one type may even name the same relationship');

-- The relationship id is required, a UUID, and the only key.
select is(tap.setl(:a, 'e7620000-0000-4000-8000-000000000010', 'trainer_home', tap.trainer(tap.w('pin', 'pinned_client', 'S')), 2) #> '{error}',
  '{"kind": "invalid", "field": "layout", "code": "config_invalid", "widgetId": "pin", "key": "relationshipId"}'::jsonb,
  'T-321 a pinned widget with no config is config_invalid, key relationshipId');
select is(tap.code(tap.setl(:a, 'e7620000-0000-4000-8000-000000000011', 'trainer_home',
  tap.trainer(tap.pin('pin', 'pinned_client', 'S', 'not-a-uuid')), 2)), 'config_invalid', 'T-321 a non-UUID relationship id is config_invalid');
select is(tap.code(tap.setl(:a, 'e7620000-0000-4000-8000-000000000012', 'trainer_home',
  tap.trainer(tap.w('pin', 'client_goal', 'S', jsonb_build_object('relationshipId', :r1::text, 'clientId', :r2::text))), 2)), 'config_invalid',
  'T-321 another config key beside relationshipId is config_invalid');
select is(tap.code(tap.setl(:a, 'e7620000-0000-4000-8000-000000000013', 'trainer_home',
  tap.trainer(tap.w('pin', 'weekly_tags', 'M', jsonb_build_object('relationshipId', :r1::text))), 2)), 'config_invalid',
  'T-321 a relationship id on an unpinned type is config_invalid');

-- Singletons stay singletons; sizes are checked.
select is(tap.code(tap.setl(:a, 'e7620000-0000-4000-8000-000000000020', 'trainer_home', tap.trainer(
  tap.w('a', 'pending_invitations', 'S'), tap.w('b', 'pending_invitations', 'S')), 2)), 'duplicate_singleton', 'T-321 two pending_invitations are duplicate_singleton');
select is(tap.code(tap.setl(:a, 'e7620000-0000-4000-8000-000000000021', 'trainer_home', tap.trainer(
  tap.w('a', 'weekly_tags', 'M'), tap.w('b', 'weekly_tags', 'L')), 2)), 'duplicate_singleton', 'T-321 two weekly_tags are duplicate_singleton');
select is(tap.code(tap.setl(:a, 'e7620000-0000-4000-8000-000000000022', 'trainer_home', tap.trainer(tap.pin('p', 'pinned_client', 'M', :r1::text)), 2)),
  'size_not_allowed', 'T-321 pinned_client at size M is size_not_allowed');
select is(tap.code(tap.setl(:a, 'e7620000-0000-4000-8000-000000000023', 'trainer_home', tap.trainer(tap.pin('p', 'client_last_session', 'L', :r1::text)), 2)),
  'size_not_allowed', 'T-321 client_last_session at size L is size_not_allowed');
select is(tap.code(tap.setl(:a, 'e7620000-0000-4000-8000-000000000024', 'trainer_home', tap.trainer(tap.w('x', 'pending_invitations', 'M')), 2)),
  'size_not_allowed', 'T-321 pending_invitations at size M is size_not_allowed');
select is((select revision from public.identity_dashboard_layouts where account_id = :a and surface = 'trainer_home'), 2, 'T-321 the refused saves stored nothing');

-- None of the seven is a client-home widget: refused on client_home, pinned or not.
select is(tap.setl(:a, 'e7620000-0000-4000-8000-000000000030', 'client_home', tap.layout('client_home', tap.w('workout_start', 'workout_start', 'M'),
  tap.pin('pin-1', 'pinned_client', 'S', :r1::text), tap.pin('pin-2', 'pinned_client', 'S', :r2::text)), null) #> '{error}',
  '{"kind": "invalid", "field": "layout", "code": "wrong_surface", "widgetId": "pin-1", "type": "pinned_client"}'::jsonb,
  'T-321 two pinned widgets on client_home are refused as wrong_surface');
select ok((select bool_and(private.dashboard_validate('client_home', tap.layout('client_home', tap.w('workout_start', 'workout_start', 'M'),
    tap.w(t, t, 'S'))) #>> '{error,code}' = 'wrong_surface')
  from unnest(array['pending_invitations', 'weekly_tags', 'pinned_client', 'client_last_session', 'client_food_today', 'client_prep_note', 'client_goal']) t),
  'T-321 each of the seven is wrong_surface on client_home');
select is((select count(*) from public.identity_dashboard_layouts where account_id = :a and surface = 'client_home'), 0::bigint,
  'T-321 nothing was stored on client_home');

select * from finish();
rollback;
