-- Water and workout reminders (setup wizard, goal setup-wizard-2027-01-01): two more kinds of the notification
-- preference (migration 20261231092000). As for the meal reminder, nothing is sent: a stored row is an opt-in only
-- (ADR-040 point 5). Forward-only (QG-10): the live function is edited, not copied.

alter table public.identity_notification_preferences
  drop constraint identity_notification_preferences_kind_check,
  add constraint identity_notification_preferences_kind_check
    check (kind in ('meal_reminder', 'water_reminder', 'workout_reminder', 'coaching_digest'));

do $$
declare
  v_oid oid := 'public.identity_save_notification_preference(uuid, jsonb)'::regprocedure;
  v_old text := pg_catalog.pg_get_functiondef(v_oid);
  v_new text := replace(v_old, '(''meal_reminder'', ''coaching_digest'')',
    '(''meal_reminder'', ''water_reminder'', ''workout_reminder'', ''coaching_digest'')');
begin
  if v_new = v_old then raise exception 'identity_save_notification_preference: kind list not found'; end if;
  execute v_new;
end $$;
