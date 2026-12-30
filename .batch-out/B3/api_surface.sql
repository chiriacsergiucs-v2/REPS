-- Task 1032 (ADR-060): trainer food templates.
insert into tap.exposed_function values
  ('public.food_save_trainer_template(uuid,jsonb)'),
  ('public.food_delete_trainer_template(uuid,uuid)'),
  ('public.food_send_trainer_template(uuid,uuid,uuid)'),
  ('public.food_unsend_trainer_template(uuid,uuid,uuid)'),
  ('public.food_copy_trainer_template(uuid,jsonb)');
-- Task 502 (ADR-057): inquiries.
insert into tap.exposed_function values
  ('public.discovery_send_inquiry(uuid,uuid,text)'),
  ('public.discovery_decline_inquiry(uuid,uuid)');
