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

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.discovery_send_inquiry(uuid, uuid, text) to authenticated;
grant execute on function public.discovery_decline_inquiry(uuid, uuid) to authenticated;
