-- Scheduled message body and week tag text are free text: at most 2,000 characters (Question 840; audit P2-05). Both were
-- missed by 20261231091700_user_size_bounds.sql. The commands answer a typed `too_long` before any write and the tables
-- carry the floor (QG-13); nothing is clamped (ADR-012). A stored row over the bound stops the migration (PA-021).
-- The number of pending messages per trainer has no cap: that number is an owner decision. Forward-only (QG-10).

do $$
begin
  if exists (select 1 from public.coaching_scheduled_messages where not (char_length(body) <= 2000)) then
    raise exception 'coaching_scheduled_messages has a row over the bound coaching_scheduled_messages_body_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.coaching_week_tags where not (char_length(tag) <= 2000)) then
    raise exception 'coaching_week_tags has a row over the bound coaching_week_tags_tag_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
end $$;

alter table public.coaching_scheduled_messages
  add constraint coaching_scheduled_messages_body_max check (char_length(body) <= 2000);
alter table public.coaching_week_tags
  add constraint coaching_week_tags_tag_max check (char_length(tag) <= 2000);

-- Schedule: as 20261231095900_coaching_messages_need_shared_category.sql, with the bound.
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

-- Edit: as 20261231095900_coaching_messages_need_shared_category.sql, with the bound.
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

-- Set week tag: as 20261222050200_coaching_week_tags.sql, with the bound.
create or replace function public.coaching_set_week_tag(p_operation_id uuid, p_relationship_id uuid, p_week_start date,
  p_tag text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.consent_relationships; t public.coaching_week_tags;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_set_week_tag', jsonb_build_object(
    'relationship_id', p_relationship_id, 'week_start', p_week_start, 'tag', p_tag));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.trainer_id <> auth.uid()
     or not (private.can_read(auth.uid(), r.client_id, 'workouts', null)
             or private.can_read(auth.uid(), r.client_id, 'nutrition', null)) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  if p_week_start is null or date_trunc('week', p_week_start)::date <> p_week_start then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"not_a_monday"}'));
  end if;
  if char_length(btrim(coalesce(p_tag, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tag","code":"empty"}'));
  end if;
  if char_length(btrim(coalesce(p_tag, ''))) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tag","code":"too_long"}'));
  end if;
  insert into public.coaching_week_tags (relationship_id, client_id, trainer_id, week_start, tag, set_by, operation_id)
  values (r.id, r.client_id, r.trainer_id, p_week_start, btrim(p_tag), auth.uid(), p_operation_id)
  on conflict (relationship_id, week_start)
  do update set tag = excluded.tag, set_by = excluded.set_by, set_at = now(), operation_id = excluded.operation_id
  returning * into t;
  return private.op_finish(p_operation_id, private.ok(private.coaching_week_tag_json(t)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file. create or replace keeps the earlier
-- grants; they are repeated so the file states the API surface.
grant execute on function public.coaching_schedule_message(uuid, uuid, text, timestamptz) to authenticated;
grant execute on function public.coaching_edit_scheduled_message(uuid, uuid, integer, text, timestamptz) to authenticated;
grant execute on function public.coaching_set_week_tag(uuid, uuid, date, text) to authenticated;
