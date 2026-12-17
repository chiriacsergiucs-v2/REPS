-- coaching_notes (WP-055; F-022, F-013). Source: docs/flow-04/data-model.md §4.6 (coaching_session_notes, the notes
-- view, coaching_publish_note in full, the other note commands), BR-023, BR-024, BR-028, BR-029, D-325, D-326, D-349,
-- D-415, D-432. No note deletion (D-325, OPEN-317); earlier set values are not kept (OPEN-307).
-- Deviation from §4.6, reported: the commands answer the SessionNote value of contracts.md §2.6 (camelCase, author
-- name and the derived "workout changed" flag) instead of the raw row, so the device never recomputes BR-029.

create table public.coaching_session_notes (
  id                    uuid primary key default gen_random_uuid(),
  session_id            uuid not null,
  client_id             uuid not null,
  trainer_id            uuid not null references public.identity_profiles (id) on delete cascade,
  relationship_id       uuid not null references public.consent_relationships (id) on delete cascade,
  grant_version_id      uuid not null references public.consent_grant_versions (id),
  body                  text not null check (char_length(btrim(body)) >= 1),            -- upper bound OPEN-401
  reviewed_revision     integer not null check (reviewed_revision >= 1),
  first_published_at    timestamptz not null default now(),
  edited_at             timestamptz,
  revision              integer not null default 1 check (revision >= 1),
  publish_operation_id  uuid not null unique,
  foreign key (session_id, client_id) references public.strength_sessions (id, client_id) on delete cascade
);
create index coaching_session_notes_session on public.coaching_session_notes (session_id);

alter table public.coaching_session_notes enable row level security;
grant select on public.coaching_session_notes to authenticated;

-- Client: always (a note stays visible after revocation, F-021 A2). Author trainer: only while the session is readable
-- under the current grant (BR-024, D-349): the session policy decides. Other trainers of the same client: never (D-415).
create policy coaching_session_notes_read on public.coaching_session_notes for select to authenticated
  using (client_id = (select auth.uid())
      or (trainer_id = (select auth.uid())
          and exists (select 1 from public.strength_sessions s where s.id = coaching_session_notes.session_id)));

-- C-CH-03 listSessionNotes. `workout_changed_after_note` is the server's BR-029 value (TV-029, RV2-026).
create view public.coaching_session_notes_view with (security_invoker = true) as
  select n.id, n.session_id, n.client_id, n.trainer_id, p.display_name as author_display_name,
         p.email as author_email, n.body, n.reviewed_revision, s.revision as session_revision,
         s.revision > n.reviewed_revision as workout_changed_after_note,
         n.first_published_at, n.edited_at, n.revision
  from public.coaching_session_notes n
  join public.strength_sessions s on s.id = n.session_id
  join public.consent_counterpart_profiles p on p.id = n.trainer_id;      -- coaching → consent (D-430)
grant select on public.coaching_session_notes_view to authenticated;

-- The SessionNote value (contracts.md §2.6). Used by the commands only, after their own checks.
create function private.coaching_note_json(p_note_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', n.id, 'sessionId', n.session_id, 'trainerId', n.trainer_id,
    'authorName', p.display_name, 'authorEmail', p.email, 'body', n.body, 'reviewedRevision', n.reviewed_revision,
    'sessionRevision', s.revision, 'workoutChangedAfterNote', s.revision > n.reviewed_revision,
    'firstPublishedAt', n.first_published_at, 'editedAt', n.edited_at, 'revision', n.revision)
  from public.coaching_session_notes n
  join public.strength_sessions s on s.id = n.session_id
  join public.identity_profiles p on p.id = n.trainer_id
  where n.id = p_note_id;
$$;

