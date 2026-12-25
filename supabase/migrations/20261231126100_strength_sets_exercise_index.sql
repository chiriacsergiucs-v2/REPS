-- Audit P6-03: the trainer-read policy strength_exercises_via_readable_set (20261211000100_trainer_read.sql) probes
-- strength_sets by exercise_id alone, and no index led with that column (strength_sets_client_exercise starts with
-- client_id).
create index strength_sets_exercise on public.strength_sets (exercise_id);
