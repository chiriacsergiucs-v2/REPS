-- identity_foundation (WP-024; F-001, F-004). First file of the forward-only series (ADR-019, data-model.md §6.3).
-- Source: docs/flow-04/data-model.md §4.1 and §4.8 (verified on PostgreSQL 16, docs/flow-04/sql-checks.sql).
-- Objects of the group left to the packages that own them (one group file per package, never edited once on main):
-- identity_update_display_name (WP-026, C-ID-06), delete_account (WP-083, T-227), platform_purge_receipts (OPEN-403),
-- platform_min_client_version (D-428).

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;          -- policies call private.can_read as the invoker
-- Only private.can_read is executable by API roles (granted in consent_core); every other private function runs only
-- from security definer commands, triggers or the operator (D-436). The revoke is global for the migration role: a
-- per-schema default cannot remove the global PUBLIC execute default.
alter default privileges revoke execute on functions from public;

-- The provider grants table privileges to API roles by default; Ritm grants reads explicitly instead (ADR-006).
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create table public.identity_profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null,
  display_name  text check (display_name is null or char_length(btrim(display_name)) >= 1),  -- upper bound OPEN-401
  created_at    timestamptz not null default now()
);
alter table public.identity_profiles enable row level security;

create table public.platform_operations (
  operation_id  uuid primary key,
  actor_id      uuid not null references public.identity_profiles (id) on delete cascade,
  command       text not null,
  payload_hash  bytea not null,
  result        jsonb,
  created_at    timestamptz not null default now()
);
alter table public.platform_operations enable row level security;   -- no policy: never readable by clients
create index platform_operations_created_at on public.platform_operations (created_at);  -- purge, OPEN-403

-- Idempotency (BR-019, C-PL-01). Returns null when the id is new (and claims it), otherwise the stored result or a
-- conflict. A second transaction with the same id blocks on the primary key until the first commits, then reads the
-- committed row, so overlapping retries give one record (AC-F004-02).
create function private.op_begin(p_operation_id uuid, p_command text, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_hash bytea := extensions.digest(p_input::text, 'sha256');   -- jsonb text form is canonical (sorted keys)
  r public.platform_operations;
begin
  insert into public.platform_operations (operation_id, actor_id, command, payload_hash)
  values (p_operation_id, auth.uid(), p_command, v_hash)
  on conflict (operation_id) do nothing;
  if found then return null; end if;
  select * into r from public.platform_operations where operation_id = p_operation_id;
  if r.actor_id <> auth.uid() or r.command <> p_command or r.payload_hash <> v_hash then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'operation_conflict'));
  end if;
  return r.result;
end $$;

create function private.op_finish(p_operation_id uuid, p_result jsonb)
returns jsonb language sql security definer set search_path = '' as $$
  update public.platform_operations set result = p_result where operation_id = p_operation_id returning p_result;
$$;

-- Result helpers (errors are values, ADR-012, D-403).
create function private.ok(p_value jsonb) returns jsonb language sql immutable set search_path = '' as
  $$ select jsonb_build_object('ok', true, 'value', p_value) $$;
create function private.err(p_kind text, p_detail jsonb default '{}'::jsonb) returns jsonb language sql immutable
  set search_path = '' as
  $$ select jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', p_kind) || p_detail) $$;

create function private.valid_zone(p_zone text) returns boolean language sql stable set search_path = '' as
  $$ select exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) $$;

-- Profile creation on sign-up (F-001). The account_created event is recorded by a measurement trigger on
-- identity_profiles (measurement_events), so identity calls no other domain (D-430).
create function private.on_auth_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.identity_profiles (id, email) values (new.id, new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.on_auth_user_created();

-- API surface (§4.8, D-438): applied once, here. Client roles never write tables directly; reads are granted per table.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- Profiles: own row only. Counterpart names come from a consent-owned view (D-430).
grant select on public.identity_profiles to authenticated;
create policy identity_profiles_self on public.identity_profiles
  for select to authenticated using (id = (select auth.uid()));
