-- transfer_export (WP-061; F-060). Source: docs/flow-04/data-model.md §4.7 (transfer_export_workouts), BR-037, D-418.
-- The caller's own live sessions only: there is no client id parameter, so another account's data cannot be named and
-- a trainer gets only their own (empty) workouts (AC-F060-03, FLOW 09 RV2-025). One row per set; no notes, comments,
-- food, reminders, timers or equipment (AC-F060-02). Loads keep their original string form and unit (BR-015). The CSV
-- text is built on the device (formatExportCsv, OPEN-312 provisional format). Each call is one export (one event).

create function public.transfer_export_workouts()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_rows jsonb; v_count integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('sessionId', s.id, 'workoutDate', s.session_date,
           'exercise', e.name, 'setOrder', t.position, 'load', t.load_value::text, 'unit', t.load_unit,
           'reps', t.reps) order by s.session_date, s.confirmed_at, s.id, t.position), '[]'::jsonb),
         count(*)::integer
    into v_rows, v_count
    from public.strength_sessions s
    join public.strength_sets t on t.session_id = s.id
    join public.strength_exercises e on e.id = t.exercise_id
   where s.client_id = auth.uid() and s.deleted_at is null;
  if v_count > 0 then
    perform private.record_event('export_downloaded', jsonb_build_object('actor_id', auth.uid(),
      'client_id', auth.uid()), jsonb_build_object('row_count', v_count));
  end if;
  return private.ok(jsonb_build_object('rows', v_rows));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.transfer_export_workouts() to authenticated;
