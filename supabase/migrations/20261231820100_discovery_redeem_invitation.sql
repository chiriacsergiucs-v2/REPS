-- acceptInquiryInvitation (Task 504; F-078, F-020; owner answer to Question 894). The inquirer sees the invitation of
-- their accepted inquiry and accepts it in the app; only the inquirer can redeem it. Sources: ADR-057, ADR-009
-- (authorization in the database), ADR-010 (operation ids). Forward-only and additive (QG-10).
--
-- An invitation made from an inquiry is bound to the inquirer. A bound invitation is not found by its token or code, so
-- no holder of a secret, a reissued one included, can preview or accept it. The binding is in `private`, because the
-- trainer's access copy holds their invitation rows and must not name the inquirer. No secret is stored in clear.

create table private.invitation_bindings (
  invitation_id uuid primary key references public.consent_invitations (id) on delete cascade,
  invitee_id    uuid not null references public.identity_profiles (id) on delete cascade
);
create index invitation_bindings_invitee on private.invitation_bindings (invitee_id);
alter table private.invitation_bindings enable row level security;

-- A reissue keeps the binding.
create function private.consent_keep_binding() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.invitation_bindings (invitation_id, invitee_id)
  select new.id, b.invitee_id from private.invitation_bindings b where b.invitation_id = new.replaces_id;
  return null;
end $$;
create trigger consent_invitations_keep_binding after insert on public.consent_invitations
  for each row when (new.replaces_id is not null) execute function private.consent_keep_binding();

-- Redefined whole from 20261210000300_consent_invitations.sql; only the binding condition is new.
create or replace function private.invitation_id_for(p_token text, p_code text) returns uuid
language sql stable security definer set search_path = '' as $$
  select i.id from public.consent_invitations i
  where case when coalesce(p_token, '') <> ''
             then i.token_hash = extensions.digest(p_token, 'sha256')
             else private.normalize_invitation_code(p_code) <> ''
                  and i.code_hash = extensions.digest(private.normalize_invitation_code(p_code), 'sha256') end
    and not exists (select 1 from private.invitation_bindings b where b.invitation_id = i.id);
$$;

