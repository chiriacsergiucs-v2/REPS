-- Trainer-home widget types (Task 761; F-098 Customizable home dashboard, ADR-033, BR-050). Forward-only and additive:
-- the server registry row of the type the web app registers for SCR-069 in `apps/web/src/app/dashboard/specs.ts`, so a
-- saved trainer-home layout validates the same on both sides (C-PL-06, C-ID-14). `tests/shared/dashboard-registry.test.ts`
-- checks that these rows equal the app's `WidgetSpec` data. Task 762 adds the other trainer widgets the same way.
--
-- my_clients: the accepted clients of the account as rows that open SCR-042 (F-090), L or M, removable, at most one.
insert into private.dashboard_widget_types (type, surface, sizes, removable, singleton, config_keys) values
  ('my_clients', 'trainer_home', array['L', 'M'], true, true, '{}');
