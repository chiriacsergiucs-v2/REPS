-- discovery_inquiries (Task 502, PT-1040; F-078 Inquiries with accept or decline, PF-134). Sources: ADR-057 (revised
-- 2026-12-30), ADR-009 (authorization in the database), ADR-010 (operation ids), ADR-012 (errors are values), owner
-- answer to Question 890. Forward-only and additive (QG-10). Accepting is a later task.
--
-- Only the inquirer (`account_id`, the identity column the access copy reads) and the trainer read an inquiry, through
-- the view `discovery_my_inquiries`; no role reads or writes the table directly and `anon` has no grant. The view holds
-- no account id: the published view hides the trainer's, and an inquiry must not reveal it (ADR-057). The message is in the row and nowhere else: no receipt and no log
-- holds it (QG-05). An inquiry creates no relationship and no grant. Deleting either account deletes it.

create table public.discovery_inquiries (
  id         uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.identity_profiles (id) on delete cascade,   -- the inquirer
  trainer_id uuid not null references public.identity_profiles (id) on delete cascade,
  message    text not null check (char_length(message) between 1 and 2000),
  status     text not null default 'sent' check (status in ('sent', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  check (account_id <> trainer_id)
);
create index discovery_inquiries_account on public.discovery_inquiries (account_id);
create index discovery_inquiries_trainer on public.discovery_inquiries (trainer_id);

alter table public.discovery_inquiries enable row level security;

-- It runs with its owner's rights, like discovery_published_profiles. `sent` is true for the inquirer and false for the
-- trainer; `profile_id` is the public handle of the profile the inquiry was sent to.
create view public.discovery_my_inquiries with (security_barrier = true) as
  select q.id, p.profile_id, q.account_id = (select auth.uid()) as sent, q.message, q.status, q.created_at,
    q.updated_at
  from public.discovery_inquiries q
  left join public.discovery_trainer_profiles p on p.account_id = q.trainer_id
  where (select auth.uid()) in (q.account_id, q.trainer_id);
grant select on public.discovery_my_inquiries to authenticated;

-- sendInquiry: to a published profile, named by its public handle. An absent, unpublished, own or blocked profile
-- answers `not_found`. The same operation id answers the first result and stores one inquiry.
create function public.discovery_send_inquiry(p_operation_id uuid, p_profile_id uuid, p_message text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_trainer uuid; q public.discovery_inquiries;
  v_message text := btrim(p_message, E' \t\r\n');
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_send_inquiry',
    jsonb_build_object('profileId', p_profile_id, 'message', p_message));
  if v_prior is not null then return v_prior; end if;
  if v_message is null or v_message = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"message","code":"required"}'));
  end if;
  if char_length(v_message) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"message","code":"too_long"}'));
  end if;
  select p.account_id into v_trainer from public.discovery_trainer_profiles p
   where p.profile_id = p_profile_id and p.published for share;
  if v_trainer is null or v_trainer = auth.uid() then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  -- A block in either direction answers as an absent profile, so it is not revealed (as social_request_friend).
  if exists (select 1 from public.social_blocks k
              join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
              where k.account_id = auth.uid() and o.account_id = v_trainer) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  insert into public.discovery_inquiries (account_id, trainer_id, message)
  values (auth.uid(), v_trainer, v_message)
  returning * into q;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('inquiryId', q.id, 'status', q.status)));
end $$;

-- declineInquiry: the trainer the inquiry was sent to. Anyone else, the inquirer too, is answered `not_found`, as for an
-- inquiry that does not exist. Declining a declined inquiry changes nothing.
create function public.discovery_decline_inquiry(p_operation_id uuid, p_inquiry_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; q public.discovery_inquiries;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_decline_inquiry',
    jsonb_build_object('inquiryId', p_inquiry_id));
  if v_prior is not null then return v_prior; end if;
  select * into q from public.discovery_inquiries where id = p_inquiry_id and trainer_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if q.status = 'sent' then
    update public.discovery_inquiries set status = 'declined', updated_at = now() where id = q.id returning * into q;
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('inquiryId', q.id, 'status', q.status)));
end $$;

-- The access copy without the other party's account id. Redefined whole from 20261231210100_access_copy_without_blocks.sql;
-- only the inquiry step is new.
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
      r.rel, case when r.rel = 'social_blocks' then '(' || r.cond || ') and t.blocker' else r.cond end)
      into v_rows using p_account;
    v_tables := v_tables || jsonb_build_object(r.rel, v_rows);
  end loop;
  -- An inquiry names two accounts, and the published profile hides the trainer's (ADR-057): each party gets their own id
  -- only. The inquirer also gets the profile's public handle.
  select jsonb_agg(case when x->>'account_id' = p_account::text
                        then x - 'trainer_id' || jsonb_build_object('profile_id', p.profile_id)
                        else x - 'account_id' end order by x->>'id') into v_rows
    from jsonb_array_elements(v_tables->'discovery_inquiries') x
    left join public.discovery_trainer_profiles p on p.account_id = (x->>'trainer_id')::uuid;
  v_tables := v_tables || jsonb_build_object('discovery_inquiries', coalesce(v_rows, '[]'::jsonb));
  -- consent_circles has no identity column, so the loop above does not reach it (Task 387): a circle is the account's
  -- when the account is a member of it or is the guardian of its subject. A key is present only when it has rows.
  select jsonb_agg(to_jsonb(c) order by c.id) into v_rows
    from public.consent_circles c
   where exists (select 1 from public.consent_circle_members m where m.circle_id = c.id and m.account_id = p_account)
      or exists (select 1 from public.identity_dependent_profiles d
                  where d.id = c.subject_profile_id and d.account_id = p_account);
  if v_rows is not null then v_tables := v_tables || jsonb_build_object('consent_circles', v_rows); end if;
  -- Own dependent's events: no account id of another caregiver. Events recorded in other circles hold only the own id.
  select jsonb_agg(case when d.id is null then to_jsonb(e)
                        else to_jsonb(e) - 'actor_id'
                          || jsonb_build_object('recordedByMe', e.actor_id is not distinct from p_account)
                   end order by e.id) into v_rows
    from public.consent_circle_events e
    left join public.identity_dependent_profiles d on d.id = e.subject_profile_id and d.account_id = p_account
   where e.actor_id = p_account or d.id is not null;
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

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.discovery_send_inquiry(uuid, uuid, text) to authenticated;
grant execute on function public.discovery_decline_inquiry(uuid, uuid) to authenticated;
