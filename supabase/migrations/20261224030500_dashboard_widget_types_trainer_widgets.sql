-- Trainer-home widget types (Task 762; F-098 Customizable home dashboard, ADR-033, BR-050). Forward-only and additive:
-- the server registry rows of the types in `apps/web/src/app/dashboard/specs-trainer.ts` besides my_clients (Task 761),
-- so a saved trainer-home layout holding them validates the same on both sides (C-PL-06, C-ID-14).
-- `tests/shared/dashboard-registry.test.ts` checks that these rows equal the app's `WidgetSpec` data. The five
-- pinned-client types hold one config key, relationshipId, which is an id and never a name or journal content
-- (AC-F098-12); they are not singletons, so a trainer can pin several clients.
insert into private.dashboard_widget_types (type, surface, sizes, removable, singleton, config_keys) values
  ('pending_invitations', 'trainer_home', array['S'], true, true, '{}'),
  ('weekly_tags', 'trainer_home', array['M', 'L'], true, true, '{}'),
  ('pinned_client', 'trainer_home', array['S'], true, false, array['relationshipId']),
  ('client_last_session', 'trainer_home', array['M'], true, false, array['relationshipId']),
  ('client_food_today', 'trainer_home', array['M', 'L'], true, false, array['relationshipId']),
  ('client_prep_note', 'trainer_home', array['S', 'M'], true, false, array['relationshipId']),
  ('client_goal', 'trainer_home', array['S'], true, false, array['relationshipId']);
