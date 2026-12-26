-- Circle, invitation and feeding event commands (Task 389, Epic 173; ADR-010 idempotent commands, ADR-012 errors are
-- values). Only the guardian of a circle's subject invites. An invitation is a single-use 128-bit code that the invited
-- person accepts, so no membership is created without them; it expires after seven days, as a trainer invitation does
-- (D-462). Child data: no event is recorded in the pilot event log. Legal items 30, 36 and 38 are open. Forward-only.

create table public.consent_circle_invitations (
  id           uuid primary key default gen_random_uuid(),
  circle_id    uuid not null references public.consent_circles (id) on delete cascade,
  account_id   uuid not null references public.identity_profiles (id) on delete cascade,  -- the inviter
  role         text not null check (char_length(btrim(role)) >= 1 and char_length(role) <= 64),
  permissions  jsonb not null,  -- [{category, canWrite}], validated by consent_invite_member
  code_hash    bytea not null unique,
  expires_at   timestamptz not null,
  accepted_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index consent_circle_invitations_circle on public.consent_circle_invitations (circle_id);
create index consent_circle_invitations_inviter on public.consent_circle_invitations (account_id);
-- No client grant and no policy: only the definer commands read or write it.
alter table public.consent_circle_invitations enable row level security;

-- A membership's handle for the guardian's commands: no account id leaves the database.
alter table public.consent_circle_members add column member_id uuid not null default gen_random_uuid() unique;

-- `recorded_role` is the recorder's role at the time of recording, so a reader sees who recorded an entry without
-- reading other memberships.
create table public.consent_circle_events (
  id                  uuid primary key default gen_random_uuid(),
  subject_profile_id  uuid not null references public.identity_dependent_profiles (id) on delete cascade,
  kind                text not null check (kind in ('feeding', 'nappy')),
  occurred_at         timestamptz not null,
  -- Recorded by; null once that account is deleted. The event stays: it belongs to the guardian's child.
  actor_id            uuid references public.identity_profiles (id) on delete set null,
  recorded_role       text not null,
  revision            integer not null default 1,
  created_at          timestamptz not null default now()
);
create index consent_circle_events_subject on public.consent_circle_events (subject_profile_id, occurred_at desc);
create index consent_circle_events_actor on public.consent_circle_events (actor_id);
alter table public.consent_circle_events enable row level security;
grant select on public.consent_circle_events to authenticated;
create policy consent_circle_events_read on public.consent_circle_events
  for select to authenticated using (private.can_read((select auth.uid()), subject_profile_id, kind, null));

-- The double-entry window is an owner value that is not decided [VERIFY]: null refuses nothing. The migration that sets
-- it replaces this function.
create function private.circle_double_entry_window() returns interval
language sql immutable set search_path = '' as $$ select null::interval $$;
revoke execute on function private.circle_double_entry_window() from public, anon, authenticated;

-- The creator is the guardian and a member who reads and writes both event kinds.
create function public.consent_create_circle(p_operation_id uuid, p_role text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_role text; v_profile uuid; v_circle uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_create_circle', jsonb_build_object('role', p_role));
  if v_prior is not null then return v_prior; end if;

  v_role := btrim(normalize(coalesce(p_role, ''), NFC));
  if char_length(v_role) not between 1 and 64 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"role","code":"invalid"}'));
  end if;
  insert into public.identity_dependent_profiles (account_id) values (auth.uid()) returning id into v_profile;
  insert into public.consent_circles (subject_profile_id) values (v_profile) returning id into v_circle;
  insert into public.consent_circle_members (circle_id, account_id, role) values (v_circle, auth.uid(), v_role);
  insert into public.consent_circle_permissions (circle_id, account_id, category, can_write)
  values (v_circle, auth.uid(), 'feeding', true), (v_circle, auth.uid(), 'nappy', true);
  return private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('circleId', v_circle, 'profileId', v_profile)));
end $$;

