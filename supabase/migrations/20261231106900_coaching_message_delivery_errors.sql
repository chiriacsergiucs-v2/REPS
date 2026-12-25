-- Audit P1-70 (parts): a claimed, never confirmed message answered an edit with `already_sent` although nothing was
-- sent, and `send_at` accepted `infinity`. An edit of a claimed, unsent message now answers `in_delivery`, and both
-- commands refuse an infinite `send_at` as `invalid`. A limit on delivery attempts is not added: its number is an owner
-- decision (at-least-once delivery, Question 849). Bodies as 20261231104800 with only these checks. Forward-only (QG-10).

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
  if char_length(btrim(coalesce(p_body, ''))) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}'));
  end if;
  if p_send_at is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sendAt","code":"required"}'));
  end if;
  if not isfinite(p_send_at) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sendAt","code":"invalid"}'));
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
  if char_length(btrim(coalesce(p_body, ''))) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}'));
  end if;
  if p_send_at is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sendAt","code":"required"}'));
  end if;
  if not isfinite(p_send_at) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sendAt","code":"invalid"}'));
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
  if m.sent_at is not null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sentAt","code":"already_sent"}'));
  end if;
  if m.claimed_at is not null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sentAt","code":"in_delivery"}'));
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
