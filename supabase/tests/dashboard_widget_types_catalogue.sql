-- The nine catalogue widget types (Task 912; F-098, BR-050), migration 20261231140000: identity_set_dashboard_layout
-- accepts each on client_home. T-320, T-321. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(4);

select tap.new_account('e9120000-0000-4000-8000-0000000000a1', 'widgets-912@example.test');
create temp table w (id text, size text) on commit drop;
insert into w values ('goals_summary', 'M'), ('water_today', 'S'), ('fasting', 'S'), ('add_food', 'S'),
  ('last_session', 'S'), ('workout_calendar', 'M'), ('personal_records', 'M'), ('exercise_progress', 'L'),
  ('trainer_note', 'S');
create function tap.layout(p_widgets jsonb) returns jsonb language sql as $$
  select jsonb_build_object('version', 1, 'surface', 'client_home', 'widgets',
    jsonb_build_array(jsonb_build_object('id', 'workout_start', 'type', 'workout_start', 'size', 'M', 'config', '{}'::jsonb))
    || p_widgets) $$;

select is((select count(*) from private.dashboard_widget_types t join w on w.id = t.type
  where t.surface = 'client_home' and t.removable and t.singleton and w.size = any (t.sizes)), 9::bigint,
  'the nine registry rows exist');
select is(tap.as_role('authenticated', 'e9120000-0000-4000-8000-0000000000a1', format(
    'select public.identity_set_dashboard_layout(gen_random_uuid(), ''client_home'', %L::jsonb, null)',
    tap.layout((select jsonb_agg(jsonb_build_object('id', id, 'type', id, 'size', size, 'config', '{}'::jsonb)) from w))))
  #>> '{value,value,revision}', '1', 'a layout with all nine is accepted');
select is((select jsonb_array_length(layout -> 'widgets') from public.identity_dashboard_layouts
  where account_id = 'e9120000-0000-4000-8000-0000000000a1'), 10, 'all are stored');
select is(private.dashboard_validate('trainer_home', '{"version": 1, "surface": "trainer_home", "widgets":
  [{"id": "g", "type": "goals_summary", "size": "M", "config": {}}]}'::jsonb) #>> '{error,code}',
  'wrong_surface', 'they are not trainer widgets');

select * from finish();
rollback;
