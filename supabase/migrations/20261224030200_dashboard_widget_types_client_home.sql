-- Client-home widget types (Task 757; F-098 Customizable home dashboard, ADR-033, BR-050). Forward-only and additive:
-- the server registry rows of the two types the web app registers in `apps/web/src/app/dashboard/specs.ts`, so a
-- saved client-home layout validates the same on both sides (C-PL-06, C-ID-14). `tests/shared/dashboard-registry.test.ts`
-- checks that these rows equal the app's `WidgetSpec` data. Later widget tasks add their own rows the same way.
--
-- food_today: SCR-010's food section (F-017), M or L, removable, at most one.
-- workout_start: SCR-010's workout card (F-018) with start or continue, the last session and the unread trainer-note
-- link, M only, fixed (AC-F098-09), at most one.
insert into private.dashboard_widget_types (type, surface, sizes, removable, singleton, config_keys) values
  ('food_today', 'client_home', array['M', 'L'], true, true, '{}'),
  ('workout_start', 'client_home', array['M'], false, true, '{}');
