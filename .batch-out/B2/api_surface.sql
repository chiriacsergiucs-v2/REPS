-- calorie targets and measurement range (Tasks 429, 437; ADR-059); one statement of its own so domain lists do not collide.
insert into tap.exposed_function values
  ('public.body_propose_calorie_target(uuid,jsonb)'),           -- C-BO-05
  ('public.body_accept_calorie_target(uuid,uuid,integer)'),     -- C-BO-06
  ('public.body_decline_calorie_target(uuid,uuid,integer)'),    -- C-BO-07
  ('public.body_measurements_between(date,date)'),              -- C-BO-08
  ('public.body_delete_all_calorie_targets(uuid)');             -- C-BO-09
