-- WS-02. The operator binds a verified subject separately in each environment.
create schema workspace_private;
revoke all on schema workspace_private from public, anon, authenticated, service_role;

create role workspace_executor nologin noinherit;
grant usage on schema workspace_private to workspace_executor;

create table workspace_private.owner_binding (
  singleton boolean primary key default true check (singleton),
  subject uuid not null references auth.users (id) on delete cascade,
  revoked_at timestamptz
);
alter table workspace_private.owner_binding enable row level security;
revoke all on workspace_private.owner_binding from public, anon, authenticated, service_role;
grant select on workspace_private.owner_binding to workspace_executor;

create policy workspace_executor_reads_binding
  on workspace_private.owner_binding for select to workspace_executor
  using (true);

-- Future operation-specific wrappers run as workspace_executor and call this guard
-- in the same transaction. The function is outside the exposed API schemas.
create function workspace_private.require_owner()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  -- PostgREST sets these transaction-local claims after verifying the token.
  -- Keep the subject resolution aligned with Supabase auth.uid().
  caller_subject uuid := coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid;
begin
  if not exists (
    select 1
    from workspace_private.owner_binding
    where subject = caller_subject and revoked_at is null
  ) then
    raise exception using errcode = '42501', message = 'Workspace access denied';
  end if;
end;
$$;
revoke all on function workspace_private.require_owner() from public, anon, authenticated, service_role;
grant execute on function workspace_private.require_owner() to workspace_executor;
