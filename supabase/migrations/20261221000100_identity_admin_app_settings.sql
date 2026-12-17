-- identity_admin_app_settings (Task 694; ADR-031, Questions 157 to 163). An in-app admin role, deny by default, and one
-- table of app settings that every signed-in account reads and only an admin writes, through one idempotent command.
-- The admin role grants nothing on journals: no can_read, no journal policy and no journal function mentions it
-- (ADR-031 point 5). The user's own appearance choice stays on the device and is not stored here.
-- Objects: private.admins, private.is_admin, public.app_settings, private.app_settings_audit,
-- public.identity_is_admin, public.admin_set_app_setting.

-- Who is an admin. No API role reads or writes it; a row is added by the operator (a migration or an operator
-- statement), never by the app (ADR-031 point 1).
create table private.admins (
  account_id  uuid primary key references public.identity_profiles (id) on delete cascade,
  granted_at  timestamptz not null default now(),
  granted_by  uuid references public.identity_profiles (id) on delete set null
);
alter table private.admins enable row level security;          -- no policy: never readable by clients
revoke all on private.admins from public, anon, authenticated;

-- The one predicate (ADR-031 point 2): false for anonymous callers and for every account without a row.
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where account_id = auth.uid())
$$;

-- App settings (ADR-031 point 3): fixed keys, fixed values, a revision for the stale-write check (ADR-012).
create table public.app_settings (
  key         text primary key check (key in ('default_surface', 'default_mode', 'glass_allowed')),
  value       text not null,
  revision    integer not null default 1 check (revision >= 1),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.identity_profiles (id) on delete set null,
  check (
    (key = 'default_surface' and value in ('glass', 'solid')) or
    (key = 'default_mode' and value in ('system', 'light', 'dark')) or
    (key = 'glass_allowed' and value in ('true', 'false'))
  )
);
alter table public.app_settings enable row level security;
grant select on public.app_settings to authenticated;
create policy app_settings_read on public.app_settings for select to authenticated using (true);
insert into public.app_settings (key, value) values
  ('default_surface', 'glass'), ('default_mode', 'system'), ('glass_allowed', 'true');

-- Audit (ADR-031 point 6): who changed which key from what to what. No journal content, no personal data but the id.
create table private.app_settings_audit (
  id          bigint generated always as identity primary key,
  key         text not null,
  old_value   text not null,
  new_value   text not null,
  actor_id    uuid references public.identity_profiles (id) on delete set null,
  changed_at  timestamptz not null default now()
);
alter table private.app_settings_audit enable row level security;   -- no policy: never readable by clients
revoke all on private.app_settings_audit from public, anon, authenticated;

create function private.setting_json(s public.app_settings) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('key', s.key, 'value', s.value, 'revision', s.revision);
$$;

-- identity_is_admin: the caller's own status, so the client can show or hide the admin entry. The decision to allow a
-- write is never taken from this answer (ADR-009, QG-13).
create function public.identity_is_admin()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  return private.ok(jsonb_build_object('isAdmin', private.is_admin()));
end $$;

-- admin_set_app_setting: the only write path. A non-admin gets `denied` before any receipt is written. An unchanged
-- value answers the current setting without a new revision. A stale base revision returns the current setting.
create function public.admin_set_app_setting(p_operation_id uuid, p_key text, p_value text, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.app_settings; v_valid boolean; v_result jsonb;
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

  select * into cur from public.app_settings where key = p_key for update;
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
  update public.app_settings
    set value = p_value, revision = revision + 1, updated_at = now(), updated_by = auth.uid()
    where key = cur.key
    returning * into cur;
  v_result := private.ok(private.setting_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.identity_is_admin() to authenticated;
grant execute on function public.admin_set_app_setting(uuid, text, text, integer) to authenticated;
