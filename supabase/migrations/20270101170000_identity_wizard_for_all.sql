-- The setup wizard replaces the first-run walkthrough, and the owner wants every account to pass it once (2027-01-01),
-- by filling it in or by skipping it. The marks set by the walkthrough and by its backfill (20261231162000) are
-- cleared, so each existing account gets the wizard on its next app open. The wizard overwrites nothing that exists.
update public.identity_profiles set onboarding_seen_at = null where onboarding_seen_at is not null;

-- The person's own journal export (ADR-044) leaves out the lines of a soft-deleted routine. The live definition is
-- edited, not copied.
do $$
declare
  v_old text := pg_catalog.pg_get_functiondef('public.transfer_export_journal()'::regprocedure);
  v_new text;
begin
  v_new := replace(v_old, 'if r.rel = ''strength_sets'' then',
    'if r.rel = ''strength_routine_lines'' then
      v_where := v_where || '' and exists (select 1 from public.strength_routines s ''
        || ''where s.id = t.routine_id and s.deleted_at is null)'';
    elsif r.rel = ''strength_sets'' then');
  if v_new = v_old then raise exception 'transfer_export_journal: strength_sets branch not found'; end if;
  execute v_new;
end $$;
