-- identity_solid_surface (Task 1048; ADR-062, ADR-031 points 3 and 4). `default_surface` becomes `solid` where no admin
-- ever changed it (no audit row for the key); its revision is bumped, so a write based on the old value answers
-- `stale_revision`. The allowed values are unchanged.

update public.identity_app_settings
  set value = 'solid', revision = revision + 1, updated_at = now()
  where key = 'default_surface'
    and value <> 'solid'
    and not exists (select 1 from private.app_settings_audit where key = 'default_surface');
