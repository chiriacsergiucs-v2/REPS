-- identity_outline_surface (Task 915; ADR-055 point 5, ADR-031 points 3 and 4). `default_surface` accepts `outline`
-- and becomes `outline` where no admin ever changed it (no audit row for the key); its revision is bumped, so a write
-- based on the old value answers `stale_revision`. The function is redefined whole; only the value list changes.

alter table public.identity_app_settings drop constraint app_settings_check;
alter table public.identity_app_settings add constraint identity_app_settings_value_check check (
  (key = 'default_surface' and value in ('outline', 'glass', 'solid')) or
  (key = 'default_mode' and value in ('system', 'light', 'dark')) or
  (key = 'glass_allowed' and value in ('true', 'false'))
);

update public.identity_app_settings
  set value = 'outline', revision = revision + 1, updated_at = now()
  where key = 'default_surface'
    and value <> 'outline'
    and not exists (select 1 from private.app_settings_audit where key = 'default_surface');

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
    when 'default_surface' then p_value in ('outline', 'glass', 'solid')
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