-- The consent side of the redemption, for discovery. The newest reissue of the invitation is redeemed, and only by the
-- account it is bound to. The checks, the relationship and the grants are those of consent_accept_invitation: the row
-- gets a token that exists only in this call and loses its binding until the call returns, under its row lock.
create function private.consent_accept_bound_invitation(p_invitation_id uuid, p_share_workouts boolean,
  p_share_nutrition boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  inv public.consent_invitations; v_token text; v_done jsonb;
begin
  with recursive chain as (
    select i.id, i.status from public.consent_invitations i where i.id = p_invitation_id
    union all
    select n.id, n.status from chain c join public.consent_invitations n on n.replaces_id = c.id
  )
  select c.id into inv.id from chain c where c.status <> 'replaced';
  select * into inv from public.consent_invitations where id = inv.id for update;
  if not found or inv.status <> 'pending' or not exists (select 1 from private.invitation_bindings b
       where b.invitation_id = inv.id and b.invitee_id = auth.uid()) then
    return private.err('invitation_invalid');
  end if;
  select s.token into v_token from private.invitation_secrets() s;
  update public.consent_invitations set token_hash = extensions.digest(v_token, 'sha256') where id = inv.id;
  delete from private.invitation_bindings where invitation_id = inv.id;
  v_done := public.consent_accept_invitation(gen_random_uuid(), v_token, null, p_share_workouts, p_share_nutrition);
  insert into private.invitation_bindings (invitation_id, invitee_id) values (inv.id, auth.uid());
  return v_done;
end $$;

create function private.consent_bind_invitation(p_invitation_id uuid, p_invitee_id uuid) returns void
language sql security definer set search_path = '' as $$
  insert into private.invitation_bindings (invitation_id, invitee_id) values (p_invitation_id, p_invitee_id);
$$;

-- acceptInquiry, redefined whole from 20261231700000_discovery_accept_inquiry.sql: the invitation is bound to the
-- inquirer, and no token or code is answered, since neither could redeem it.
create or replace function public.discovery_accept_inquiry(p_operation_id uuid, p_inquiry_id uuid, p_label text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_invite jsonb; q public.discovery_inquiries;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_accept_inquiry',
    jsonb_build_object('inquiryId', p_inquiry_id, 'label', p_label));
  if v_prior is not null then return v_prior; end if;
  select * into q from public.discovery_inquiries where id = p_inquiry_id and trainer_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  -- A block in either direction, made after sending too, answers as discovery_send_inquiry does.
  if exists (select 1 from public.social_blocks k
              join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
              where k.account_id = auth.uid() and o.account_id = q.account_id) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  if q.status = 'declined' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"status","code":"not_sent"}'));
  end if;
  if q.status = 'sent' then
    v_invite := public.consent_create_invitation(gen_random_uuid(), p_label);
    if not (v_invite->>'ok')::boolean then return private.op_finish(p_operation_id, v_invite); end if;
    update public.discovery_inquiries
       set status = 'accepted', invitation_id = (v_invite#>>'{value,invitationId}')::uuid, updated_at = now()
     where id = q.id returning * into q;
    perform private.consent_bind_invitation(q.invitation_id, q.account_id);
  end if;
  return private.op_finish(p_operation_id, private.ok(
    jsonb_build_object('inquiryId', q.id, 'status', q.status, 'invitationId', q.invitation_id)));
end $$;

-- The inquirer accepts the invitation of their own accepted inquiry; anyone else is answered `not_found`. A blocked
-- pair answers as a cancelled invitation does, so the block is not revealed.
create function public.discovery_accept_invitation(p_operation_id uuid, p_inquiry_id uuid, p_share_workouts boolean,
  p_share_nutrition boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; q public.discovery_inquiries;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_accept_invitation', jsonb_build_object(
    'inquiryId', p_inquiry_id, 'share_workouts', p_share_workouts, 'share_nutrition', p_share_nutrition));
  if v_prior is not null then return v_prior; end if;
  select * into q from public.discovery_inquiries
   where id = p_inquiry_id and account_id = auth.uid() and status = 'accepted' for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if exists (select 1 from public.social_blocks k
              join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
              where k.account_id = auth.uid() and o.account_id = q.trainer_id) then
    return private.op_finish(p_operation_id, private.err('invitation_invalid'));
  end if;
  return private.op_finish(p_operation_id,
    private.consent_accept_bound_invitation(q.invitation_id, p_share_workouts, p_share_nutrition));
end $$;

-- `invitation` is for the inquirer of an accepted inquiry: 'open', 'expired', 'accepted' or 'closed' (cancelled,
-- blocked, or made before the binding). Redefined from 20261231700000_discovery_accept_inquiry.sql; the column is new.
create or replace view public.discovery_my_inquiries with (security_barrier = true) as
  select q.id, p.profile_id, q.account_id = (select auth.uid()) as sent, q.message, q.status, q.created_at,
    q.updated_at,
    case when q.account_id = (select auth.uid()) and q.status = 'accepted' then coalesce((
      with recursive chain as (
        select i.id, i.status, i.expires_at from public.consent_invitations i where i.id = q.invitation_id
        union all
        select n.id, n.status, n.expires_at
          from chain c join public.consent_invitations n on n.replaces_id = c.id
      )
      select case
               when c.status = 'accepted' then 'accepted'
               when c.status <> 'pending'
                 or not exists (select 1 from private.invitation_bindings b
                                 where b.invitation_id = c.id and b.invitee_id = q.account_id)
                 or exists (select 1 from public.social_blocks k
                              join public.social_blocks o
                                on o.block_id = k.block_id and o.account_id <> k.account_id
                             where k.account_id = q.account_id and o.account_id = q.trainer_id) then 'closed'
               when c.expires_at is not null and c.expires_at <= now() then 'expired'
               else 'open'
             end
        from chain c where c.status <> 'replaced'), 'closed') end as invitation
  from public.discovery_inquiries q
  left join public.discovery_trainer_profiles p on p.account_id = q.trainer_id
  where q.account_id = (select auth.uid())
     or (q.trainer_id = (select auth.uid())
         and not exists (select 1 from public.social_blocks k
                           join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
                          where k.account_id = q.trainer_id and o.account_id = q.account_id));

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.discovery_accept_invitation(uuid, uuid, boolean, boolean) to authenticated;
