-- measurement_evaluation (WP-075; F-013). Source: docs/flow-04/data-model.md §6.5 (operator view
-- `measurement_event_gaps`), §4.2 invariants, D-413, BR-044, reconciliation R-11, FLOW 09 RV2-005.
-- `private.record_event` (20261209000200) already inserts each event in a PL/pgSQL subtransaction: a failing event
-- insert leaves a warning with the event type only and no row, and the command commits. This view counts the business
-- rows whose event is missing, so a dropped event is counted, not inferred from logs ([B:724], FM-09).
-- Operator only: no grant to anon or authenticated (the service role reads it). It reads coaching, food and strength
-- tables, which is the one entry of the EN-8 allow-list (data-model.md §4.8, supabase/tests/rls_everywhere.sql).
-- data-model.md §6.3 places this group last in a release; it reads only tables that exist before it.

create view public.measurement_event_gaps as
  select 'note_published' as event_type, count(*) as rows_without_event
  from public.coaching_session_notes n
  where not exists (select 1 from public.measurement_events e
                    where e.event_type = 'note_published' and e.note_id = n.id)
  union all
  select 'food_entry_created', count(*) from public.food_entries f
  where not exists (select 1 from public.measurement_events e
                    where e.event_type = 'food_entry_created' and e.entry_id = f.id)
  union all
  select 'workout_session_confirmed', count(*) from public.strength_sessions s
  where s.source = 'logged' and not exists (select 1 from public.measurement_events e
                    where e.event_type = 'workout_session_confirmed' and e.session_id = s.id);
revoke all on public.measurement_event_gaps from public, anon, authenticated;
