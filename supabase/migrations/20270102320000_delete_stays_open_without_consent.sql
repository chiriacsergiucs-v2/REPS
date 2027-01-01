-- Erasing one's own data stays open after the health consent is withdrawn (ADR-028). 20270102100000 rewrote
-- private.health_consent_subject from an older body and dropped the two routine deletes; the new place and checklist
-- deletes were never listed. The live definitions are edited, not copied, and every anchor is checked. Forward-only.

do $$
declare
  v_oid oid := 'private.health_consent_subject(text, jsonb)'::regprocedure;
  v_old text := pg_catalog.pg_get_functiondef(v_oid);
  v_new text := replace(v_old, '''food_delete_personal_food'') then', '''food_delete_personal_food'',
                   ''strength_delete_routine'', ''strength_delete_all_routines'', ''strength_delete_location'',
                   ''food_delete_plan_day_item'') then');
begin
  if v_new = v_old then raise exception 'health_consent_subject: delete list not found'; end if;
  execute v_new;
end $$;

-- Without consent a stale delete answers the revision alone, never the stored row.
do $$
declare
  v_consent constant text := 'exists (select 1 from public.identity_health_consents h
        where h.account_id = auth.uid() and h.withdrawn_at is null)';
  v_oid oid;
  v_old text;
  v_new text;
begin
  v_oid := 'public.food_delete_plan_day_item(uuid, jsonb)'::regprocedure;
  v_old := pg_catalog.pg_get_functiondef(v_oid);
  v_new := replace(v_old, '''currentRevision'', cur.revision, ''current'', private.plan_day_item_json(cur))',
    '''currentRevision'', cur.revision) || case when ' || v_consent
    || ' then jsonb_build_object(''current'', private.plan_day_item_json(cur)) else ''{}''::jsonb end');
  if v_new = v_old then raise exception 'food_delete_plan_day_item: stale answer not found'; end if;
  execute v_new;

  v_oid := 'public.strength_delete_location(uuid, uuid, integer)'::regprocedure;
  v_old := pg_catalog.pg_get_functiondef(v_oid);
  v_new := replace(v_old, '''currentRevision'', l.revision,
      ''current'', private.strength_location_json(l) || jsonb_build_object(''equipmentTags'', to_jsonb(l.equipment_tags)))',
    '''currentRevision'', l.revision) || case when ' || v_consent || ' then jsonb_build_object(''current'',
      private.strength_location_json(l) || jsonb_build_object(''equipmentTags'', to_jsonb(l.equipment_tags)))
      else ''{}''::jsonb end');
  if v_new = v_old then raise exception 'strength_delete_location: stale answer not found'; end if;
  execute v_new;

  -- Two renames to one name at once: the loser gets the typed duplicate, not a raised unique_violation (ADR-012).
  v_oid := 'public.strength_rename_location(uuid, uuid, integer, text)'::regprocedure;
  v_old := pg_catalog.pg_get_functiondef(v_oid);
  v_new := replace(v_old, 'update public.strength_locations set name = v_name, name_key = v_key, revision = revision + 1
   where id = l.id returning * into l;', 'begin
    update public.strength_locations set name = v_name, name_key = v_key, revision = revision + 1
     where id = l.id returning * into l;
  exception when unique_violation then
    return private.op_finish(p_operation_id, private.err(''invalid'', ''{"field":"name","code":"duplicate"}''));
  end;');
  if v_new = v_old then raise exception 'strength_rename_location: update not found'; end if;
  execute v_new;
end $$;
