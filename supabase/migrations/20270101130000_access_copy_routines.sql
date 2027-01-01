-- The access copy (LEG-11, Art. 15(3)) with the account's own routines: `strength_routines` names its account only in
-- `owner_id` and `author_id`, which the identity-column rule of private.export_account does not match. The body profile
-- (`account_id`) and the routine lines (`client_id`) are already covered. The function is the definition of
-- 20261231950600 with only this rule added; the grant stays. Forward-only (QG-10).
do $$
declare v_old text; v_new text;
begin
  v_old := pg_catalog.pg_get_functiondef('private.export_account(uuid)'::pg_catalog.regprocedure);
  v_new := replace(v_old, 'or (c.relname = ''identity_profiles'' and a.attname = ''id''))',
    'or (c.relname = ''identity_profiles'' and a.attname = ''id'')
            or (c.relname = ''strength_routines'' and a.attname = ''owner_id''))');
  if v_new = v_old then raise exception 'export_account: identity-column rule not found'; end if;
  execute v_new;
end $$;