-- p_permissions = [{ category: 'feeding' | 'nappy', canWrite: boolean }], each category at most once. The code is
-- answered once; a replay answers `secretsWithheld`.
create function public.consent_invite_member(p_operation_id uuid, p_circle_id uuid, p_role text, p_permissions jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_role text; v_id uuid; v_code text; v_item jsonb; v_seen text[] := '{}';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_invite_member',
    jsonb_build_object('circle_id', p_circle_id, 'role', p_role, 'permissions', p_permissions));
  if v_prior is not null then return v_prior; end if;

  if not exists (select 1 from public.consent_circles c
                   join public.identity_dependent_profiles d on d.id = c.subject_profile_id
                  where c.id = p_circle_id and d.account_id = auth.uid()) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  v_role := btrim(normalize(coalesce(p_role, ''), NFC));
  if char_length(v_role) not between 1 and 64 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"role","code":"invalid"}'));
  end if;
  if jsonb_typeof(p_permissions) is distinct from 'array' or jsonb_array_length(p_permissions) not between 1 and 2 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"permissions","code":"invalid"}'));
  end if;
  for v_item in select value from jsonb_array_elements(p_permissions) loop
    if jsonb_typeof(v_item) is distinct from 'object'
       or coalesce(v_item->>'category', '') not in ('feeding', 'nappy')
       or jsonb_typeof(v_item->'canWrite') is distinct from 'boolean'
       or (v_item->>'category') = any (v_seen) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"permissions","code":"invalid"}'));
    end if;
    v_seen := v_seen || (v_item->>'category');
  end loop;

  v_code := encode(extensions.gen_random_bytes(16), 'hex');
  insert into public.consent_circle_invitations (circle_id, account_id, role, permissions, code_hash, expires_at)
  values (p_circle_id, auth.uid(), v_role, p_permissions, extensions.digest(v_code, 'sha256'),
          now() + interval '7 days')
  returning id into v_id;
  perform private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('invitationId', v_id, 'secretsWithheld', true)));
  return private.ok(jsonb_build_object('invitationId', v_id, 'code', v_code));
end $$;

create function public.consent_accept_circle_invitation(p_operation_id uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_code text; i public.consent_circle_invitations;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_code := lower(btrim(coalesce(p_code, '')));
  v_prior := private.op_begin(p_operation_id, 'consent_accept_circle_invitation', jsonb_build_object('code', v_code));
  if v_prior is not null then return v_prior; end if;

  select * into i from public.consent_circle_invitations
   where code_hash = extensions.digest(v_code, 'sha256') for update;
  if not found or i.accepted_at is not null then
    return private.op_finish(p_operation_id, private.err('invitation_invalid'));
  end if;
  if i.expires_at <= now() then return private.op_finish(p_operation_id, private.err('invitation_expired')); end if;
  insert into public.consent_circle_members (circle_id, account_id, role)
  values (i.circle_id, auth.uid(), i.role) on conflict do nothing;
  if not found then return private.op_finish(p_operation_id, private.err('already_connected')); end if;
  insert into public.consent_circle_permissions (circle_id, account_id, category, can_write)
  select i.circle_id, auth.uid(), x.category, x."canWrite"
    from jsonb_to_recordset(i.permissions) as x(category text, "canWrite" boolean);
  update public.consent_circle_invitations set accepted_at = now() where id = i.id;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('circleId', i.circle_id)));
end $$;

-- A circle that the caller may not write answers as a missing one. The circle row is locked, so two caregivers saving
-- at once meet the double-entry check one after the other.
create function public.feeding_log_event(p_operation_id uuid, p_circle_id uuid, p_kind text,
  p_occurred_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_subject uuid; v_role text; v_id uuid; v_window interval;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'feeding_log_event',
    jsonb_build_object('circle_id', p_circle_id, 'kind', p_kind, 'occurred_at', p_occurred_at));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_kind, '') not in ('feeding', 'nappy') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"kind","code":"invalid"}'));
  end if;
  if p_occurred_at is null or not isfinite(p_occurred_at) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"occurredAt","code":"required"}'));
  end if;
  select subject_profile_id into v_subject from public.consent_circles where id = p_circle_id for update;
  if v_subject is null or not private.can_write(auth.uid(), v_subject, p_kind, null) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  select role into v_role from public.consent_circle_members
   where circle_id = p_circle_id and account_id = auth.uid();
  v_window := private.circle_double_entry_window();
  if v_window is not null and exists (
       select 1 from public.consent_circle_events e
        where e.subject_profile_id = v_subject and e.kind = p_kind
          and e.occurred_at > p_occurred_at - v_window and e.occurred_at < p_occurred_at + v_window) then
    return private.op_finish(p_operation_id, private.err('double_entry'));
  end if;
  insert into public.consent_circle_events (subject_profile_id, kind, occurred_at, actor_id, recorded_role)
  values (v_subject, p_kind, p_occurred_at, auth.uid(), v_role) returning id into v_id;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('eventId', v_id, 'revision', 1)));
end $$;

