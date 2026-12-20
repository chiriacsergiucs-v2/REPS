-- Task 806 (ledger S25): a scheduled trainer message is no longer marked sent when it is claimed. Owner answers
-- 2026-12-20: Question 849, delivery is at-least-once (a failed or unknown send is sent again, a rare duplicate is
-- accepted); Question 848, the lease is 15 minutes. Replaces the once-only claim of 20261222050100 (forward-only, QG-10:
-- no applied migration is edited).
--
-- private.coaching_dispatch_due_messages now claims the due, unsent rows whose relationship is accepted now and whose
-- earlier claim, if any, is older than the lease; it sets claimed_at (not sent_at) and adds a revision, in the same
-- statement as the lock (skip locked, so overlapping calls never take the same row). The channel of Task 298 calls
-- private.coaching_confirm_message_sent after the provider accepted the message; only that sets sent_at. A claim that is
-- never confirmed (the send failed, or the worker stopped) becomes claimable again 15 minutes after claimed_at, and the
-- relationship is re-checked then. A claimed message cannot be edited: what the trainer sees is what is out for delivery.
-- Neither function is an API function; no API role may run them. Nothing is logged (QG-05, T-181).

alter table public.coaching_scheduled_messages add column claimed_at timestamptz;

create or replace function private.coaching_dispatch_due_messages(p_limit integer default 50)
returns jsonb language sql security definer set search_path = '' as $$
  with due as (
    select m.id from public.coaching_scheduled_messages m
    where m.sent_at is null and m.send_at <= now()
      and (m.claimed_at is null or m.claimed_at <= now() - interval '15 minutes')
      and exists (select 1 from public.consent_relationships r
                  where r.id = m.relationship_id and r.client_id = m.client_id and r.trainer_id = m.trainer_id
                    and r.state = 'accepted')
    order by m.send_at, m.id
    limit greatest(coalesce(p_limit, 50), 0)
    for update of m skip locked),
  claimed as (
    update public.coaching_scheduled_messages m
       set claimed_at = now(), revision = m.revision + 1
      from due where m.id = due.id and m.sent_at is null
    returning m.id, m.relationship_id, m.client_id, m.trainer_id, m.body, m.claimed_at)
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'relationshipId', c.relationship_id,
           'clientId', c.client_id, 'trainerId', c.trainer_id, 'body', c.body, 'claimedAt', c.claimed_at)
           order by c.claimed_at, c.id), '[]'::jsonb)
  from claimed c;
$$;
revoke execute on function private.coaching_dispatch_due_messages(integer) from public, anon, authenticated;

-- Confirm a delivery: sets sent_at on a claimed, unsent message. True when this call marked it sent; false when the
-- message is unknown, was never claimed or is already sent (a second confirm of a resent message changes nothing).
create function private.coaching_confirm_message_sent(p_message_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  with done as (
    update public.coaching_scheduled_messages
       set sent_at = now()
     where id = p_message_id and sent_at is null and claimed_at is not null
    returning id)
  select exists (select 1 from done);
$$;
revoke execute on function private.coaching_confirm_message_sent(uuid) from public, anon, authenticated;

-- Edit: as 20261222050100, and refused once the message is claimed (out for delivery), not only once it is sent.
create or replace function public.coaching_edit_scheduled_message(p_operation_id uuid, p_message_id uuid,
  p_base_revision integer, p_body text, p_send_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; m public.coaching_scheduled_messages;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_edit_scheduled_message', jsonb_build_object(
    'message_id', p_message_id, 'base_revision', p_base_revision, 'body', p_body, 'send_at', p_send_at));
  if v_prior is not null then return v_prior; end if;

  if char_length(btrim(coalesce(p_body, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"empty"}'));
  end if;
  if p_send_at is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sendAt","code":"required"}'));
  end if;
  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into m from public.coaching_scheduled_messages
   where id = p_message_id and trainer_id = auth.uid()
     and exists (select 1 from public.consent_relationships r
                 where r.id = coaching_scheduled_messages.relationship_id and r.state = 'accepted')
   for update;
  if not found then return private.op_finish(p_operation_id, private.err('denied')); end if;
  if m.sent_at is not null or m.claimed_at is not null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sentAt","code":"already_sent"}'));
  end if;
  if m.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', m.revision, 'current', private.coaching_scheduled_message_json(m))));
  end if;
  update public.coaching_scheduled_messages
     set body = btrim(p_body), send_at = p_send_at, edited_at = now(), revision = revision + 1
   where id = m.id
  returning * into m;
  return private.op_finish(p_operation_id, private.ok(private.coaching_scheduled_message_json(m)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file. create or replace keeps the earlier grant;
-- it is repeated so the file states the API surface.
grant execute on function public.coaching_edit_scheduled_message(uuid, uuid, integer, text, timestamptz) to authenticated;
