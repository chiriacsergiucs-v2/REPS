-- identity_app_settings_rename (Task 694 follow-up; fixes S3 sql on main). Two checks failed after 20261221000100:
--   T-017 (D-402): every exposed table names its owning domain by prefix; `app_settings` had none. It is renamed to
--   `identity_app_settings` (identity owns it, ADR-031). The migration 20261221000100 stays as applied (QG-10).
--   T-299: every foreign key to identity_profiles uses an identity column the export reads; `updated_by` and
--   `granted_by` were not read. private.export_account now reads both, so the setting an account last changed is in
--   its copy (LEG-11, Art. 15(3)). The function is redefined whole; only the column list changes.

alter table public.app_settings rename to identity_app_settings;
alter policy app_settings_read on public.identity_app_settings rename to identity_app_settings_read;
alter table public.identity_app_settings rename constraint app_settings_pkey to identity_app_settings_pkey;

-- The body names the table, so it is redefined (setting_json takes the row type, which follows the rename).
create or replace function public.admin_set_app_setting(p_operation_id uuid, p_key text, p_value text, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.identity_app_settings; v_valid boolean; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if not private.is_admin() then return private.err('denied'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'admin_set_app_setting', jsonb_build_object('key', p_key,
    'value', p_value, 'baseRevision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  select * into cur from public.identity_app_settings where key = p_key for update;
  if not found then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"key","code":"unknown_key"}'));
  end if;
  v_valid := case p_key
    when 'default_surface' then p_value in ('glass', 'solid')
    when 'default_mode' then p_value in ('system', 'light', 'dark')
    when 'glass_allowed' then p_value in ('true', 'false')
    else false end;
  if p_value is null or not v_valid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"value","code":"not_allowed"}'));
  end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.setting_json(cur))));
  end if;
  if cur.value = p_value then
    return private.op_finish(p_operation_id, private.ok(private.setting_json(cur)));
  end if;

  insert into private.app_settings_audit (key, old_value, new_value, actor_id)
  values (cur.key, cur.value, p_value, auth.uid());
  update public.identity_app_settings
    set value = p_value, revision = revision + 1, updated_at = now(), updated_by = auth.uid()
    where key = cur.key
    returning * into cur;
  v_result := private.ok(private.setting_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;


-- Full copy for an access request: as in 20261217000500, with `updated_by` and `granted_by` added to the columns read.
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
  return private.ok(jsonb_build_object('accountId', p_account, 'exportedAt', now(), 'tables', v_tables));
end $$;

grant execute on function public.admin_set_app_setting(uuid, text, text, integer) to authenticated;
grant execute on function private.export_account(uuid) to service_role;
