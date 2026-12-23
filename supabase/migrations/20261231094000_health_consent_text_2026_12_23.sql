-- Task 906: the withdrawal sentence of the consent text changed (journal reads are refused without consent), owner
-- approved 2026-12-23, so the server's current text version moves (D-494). Existing consents stay valid.
create or replace function private.health_consent_version() returns text language sql immutable set search_path = '' as $$
  select 'ro-2026-12-23'::text;
$$;
