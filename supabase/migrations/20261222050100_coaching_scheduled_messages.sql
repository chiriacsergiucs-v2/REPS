-- coaching_scheduled_messages (Task 297; PT-549, PF-128). Source: the trainer-owned table pattern of
-- 20261211000300_coaching_preparation_notes.sql (composite key to consent_relationships, cascade, select policy for the
-- trainer only, writes through functions with an operation id, revision check), PA-005 and PA-018 (questions 53, 65: one
-- ADR per area, later entries cite it), PA-009 (question 57: delivery by email through a scheduled database job and a
-- server function, wired in Task 298, not here), PA-007 (question 55).
--
-- In: the table, a schedule and an edit command for the trainer of an accepted relationship, and the once-only dispatch
-- function. Out: no scheduler, no delivery channel, no screen. The body is trainer-written text, never journal content;
-- no function here logs it, raises it in a message or writes it to a measurement event (QG-05, T-181). The upper bound
-- of the body is not decided (the 2,000-character bound of OPEN-401 is the owner's answer for notes and comments only),
-- so only the empty check exists; the bound is a question for the owner and is never clamped (ADR-012).
--
-- Once only: private.coaching_dispatch_due_messages selects the due, unsent rows whose relationship is accepted now,
-- locks them (skip locked, so two overlapping calls never take the same row) and sets sent_at in the same statement,
-- hence in the same transaction as the claim. A retry after that commit finds no unsent row. A relationship that is no
-- longer accepted sends nothing: the row is skipped and, when the relationship row is deleted, goes with it (cascade).

create table public.coaching_scheduled_messages (
  id                    uuid primary key default gen_random_uuid(),
  relationship_id       uuid not null,
  client_id             uuid not null,
  trainer_id            uuid not null,
  body                  text not null check (char_length(btrim(body)) >= 1),
  send_at               timestamptz not null,
  sent_at               timestamptz,
  created_at            timestamptz not null default now(),
  edited_at             timestamptz,
  revision              integer not null default 1 check (revision >= 1),
  created_operation_id  uuid not null unique,
  foreign key (relationship_id, client_id, trainer_id)
    references public.consent_relationships (id, client_id, trainer_id) on delete cascade
);
create index coaching_scheduled_messages_relationship on public.coaching_scheduled_messages (relationship_id);
create index coaching_scheduled_messages_trainer on public.coaching_scheduled_messages (trainer_id);
create index coaching_scheduled_messages_due on public.coaching_scheduled_messages (send_at) where sent_at is null;

alter table public.coaching_scheduled_messages enable row level security;

-- The trainer of an accepted relationship reads the messages they wrote; never the client, never another account.
grant select on public.coaching_scheduled_messages to authenticated;
create policy coaching_scheduled_messages_trainer on public.coaching_scheduled_messages for select to authenticated
  using (trainer_id = (select auth.uid())
         and exists (select 1 from public.consent_relationships r
                     where r.id = coaching_scheduled_messages.relationship_id and r.state = 'accepted'));

create function private.coaching_scheduled_message_json(m public.coaching_scheduled_messages) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'relationshipId', m.relationship_id, 'body', m.body, 'sendAt', m.send_at,
    'sentAt', m.sent_at, 'revision', m.revision);
$$;

-- Schedule a message: the trainer of an accepted relationship only; one row per operation id.
create function public.coaching_schedule_message(p_operation_id uuid, p_relationship_id uuid, p_body text,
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
  if not found or r.trainer_id <> auth.uid() then                       -- denied and missing answer the same
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  insert into public.coaching_scheduled_messages (relationship_id, client_id, trainer_id, body, send_at,
    created_operation_id)
  values (r.id, r.client_id, r.trainer_id, btrim(p_body), p_send_at, p_operation_id) returning * into m;
  return private.op_finish(p_operation_id, private.ok(private.coaching_scheduled_message_json(m)));
end $$;

-- Edit before sent_at: the author trainer of a still accepted relationship; revision check; nothing changes once sent.
create function public.coaching_edit_scheduled_message(p_operation_id uuid, p_message_id uuid,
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
  if m.sent_at is not null then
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

-- The dispatch function. Not an API function: it is in `private`, no API role may run it, and the scheduler of
-- Task 298 calls it with a server credential. It returns the messages it claimed, so the channel (Task 298) can
-- deliver them; the claim and `sent_at` are one statement. The relationship is re-checked here, in SQL, at the moment
-- of the claim. Nothing is logged: no notice, no event.
create function private.coaching_dispatch_due_messages(p_limit integer default 50)
returns jsonb language sql security definer set search_path = '' as $$
  with due as (
    select m.id from public.coaching_scheduled_messages m
    where m.sent_at is null and m.send_at <= now()
      and exists (select 1 from public.consent_relationships r
                  where r.id = m.relationship_id and r.client_id = m.client_id and r.trainer_id = m.trainer_id
                    and r.state = 'accepted')
    order by m.send_at, m.id
    limit greatest(coalesce(p_limit, 50), 0)
    for update of m skip locked),
  claimed as (
    update public.coaching_scheduled_messages m
       set sent_at = now(), revision = m.revision + 1
      from due where m.id = due.id and m.sent_at is null
    returning m.id, m.relationship_id, m.client_id, m.trainer_id, m.body, m.sent_at)
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'relationshipId', c.relationship_id,
           'clientId', c.client_id, 'trainerId', c.trainer_id, 'body', c.body, 'sentAt', c.sent_at)
           order by c.sent_at, c.id), '[]'::jsonb)
  from claimed c;
$$;
revoke execute on function private.coaching_dispatch_due_messages(integer) from public, anon, authenticated;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.coaching_schedule_message(uuid, uuid, text, timestamptz) to authenticated;
grant execute on function public.coaching_edit_scheduled_message(uuid, uuid, integer, text, timestamptz) to authenticated;
