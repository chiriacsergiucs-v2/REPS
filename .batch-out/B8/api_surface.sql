-- add to the authenticated exposed-function list of supabase/tests/api_surface.sql
  ('public.discovery_set_search_terms(uuid,text,text,integer)'), -- Task 500
  ('public.discovery_search_trainers(text,text)'), -- Task 500
  ('public.discovery_accept_invitation(uuid,uuid,boolean,boolean)'), -- Task 504
