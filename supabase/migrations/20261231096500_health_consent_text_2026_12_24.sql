-- The withdrawal sentence of the consent text now says that a trainer who keeps access still reads what was shared
-- (ADR-044 point 4; owner decision 2026-12-24), so the server's current text version moves (ADR-028, D-494). Existing
-- consents stay valid: the gate does not read the version.
create or replace function private.health_consent_version() returns text language sql immutable set search_path = '' as $$
  select 'ro-2026-12-24'::text;
$$;
