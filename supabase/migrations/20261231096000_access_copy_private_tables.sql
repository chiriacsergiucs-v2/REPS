-- The operator's access copy (LEG-11, Art. 15(3)) also reads private.admins and private.app_settings_audit, which
-- name accounts. The function is redefined whole; only those two reads are added.

create or replace function private.export_account(p_account uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
begin
  if p_account is null or not exists (select 1 from public.identity_profiles where id = p_account) then
    return private.err('not_found');
  end if;
  for r in
    select c.relname as rel, string_agg(format('t.%I = $1', a.attname), ' or ' order by a.attnum) as cond
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where n.nspname = 'public' and c.relkind in ('r', 'p') and a.atttypid = 'pg_catalog.uuid'::pg_catalog.regtype
       and (a.attname in ('client_id', 'trainer_id', 'actor_id', 'account_id', 'changed_by', 'set_by', 'accepted_by', 'updated_by', 'granted_by')
            or (c.relname = 'identity_profiles' and a.attname = 'id'))
     group by c.relname
     order by c.relname
  loop
    execute format(
      'select coalesce(jsonb_agg(x.doc order by x.doc::text), ''[]''::jsonb) from '
      || '(select to_jsonb(t) - ''token_hash'' - ''code_hash'' - ''payload_hash'' as doc from public.%I t where %s) x',
      r.rel, r.cond)
      into v_rows using p_account;
    v_tables := v_tables || jsonb_build_object(r.rel, v_rows);
  end loop;
  -- The two private tables that name an account. A key is present only when it has rows.
  select jsonb_agg(to_jsonb(t) order by t.account_id) into v_rows
    from private.admins t where t.account_id = p_account or t.granted_by = p_account;
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('admins', v_rows); end if;
  select jsonb_agg(to_jsonb(t) order by t.id) into v_rows
    from private.app_settings_audit t where t.actor_id = p_account;
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('app_settings_audit', v_rows); end if;
  return private.ok(jsonb_build_object('accountId', p_account, 'exportedAt', now(), 'tables', v_tables));
end $$;

grant execute on function private.export_account(uuid) to service_role;
