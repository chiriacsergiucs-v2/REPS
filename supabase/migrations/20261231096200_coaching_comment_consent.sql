-- A workout comment cannot be written after the health consent is withdrawn (owner decision 2026-12-24; ADR-028, D-494,
-- F-069, F-003). `coaching_add_comment` and `coaching_edit_comment` answer `consent_required` through `private.op_begin`
-- without a current consent of the caller; nothing is stored, no receipt is written, and a receipt from before the
-- withdrawal still replays (BR-019). `coaching_set_comment_deleted` and every other coaching command are unchanged, so
-- an author can still delete a comment (Art. 17), and comment reads stay open (ADR-044).
--
-- The body is that of 20261231094800, plus the two comment commands. Forward-only (QG-10): body only.

create or replace function private.health_consent_subject(p_command text, p_input jsonb) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_client uuid; v_from date;
begin
  if p_command in ('coaching_add_comment', 'coaching_edit_comment') then
    return auth.uid();
  end if;
  if not (p_command like 'food\_%' or p_command like 'strength\_%' or p_command like 'transfer\_%') then
    return null;
  end if;
  if p_command in ('food_set_entry_deleted', 'food_set_water_deleted', 'strength_set_session_deleted',
                   'strength_set_reminder_deleted', 'strength_set_activity_deleted',
                   'strength_remove_schedule_override', 'food_set_favourite')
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
