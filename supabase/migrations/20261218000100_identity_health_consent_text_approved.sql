-- Health consent text approved by the owner (OA-13 consent texts, D-502; WP-065, G-144). The approved text differs from
-- the draft in its controller line (D-491 placeholder), so it is a new text version. Forward-only (QG-10): the version
-- function of 20261217000100_identity_health_consent.sql is replaced, nothing else changes. Consent records given to the
-- draft stay current: before the production release only synthetic accounts exist (D-491, D-601).
create or replace function private.health_consent_version() returns text language sql immutable
set search_path = '' as $$
  select 'ro-2026-12-15b'::text;
$$;
