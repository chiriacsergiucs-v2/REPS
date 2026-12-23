-- The health consent gate covers every transfer command (Task 907; ADR-044, owner decision 2026-12-23; F-003, QG-13).
-- `transfer_undo_import` and `transfer_set_activity_source_preference` wrote journal data without a current consent:
-- the list of gated commands named only the two imports. It now takes every `transfer_*` command, so a new one is gated
-- by its name as the food and strength commands are (ADR-028). The export reads do not call `op_begin` and stay open.
-- The rest of the body is as in 20261222060100_transfer_activities.sql with the exemption that
-- 20261231093300_strength_schedule_override_remove.sql added in place. Forward-only (QG-10).

create or replace function private.health_consent_subject(p_command text, p_input jsonb) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_client uuid; v_from date;
begin
  if not (p_command like 'food\_%' or p_command like 'strength\_%' or p_command like 'transfer\_%') then
    return null;
  end if;
  if p_command in ('food_set_entry_deleted', 'food_set_water_deleted', 'strength_set_session_deleted',
                   'strength_set_reminder_deleted', 'strength_set_activity_deleted',
                   'strength_remove_schedule_override')
     and (p_input->>'deleted')::boolean is true then
    return null;
  end if;
  if p_command = 'food_set_trainer_goal' then
    begin
      v_client := (p_input->>'clientId')::uuid;
      v_from := (p_input#>>'{input,effectiveFrom}')::date;
    exception when others then
      return null;   -- malformed input: the command's own validation answers
    end;
    if v_client is null or v_from is null or v_client = auth.uid()
       or not private.can_read(auth.uid(), v_client, 'nutrition', v_from) then
      return null;   -- not authorized: the command answers `denied` itself
    end if;
    return v_client;
  end if;
  return auth.uid();
end $$;
