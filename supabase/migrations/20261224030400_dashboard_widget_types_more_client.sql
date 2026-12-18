-- Additional client-home widget types (Task 763; F-098 Customizable home dashboard, ADR-033, BR-050). Forward-only and
-- additive: the server registry rows of the types in `apps/web/src/app/dashboard/specs-more.ts`, so a saved client-home
-- layout holding them validates the same on both sides (C-PL-06, C-ID-14). `tests/shared/dashboard-registry.test.ts`
-- checks that these rows equal the app's `WidgetSpec` data. None is in the default layout; each is removable and at most
-- one per layout. estimated_1rm is the only one with config: its one key, exerciseId, holds an exercise id.
insert into private.dashboard_widget_types (type, surface, sizes, removable, singleton, config_keys) values
  ('nutrients_vs_targets', 'client_home', array['M', 'L'], true, true, '{}'),
  ('week_calories', 'client_home', array['M'], true, true, '{}'),
  ('repeat_recent', 'client_home', array['S', 'M'], true, true, '{}'),
  ('quick_energy', 'client_home', array['S'], true, true, '{}'),
  ('estimated_1rm', 'client_home', array['S', 'M'], true, true, array['exerciseId']),
  ('plate_shortcut', 'client_home', array['S'], true, true, '{}'),
  ('exercise_reminders', 'client_home', array['S', 'M'], true, true, '{}'),
  ('recent_trainer_notes', 'client_home', array['M'], true, true, '{}');