-- Members (not the guardian) and open invitations of a circle, for its guardian only.
create function public.consent_circle_roster(p_circle_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_members jsonb; v_invitations jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if not exists (select 1 from public.consent_circles c
                   join public.identity_dependent_profiles d on d.id = c.subject_profile_id
                  where c.id = p_circle_id and d.account_id = auth.uid()) then
    return private.err('not_found');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('memberId', m.member_id, 'role', m.role)
      order by m.created_at, m.member_id), '[]'::jsonb) into v_members
    from public.consent_circle_members m where m.circle_id = p_circle_id and m.account_id <> auth.uid();
  select coalesce(jsonb_agg(jsonb_build_object('invitationId', i.id, 'role', i.role)
      order by i.created_at, i.id), '[]'::jsonb) into v_invitations
    from public.consent_circle_invitations i
   where i.circle_id = p_circle_id and i.accepted_at is null and i.expires_at > now();
  return private.ok(jsonb_build_object('members', v_members, 'invitations', v_invitations));
end $$;

-- The guardian ends a membership; its permissions cascade. The guardian's own membership is not removable.
create function public.consent_remove_circle_member(p_operation_id uuid, p_circle_id uuid, p_member_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_remove_circle_member',
    jsonb_build_object('circle_id', p_circle_id, 'member_id', p_member_id));
  if v_prior is not null then return v_prior; end if;
  delete from public.consent_circle_members m
   using public.consent_circles c, public.identity_dependent_profiles d
   where m.circle_id = p_circle_id and m.member_id = p_member_id and m.account_id <> auth.uid()
     and c.id = m.circle_id and d.id = c.subject_profile_id and d.account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

create function public.consent_cancel_circle_invitation(p_operation_id uuid, p_invitation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_cancel_circle_invitation',
    jsonb_build_object('invitation_id', p_invitation_id));
  if v_prior is not null then return v_prior; end if;
  delete from public.consent_circle_invitations i
   using public.consent_circles c, public.identity_dependent_profiles d
   where i.id = p_invitation_id and i.accepted_at is null
     and c.id = i.circle_id and d.id = c.subject_profile_id and d.account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

-- A member leaves. The guardian cannot: the circle would have no one to manage it.
create function public.consent_leave_circle(p_operation_id uuid, p_circle_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_leave_circle', jsonb_build_object('circle_id', p_circle_id));
  if v_prior is not null then return v_prior; end if;
  if exists (select 1 from public.consent_circles c
               join public.identity_dependent_profiles d on d.id = c.subject_profile_id
              where c.id = p_circle_id and d.account_id = auth.uid()) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"member","code":"guardian"}'));
  end if;
  delete from public.consent_circle_members where circle_id = p_circle_id and account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

-- The operator's access copy (LEG-11): the guardian also receives the events others recorded for their dependents. The
-- other columns are reached by the generic loop (`actor_id`, `account_id`). Redefined whole; only that read is added.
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
  -- consent_circles has no identity column, so the loop above does not reach it (Task 387): a circle is the account's
  -- when the account is a member of it or is the guardian of its subject. A key is present only when it has rows.
  select jsonb_agg(to_jsonb(c) order by c.id) into v_rows
    from public.consent_circles c
   where exists (select 1 from public.consent_circle_members m where m.circle_id = c.id and m.account_id = p_account)
      or exists (select 1 from public.identity_dependent_profiles d
                  where d.id = c.subject_profile_id and d.account_id = p_account);
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('consent_circles', v_rows); end if;
  select jsonb_agg(to_jsonb(e) order by e.id) into v_rows
    from public.consent_circle_events e
   where e.actor_id = p_account
      or exists (select 1 from public.identity_dependent_profiles d
                  where d.id = e.subject_profile_id and d.account_id = p_account);
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('consent_circle_events', v_rows); end if;
  -- The two private tables that name an account. A key is present only when it has rows.
  select jsonb_agg(to_jsonb(t) order by t.account_id) into v_rows
    from private.admins t where t.account_id = p_account or t.granted_by = p_account;
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('admins', v_rows); end if;
  select jsonb_agg(to_jsonb(t) order by t.id) into v_rows
    from private.app_settings_audit t where t.actor_id = p_account;
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('app_settings_audit', v_rows); end if;
  return private.ok(jsonb_build_object('accountId', p_account, 'exportedAt', now(), 'tables', v_tables));
end $$;

grant execute on function private.export_account(uuid) to service_role;

-- Exposed functions of this file (§4.8, D-438): last statements of the file.
grant execute on function public.consent_create_circle(uuid, text) to authenticated;
grant execute on function public.consent_invite_member(uuid, uuid, text, jsonb) to authenticated;
grant execute on function public.consent_accept_circle_invitation(uuid, text) to authenticated;
grant execute on function public.feeding_log_event(uuid, uuid, text, timestamptz) to authenticated;
grant execute on function public.consent_circle_roster(uuid) to authenticated;
grant execute on function public.consent_remove_circle_member(uuid, uuid, uuid) to authenticated;
grant execute on function public.consent_cancel_circle_invitation(uuid, uuid) to authenticated;
grant execute on function public.consent_leave_circle(uuid, uuid) to authenticated;
