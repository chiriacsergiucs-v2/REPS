-- Removes the size-bound guard lines that 20261231091800_typed_bounds.sql pasted three times (audit P3-25).
-- Behaviour does not change: a repeat of a guard that already returned can never run. It edits the live definitions,
-- not copies of the old bodies, so it cannot revert a later change to these functions. The other functions of that
-- file were replaced afterwards without the repeats. create or replace from pg_get_functiondef keeps the signature,
-- security mode, search_path and grants. Forward-only (QG-10).
do $$
declare
  v_oid oid;
begin
  for v_oid in
    select p.oid
      from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in (
       'strength_create_exercise', 'strength_rename_exercise', 'strength_create_location', 'strength_save_reminder',
       'strength_set_exercise_equipment', 'strength_set_location_equipment', 'consent_create_invitation',
       'coaching_publish_note', 'identity_update_display_name', 'food_save_routine_item')
  loop
    execute regexp_replace(pg_catalog.pg_get_functiondef(v_oid),
      '(\n *if [^\n]*"code":"too_(long|large|many)"[^\n]*end if;)\1+', '\1', 'g');
  end loop;
end $$;
