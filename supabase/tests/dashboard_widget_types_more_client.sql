-- More client-home widget types (Task 763; F-098, ADR-033, BR-050, C-ID-14): migration 20261224030400. `identity_set_dashboard_layout` accepts each of the eight types, and `estimated_1rm` only with `exerciseId` set to a UUID.
-- T-320, T-321. Synthetic accounts only (FX-01); the seeded registry is used as it is.
begin;
\ir _helpers.psql
select plan(23);

select tap.new_account('e7630000-0000-4000-8000-0000000000a1', 'widgets-763@example.test');
\set a '''e7630000-0000-4000-8000-0000000000a1'''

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

create function tap.client(variadic p_extra jsonb[]) returns jsonb language sql as $$
  select tap.layout('client_home', variadic array[tap.w('workout_start', 'workout_start', 'M')] || p_extra) $$;
\set ex '''e7630000-0000-4000-8000-0000000000e1'''

-- The eight rows.
select is(tap.row_of('nutrients_vs_targets'), '{"surface": "client_home", "sizes": ["M", "L"], "removable": true, "singleton": true, "configKeys": []}'::jsonb, 'row nutrients_vs_targets');
select is(tap.row_of('week_calories'), '{"surface": "client_home", "sizes": ["M"], "removable": true, "singleton": true, "configKeys": []}'::jsonb, 'row week_calories');
select is(tap.row_of('repeat_recent'), '{"surface": "client_home", "sizes": ["S", "M"], "removable": true, "singleton": true, "configKeys": []}'::jsonb, 'row repeat_recent');
select is(tap.row_of('quick_energy'), '{"surface": "client_home", "sizes": ["S"], "removable": true, "singleton": true, "configKeys": []}'::jsonb, 'row quick_energy');
select is(tap.row_of('estimated_1rm'), '{"surface": "client_home", "sizes": ["S", "M"], "removable": true, "singleton": true, "configKeys": ["exerciseId"]}'::jsonb, 'row estimated_1rm');
select is(tap.row_of('plate_shortcut'), '{"surface": "client_home", "sizes": ["S"], "removable": true, "singleton": true, "configKeys": []}'::jsonb, 'row plate_shortcut');
select is(tap.row_of('exercise_reminders'), '{"surface": "client_home", "sizes": ["S", "M"], "removable": true, "singleton": true, "configKeys": []}'::jsonb, 'row exercise_reminders');
select is(tap.row_of('recent_trainer_notes'), '{"surface": "client_home", "sizes": ["M"], "removable": true, "singleton": true, "configKeys": []}'::jsonb, 'row recent_trainer_notes');

-- Each type is accepted on its own beside the fixed workout_start, at each of its sizes.
select ok((select bool_and(private.dashboard_validate('client_home', tap.client(tap.w(t.type, t.type, sz,
    case when t.type = 'estimated_1rm' then jsonb_build_object('exerciseId', :ex::text) else '{}'::jsonb end))) is null)
  from (values ('nutrients_vs_targets'), ('week_calories'), ('repeat_recent'), ('quick_energy'), ('estimated_1rm'), ('plate_shortcut'),
    ('exercise_reminders'), ('recent_trainer_notes')) t(type)
  join private.dashboard_widget_types r on r.type = t.type cross join unnest(r.sizes) sz),
  'T-321 every one of the eight types is accepted at each of its allowed sizes');

-- The command accepts the whole set at once.
select is(tap.setl(:a, 'e7630000-0000-4000-8000-000000000001', 'client_home', tap.client(
  tap.w('nutrients_vs_targets', 'nutrients_vs_targets', 'L'), tap.w('week_calories', 'week_calories', 'M'), tap.w('repeat_recent', 'repeat_recent', 'S'),
  tap.w('quick_energy', 'quick_energy', 'S'), tap.w('estimated_1rm', 'estimated_1rm', 'S', jsonb_build_object('exerciseId', :ex::text)),
  tap.w('plate_shortcut', 'plate_shortcut', 'S'), tap.w('exercise_reminders', 'exercise_reminders', 'M'),
  tap.w('recent_trainer_notes', 'recent_trainer_notes', 'M')), null) #>> '{value,revision}', '1',
  'T-321 a client-home layout with all eight types and workout_start is accepted');
select is(tap.as_role('authenticated', :a, $$ select public.identity_get_dashboard_layout('client_home') $$) #>> '{value,value,layout,widgets,5,config,exerciseId}',
  'e7630000-0000-4000-8000-0000000000e1', 'T-321 the exercise id of estimated_1rm is stored and read back');

