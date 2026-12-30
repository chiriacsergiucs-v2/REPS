-- One waiting inquiry per inquirer and trainer (security review of 2026-12-30): the send form already refuses a second
-- one; without this the command accepted any number of messages. Forward-only (QG-10).
create unique index discovery_inquiries_one_waiting on public.discovery_inquiries (account_id, trainer_id)
  where status = 'sent';

create or replace function public.discovery_send_inquiry(p_operation_id uuid, p_profile_id uuid, p_message text)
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
  on conflict (account_id, trainer_id) where status = 'sent' do nothing
  returning * into q;
  if q.id is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"status","code":"waiting"}'));
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('inquiryId', q.id, 'status', q.status)));
end $$;