-- C-CH-01 publishSessionNote (F-022, BR-028, TV-026, AC-F022-01..05, AC-F013-01). The author is the session's
-- subject; no author parameter exists (T-108).
create function public.coaching_publish_note(p_operation_id uuid, p_session_id uuid, p_reviewed_revision integer,
  p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; s public.strength_sessions; r public.consent_relationships; v_grant uuid; v_state text; v_id uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_publish_note', jsonb_build_object(
    'session_id', p_session_id, 'reviewed_revision', p_reviewed_revision, 'body', p_body));
  if v_prior is not null then return v_prior; end if;                              -- AC-F022-05

  if char_length(btrim(coalesce(p_body, ''))) = 0 then                            -- BR-028, T-107
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"empty"}'));
  end if;
  if p_reviewed_revision is null then                                              -- FLOW 09 RV2-009
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"reviewedRevision","code":"required"}'));
  end if;
  select * into s from public.strength_sessions where id = p_session_id and deleted_at is null for share;
  -- Lock order (D-432): the relationship row is locked `for share` before the check, so a concurrent
  -- consent_change_grant (which locks it `for update`) either committed before this statement or waits until this
  -- transaction ends. The current workouts grant is read once, under that lock, for the decision and the record.
  select * into r from public.consent_relationships
   where client_id = s.client_id and trainer_id = auth.uid() and state = 'accepted' for share;
  select grant_version_id, state into v_grant, v_state from public.consent_current_grants
   where relationship_id = r.id and category = 'workouts';
  -- The decision is taken now, at the publication request (BR-023, AC-F022-03). A draft is never on the server, so a
  -- note can target confirmed sessions only (T-106).
  if s.id is null or r.id is null or v_state is distinct from 'shared'
     or not private.can_read(auth.uid(), s.client_id, 'workouts', s.session_date) then
    perform private.record_event('note_publication_denied', jsonb_build_object('actor_id', auth.uid(),
      'trainer_id', auth.uid(), 'client_id', s.client_id, 'session_id', p_session_id));
    return private.op_finish(p_operation_id, private.err('denied'));               -- nothing stored (AC-F022-02)
  end if;
  if p_reviewed_revision < 1 or p_reviewed_revision > s.revision then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"reviewedRevision","code":"out_of_range"}'));
  end if;
  insert into public.coaching_session_notes (session_id, client_id, trainer_id, relationship_id, grant_version_id,
    body, reviewed_revision, publish_operation_id)
  values (s.id, s.client_id, auth.uid(), r.id, v_grant, btrim(p_body), p_reviewed_revision, p_operation_id)
  returning id into v_id;
  perform private.record_event('note_published', jsonb_build_object('actor_id', auth.uid(), 'trainer_id', auth.uid(),
    'client_id', s.client_id, 'session_id', s.id, 'note_id', v_id, 'relationship_id', r.id,
    'grant_version_id', v_grant), '{"sharing_state":"shared"}');                   -- ids only (BR-044)
  return private.op_finish(p_operation_id, private.ok(private.coaching_note_json(v_id)));
end $$;

-- C-CH-02 editSessionNote (D-325, AC-F022-06, AC-F013-03): the author only, while the session is readable now
-- (BR-024); the first publication time never changes and no publication event is written.
create function public.coaching_edit_note(p_operation_id uuid, p_note_id uuid, p_base_revision integer, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; n public.coaching_session_notes; s public.strength_sessions;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_edit_note', jsonb_build_object(
    'note_id', p_note_id, 'base_revision', p_base_revision, 'body', p_body));
  if v_prior is not null then return v_prior; end if;

  if char_length(btrim(coalesce(p_body, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"empty"}'));
  end if;
  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into n from public.coaching_session_notes where id = p_note_id for update;
  if found then
    select * into s from public.strength_sessions where id = n.session_id and deleted_at is null;
  end if;
  -- Not the author, or the session no longer readable: one answer, nothing changed (D-424, D-349).
  if n.id is null or n.trainer_id <> auth.uid() or s.id is null
     or not private.can_read(auth.uid(), s.client_id, 'workouts', s.session_date) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  if n.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', n.revision, 'current', private.coaching_note_json(n.id))));
  end if;
  update public.coaching_session_notes
     set body = btrim(p_body), edited_at = now(), revision = revision + 1
   where id = n.id;
  return private.op_finish(p_operation_id, private.ok(private.coaching_note_json(n.id)));
end $$;

-- C-CH-04 recordNoteDisplayed (AC-F013-02): the note's client only; one event per note (partial unique index on
-- measurement_events); idempotent by construction, so no operation id [B:706].
create function public.coaching_record_note_displayed(p_note_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n public.coaching_session_notes;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  select * into n from public.coaching_session_notes where id = p_note_id;
  if not found or n.client_id <> auth.uid() then return private.err('denied'); end if;
  perform private.record_event('note_displayed', jsonb_build_object('actor_id', auth.uid(), 'client_id', n.client_id,
    'trainer_id', n.trainer_id, 'session_id', n.session_id, 'note_id', n.id));
  return private.ok('{}'::jsonb);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.coaching_publish_note(uuid, uuid, integer, text) to authenticated;
grant execute on function public.coaching_edit_note(uuid, uuid, integer, text) to authenticated;
grant execute on function public.coaching_record_note_displayed(uuid) to authenticated;
