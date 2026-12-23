-- Scheduled trainer messages need at least one shared category (Task 297; owner decision 2026-12-23; ADR-009, BR-023,
-- BR-024). Replaces the functions of 20261222050100 and 20261231090200 (forward-only, QG-10).
--
-- Scheduling, editing and claiming for dispatch asked only for an accepted relationship, so a client who had stopped
-- sharing everything still received messages. Each now also needs private.can_read for `workouts` or `nutrition`, the
-- rule of the week tags (20261222050200). Without it a schedule and an edit answer `denied`, the same as a missing
-- relationship or message (T-187). The dispatch skips the message: it stays unsent and becomes claimable again if the
-- client shares a category later. The confirm is unchanged: it records a delivery that already happened.

-- Schedule: as 20261222050100, with the shared category.
create or replace function public.coaching_schedule_message(p_operation_id uuid, p_relationship_id uuid, p_body text,
  p_send_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.consent_relationships; m public.coaching_scheduled_messages;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_schedule_message', jsonb_build_object(
    'relationship_id', p_relationship_id, 'body', p_body, 'send_at', p_send_at));
  if v_prior is not null then return v_prior; end if;

  if char_length(btrim(coalesce(p_body, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"empty"}'));
  end if;
  if p_send_at is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sendAt","code":"required"}'));
  end if;
  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.trainer_id <> auth.uid()                            -- denied and missing answer the same
     or not (private.can_read(auth.uid(), r.client_id, 'workouts', null)
             or private.can_read(auth.uid(), r.client_id, 'nutrition', null)) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  insert into public.coaching_scheduled_messages (relationship_id, client_id, trainer_id, body, send_at,
    created_operation_id)
  values (r.id, r.client_id, r.trainer_id, btrim(p_body), p_send_at, p_operation_id) returning * into m;
  return private.op_finish(p_operation_id, private.ok(private.coaching_scheduled_message_json(m)));
end $$;

-- Edit: as 20261231090200, with the shared category.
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
     and (private.can_read(auth.uid(), client_id, 'workouts', null)
          or private.can_read(auth.uid(), client_id, 'nutrition', null))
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

-- Dispatch: as 20261231090200, with the shared category, checked at the moment of the claim. The scheduler runs without
-- an API subject, so can_read answers for the trainer of the row (D-460).
create or replace function private.coaching_dispatch_due_messages(p_limit integer default 50)
returns jsonb language sql security definer set search_path = '' as $$
  with due as (
    select m.id from public.coaching_scheduled_messages m
    where m.sent_at is null and m.send_at <= now()
      and (m.claimed_at is null or m.claimed_at <= now() - interval '15 minutes')
      and exists (select 1 from public.consent_relationships r
                  where r.id = m.relationship_id and r.client_id = m.client_id and r.trainer_id = m.trainer_id
                    and r.state = 'accepted')
      and (private.can_read(m.trainer_id, m.client_id, 'workouts', null)
           or private.can_read(m.trainer_id, m.client_id, 'nutrition', null))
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

-- Exposed functions of this group (§4.8, D-438): last statements of the file. create or replace keeps the earlier
-- grants; they are repeated so the file states the API surface.
grant execute on function public.coaching_schedule_message(uuid, uuid, text, timestamptz) to authenticated;
grant execute on function public.coaching_edit_scheduled_message(uuid, uuid, integer, text, timestamptz) to authenticated;
