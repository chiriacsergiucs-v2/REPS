-- The catalogue's client-home widget types that had none (F-098 Customizable home dashboard, ADR-033, ADR-053, BR-050).
-- Forward-only and additive: the server registry rows of the types in `packages/shared/src/dashboard-specs-more.ts`, so a
-- saved client-home layout holding them validates the same on both sides (C-PL-06, C-ID-14).
insert into private.dashboard_widget_types (type, surface, sizes, removable, singleton, config_keys) values
  ('goals_summary', 'client_home', array['M', 'L'], true, true, '{}'),
  ('water_today', 'client_home', array['S', 'M'], true, true, '{}'),
  ('fasting', 'client_home', array['S', 'M'], true, true, '{}'),
  ('add_food', 'client_home', array['S'], true, true, '{}'),
  ('last_session', 'client_home', array['S', 'M'], true, true, '{}'),
  ('workout_calendar', 'client_home', array['M', 'L'], true, true, '{}'),
  ('personal_records', 'client_home', array['M'], true, true, '{}'),
  ('exercise_progress', 'client_home', array['L'], true, true, '{}'),
  ('trainer_note', 'client_home', array['S'], true, true, '{}');
