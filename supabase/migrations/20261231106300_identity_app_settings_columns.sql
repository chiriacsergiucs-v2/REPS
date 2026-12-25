-- identity_app_settings column grant (audit P2-19). Every signed-in account reads the settings, but `updated_by` is the
-- admin's account id and no client needs it: the table-wide SELECT grant becomes a column grant without it. The read
-- policy and the write path (public.admin_set_app_setting, security definer) are unchanged.
revoke select on public.identity_app_settings from authenticated;
grant select (key, value, revision, updated_at) on public.identity_app_settings to authenticated;
