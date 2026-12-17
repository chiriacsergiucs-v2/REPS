-- Upper length bound on the trainer's preparation note and the client's session comment (Tasks 124 and 126; PF-106,
-- PF-107; F-068, F-069). Source: OPEN-401 answered by the owner 2026-12-15 (planning question 29): 2,000 characters
-- for notes and comments; PA-021 option (a) (question 68): a constraint over existing rows is additive and cites
-- ADR-012 when no existing row breaks it, checked first; PA-005 (question 53): no ADR of its own, it cites ADR-012.
-- Forward-only (QG-10): the applied migrations 20261211000300 and 20261211000310 are not edited; the commands are
-- replaced with the same signature, so their grants stay. Read policies, the trainer-read consent predicate (BR-030,
-- BR-031, D-327, D-425) and every other step of the commands are unchanged.
--
-- The bound counts characters (char_length, one per code point on a UTF-8 database) of the stored, trimmed text, the
-- same count as the model's codePointLength. Over the bound a command answers Invalid { field: 'body', code: 'too_long' }
-- and stores nothing: refused, never clamped (ADR-012). Existing rows are unchanged: the guard below stops the migration
-- when a stored row is over the bound, which needs an ADR (stop condition 7.2 items 1 and 2); otherwise the checks are
-- added and validated at once.

do $$
begin
  if exists (select 1 from public.coaching_preparation_notes where char_length(body) > 2000) then
    raise exception 'coaching_preparation_notes has a body over 2000 characters: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.coaching_session_comments where char_length(body) > 2000) then
    raise exception 'coaching_session_comments has a body over 2000 characters: an ADR is needed (PA-021, OPEN-401)';
  end if;
end $$;

alter table public.coaching_preparation_notes
  add constraint coaching_preparation_notes_body_max check (char_length(body) <= 2000);       -- OPEN-401
alter table public.coaching_session_comments
  add constraint coaching_session_comments_body_max check (char_length(body) <= 2000);        -- OPEN-401

-- C-CH-09 savePreparationNote: as 20261211000300, plus the bound after the empty check (Task 124).
create or replace function public.coaching_save_prep_note(p_operation_id uuid, p_relationship_id uuid,
  p_base_revision integer, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.consent_relationships; p public.coaching_preparation_notes;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_save_prep_note', jsonb_build_object(
    'relationship_id', p_relationship_id, 'base_revision', p_base_revision, 'body', p_body));
  if v_prior is not null then return v_prior; end if;

  if char_length(btrim(coalesce(p_body, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"empty"}'));
  end if;
  if char_length(btrim(p_body)) > 2000 then                                         -- OPEN-401
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}'));
  end if;
  if p_base_revision is null or p_base_revision < 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.trainer_id <> auth.uid() then                                  -- BR-031
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  select * into p from public.coaching_preparation_notes where relationship_id = r.id for update;
  if not found then
    if p_base_revision <> 0 then
      return private.op_finish(p_operation_id, private.err('stale_revision',
        jsonb_build_object('currentRevision', 0, 'current', null)));
    end if;
    insert into public.coaching_preparation_notes (relationship_id, client_id, trainer_id, body)
    values (r.id, r.client_id, r.trainer_id, btrim(p_body)) returning * into p;
    return private.op_finish(p_operation_id, private.ok(private.coaching_prep_json(p)));
  end if;
  -- A pinned cue: base 0 or an old revision is stale (one cue per pair). A hidden cue: a new pin replaces it.
  if p.deleted_at is null and p.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', p.revision, 'current', private.coaching_prep_json(p))));
  end if;
  if p.deleted_at is not null and p_base_revision not in (0, p.revision) then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', 0, 'current', null)));
  end if;
  update public.coaching_preparation_notes
     set body = btrim(p_body), deleted_at = null, updated_at = now(), revision = revision + 1
   where relationship_id = r.id
  returning * into p;
  return private.op_finish(p_operation_id, private.ok(private.coaching_prep_json(p)));
end $$;

-- C-CH-05 addSessionComment: as 20261211000310, plus the bound after the empty check (Task 126).
create or replace function public.coaching_add_comment(p_operation_id uuid, p_session_id uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; s public.strength_sessions; c public.coaching_session_comments;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_add_comment', jsonb_build_object(
    'session_id', p_session_id, 'body', p_body));
  if v_prior is not null then return v_prior; end if;

  if char_length(btrim(coalesce(p_body, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"empty"}'));
  end if;
  if char_length(btrim(p_body)) > 2000 then                                         -- OPEN-401
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}'));
  end if;
  select * into s from public.strength_sessions
   where id = p_session_id and client_id = auth.uid() and deleted_at is null for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  insert into public.coaching_session_comments (session_id, client_id, body, created_operation_id)
  values (s.id, s.client_id, btrim(p_body), p_operation_id) returning * into c;
  perform private.record_event('comment_saved', jsonb_build_object('actor_id', auth.uid(), 'client_id', s.client_id,
    'session_id', s.id, 'comment_id', c.id));                                       -- ids only (BR-044)
  return private.op_finish(p_operation_id, private.ok(private.coaching_comment_json(c)));
end $$;

-- C-CH-06 editSessionComment: as 20261211000310, plus the bound after the empty check (Task 126).
create or replace function public.coaching_edit_comment(p_operation_id uuid, p_comment_id uuid,
  p_base_revision integer, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; c public.coaching_session_comments;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_edit_comment', jsonb_build_object(
    'comment_id', p_comment_id, 'base_revision', p_base_revision, 'body', p_body));
  if v_prior is not null then return v_prior; end if;

  if char_length(btrim(coalesce(p_body, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"empty"}'));
  end if;
  if char_length(btrim(p_body)) > 2000 then                                         -- OPEN-401
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}'));
  end if;
  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into c from public.coaching_session_comments
   where id = p_comment_id and client_id = auth.uid() and deleted_at is null for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if c.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', c.revision, 'current', private.coaching_comment_json(c))));
  end if;
  update public.coaching_session_comments
     set body = btrim(p_body), edited_at = now(), revision = revision + 1
   where id = c.id
  returning * into c;
  return private.op_finish(p_operation_id, private.ok(private.coaching_comment_json(c)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file. Unchanged from the first migrations.
grant execute on function public.coaching_save_prep_note(uuid, uuid, integer, text) to authenticated;
grant execute on function public.coaching_add_comment(uuid, uuid, text) to authenticated;
grant execute on function public.coaching_edit_comment(uuid, uuid, integer, text) to authenticated;