-- estimated_1rm needs exerciseId set to a UUID (and nothing else).
select is(tap.setl(:a, 'e7630000-0000-4000-8000-000000000010', 'client_home', tap.client(tap.w('estimated_1rm', 'estimated_1rm', 'S')), 1) #> '{error}',
  '{"kind": "invalid", "field": "layout", "code": "config_invalid", "widgetId": "estimated_1rm", "key": "exerciseId"}'::jsonb,
  'T-321 estimated_1rm with no config is config_invalid, key exerciseId');
select is(tap.code(tap.setl(:a, 'e7630000-0000-4000-8000-000000000011', 'client_home',
  tap.client(tap.w('estimated_1rm', 'estimated_1rm', 'S', '{"exerciseId": "not-a-uuid"}')), 1)), 'config_invalid', 'T-321 a non-UUID exerciseId is config_invalid');
select is(tap.code(tap.setl(:a, 'e7630000-0000-4000-8000-000000000012', 'client_home',
  tap.client(tap.w('estimated_1rm', 'estimated_1rm', 'S', '{"exerciseId": ""}')), 1)), 'config_invalid', 'T-321 an empty exerciseId is config_invalid');
select is(tap.setl(:a, 'e7630000-0000-4000-8000-000000000014', 'client_home',
  tap.client(tap.w('estimated_1rm', 'estimated_1rm', 'S', jsonb_build_object('exerciseId', :ex::text, 'note', 'x'))), 1) #> '{error}',
  '{"kind": "invalid", "field": "layout", "code": "config_invalid", "widgetId": "estimated_1rm", "key": "note"}'::jsonb,
  'T-321 another config key on estimated_1rm is config_invalid');
select is(tap.setl(:a, 'e7630000-0000-4000-8000-000000000015', 'client_home',
  tap.client(tap.w('quick_energy', 'quick_energy', 'S', jsonb_build_object('exerciseId', :ex::text))), 1) #> '{error,key}', '"exerciseId"'::jsonb,
  'T-321 a config key on a type that takes none is config_invalid');

-- Sizes and duplicates.
select is(tap.code(tap.setl(:a, 'e7630000-0000-4000-8000-000000000020', 'client_home', tap.client(tap.w('estimated_1rm', 'estimated_1rm', 'L',
  jsonb_build_object('exerciseId', :ex::text))), 1)), 'size_not_allowed', 'T-321 estimated_1rm at size L is size_not_allowed');
select is(tap.code(tap.setl(:a, 'e7630000-0000-4000-8000-000000000021', 'client_home', tap.client(tap.w('quick_energy', 'quick_energy', 'M')), 1)),
  'size_not_allowed', 'T-321 quick_energy at size M is size_not_allowed');
select is(tap.code(tap.setl(:a, 'e7630000-0000-4000-8000-000000000022', 'client_home', tap.client(tap.w('week_calories', 'week_calories', 'L')), 1)),
  'size_not_allowed', 'T-321 week_calories at size L is size_not_allowed');
select is(tap.code(tap.setl(:a, 'e7630000-0000-4000-8000-000000000023', 'client_home', tap.client(tap.w('recent_trainer_notes', 'recent_trainer_notes', 'S')), 1)),
  'size_not_allowed', 'T-321 recent_trainer_notes at size S is size_not_allowed');
select is(tap.code(tap.setl(:a, 'e7630000-0000-4000-8000-000000000024', 'client_home',
  tap.client(tap.w('w1', 'week_calories', 'M'), tap.w('w2', 'week_calories', 'M')), 1)), 'duplicate_singleton', 'T-321 two week_calories widgets are duplicate_singleton');
select is((select revision from public.identity_dashboard_layouts where account_id = :a and surface = 'client_home'), 1,
  'T-321 the refused saves stored nothing');

-- None of the eight is a trainer-home widget.
select ok((select bool_and(private.dashboard_validate('trainer_home', tap.layout('trainer_home', tap.w(t, t, 'M'))) #>> '{error,code}' = 'wrong_surface')
  from unnest(array['nutrients_vs_targets', 'week_calories', 'repeat_recent', 'quick_energy', 'estimated_1rm', 'plate_shortcut',
    'exercise_reminders', 'recent_trainer_notes']) t), 'T-321 each of the eight is wrong_surface on trainer_home');

select * from finish();
rollback;
