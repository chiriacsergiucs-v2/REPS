-- acceptInquiry (Task 503, PT-1041; F-078 Inquiries with accept or decline, PF-134). Sources: ADR-057 (revision
-- 2026-12-30), ADR-009 (authorization in the database), ADR-010 (operation ids), ADR-012 (errors are values), Question
-- 49 (a change that first needs an edge adds it: discovery -> consent). Forward-only and additive (QG-10).
--
-- Accepting creates one coaching invitation through `consent_create_invitation`; discovery writes no consent table. The
-- invitation is the trainer's, as any other: the token and code are answered once to the trainer, and no relationship or
-- grant exists until someone accepts them (F-020).

alter table public.discovery_inquiries
  add column invitation_id uuid references public.consent_invitations (id) on delete set null,
  drop constraint discovery_inquiries_status_check,
  add constraint discovery_inquiries_status_check check (status in ('sent', 'declined', 'accepted'));
create index discovery_inquiries_invitation on public.discovery_inquiries (invitation_id);

-- acceptInquiry: the trainer the inquiry was sent to; anyone else, and a blocked pair, is answered `not_found`. `p_label` is the trainer's
-- label for the invitation, checked by the consent command. An accepted inquiry answers its invitation again and creates
-- nothing; a declined one is `invalid`. The receipt keeps no token or code.
create function public.discovery_accept_inquiry(p_operation_id uuid, p_inquiry_id uuid, p_label text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_invite jsonb; v_done jsonb; q public.discovery_inquiries;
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
  end if;
  v_done := jsonb_build_object('inquiryId', q.id, 'status', q.status, 'invitationId', q.invitation_id);
  perform private.op_finish(p_operation_id, private.ok(v_done || '{"secretsWithheld":true}'::jsonb));
  if v_invite is null then return private.ok(v_done || '{"secretsWithheld":true}'::jsonb); end if;
  return private.ok(v_done || jsonb_build_object('token', v_invite#>>'{value,token}', 'code', v_invite#>>'{value,code}'));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.discovery_accept_inquiry(uuid, uuid, text) to authenticated;
