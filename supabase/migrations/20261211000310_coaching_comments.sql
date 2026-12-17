-- coaching_comments (WP-057; F-069, F-013). Source: docs/flow-04/data-model.md §4.6 (coaching_session_comments and
-- its commands), BR-030, D-327, D-425, D-342. Only the session's client writes; a trainer reads the comments of a
-- session only while that trainer can read the session now (the session policy decides), so a revocation denies the
-- next request (AC-F069-03). Drafts never reach the server, so a comment targets confirmed sessions only (AC-F069-04).

create table public.coaching_session_comments (
  id                    uuid primary key default gen_random_uuid(),
  session_id            uuid not null,
  client_id             uuid not null,
  body                  text not null check (char_length(btrim(body)) >= 1),            -- upper bound OPEN-401
  created_at            timestamptz not null default now(),
  edited_at             timestamptz,
  deleted_at            timestamptz,
  revision              integer not null default 1 check (revision >= 1),
  created_operation_id  uuid not null unique,
  foreign key (session_id, client_id) references public.strength_sessions (id, client_id) on delete cascade
);
create index coaching_session_comments_session on public.coaching_session_comments (session_id);

alter table public.coaching_session_comments enable row level security;
grant select on public.coaching_session_comments to authenticated;
-- C-CH-08: the client reads her own comments (deleted ones too, for Undo); trainers read the live comments of a
-- session they can read now (BR-030, D-327, D-425).
create policy coaching_session_comments_read on public.coaching_session_comments for select to authenticated
  using (client_id = (select auth.uid())
      or (deleted_at is null
          and exists (select 1 from public.strength_sessions s where s.id = coaching_session_comments.session_id)));

create function private.coaching_comment_json(c public.coaching_session_comments) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'sessionId', c.session_id, 'clientId', c.client_id, 'body', c.body,
    'createdAt', c.created_at, 'editedAt', c.edited_at, 'deletedAt', c.deleted_at, 'revision', c.revision);
$$;

-- C-CH-05 addSessionComment (AC-F069-01, AC-F069-04): the owner of a live session; one comment per operation id.
create function public.coaching_add_comment(p_operation_id uuid, p_session_id uuid, p_body text)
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
  select * into s from public.strength_sessions
   where id = p_session_id and client_id = auth.uid() and deleted_at is null for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  insert into public.coaching_session_comments (session_id, client_id, body, created_operation_id)
  values (s.id, s.client_id, btrim(p_body), p_operation_id) returning * into c;
  perform private.record_event('comment_saved', jsonb_build_object('actor_id', auth.uid(), 'client_id', s.client_id,
    'session_id', s.id, 'comment_id', c.id));                                       -- ids only (BR-044)
  return private.op_finish(p_operation_id, private.ok(private.coaching_comment_json(c)));
end $$;

-- C-CH-06 editSessionComment: the author only; revision check.
create function public.coaching_edit_comment(p_operation_id uuid, p_comment_id uuid, p_base_revision integer,
  p_body text)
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

-- C-CH-07 deleteSessionComment (p_deleted = true) / undoDeleteSessionComment (p_deleted = false) (D-342,
-- AC-F069-03): the author only; soft delete with Undo.
create function public.coaching_set_comment_deleted(p_operation_id uuid, p_comment_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; c public.coaching_session_comments;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_set_comment_deleted', jsonb_build_object(
    'comment_id', p_comment_id, 'base_revision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null or p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into c from public.coaching_session_comments
   where id = p_comment_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if c.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', c.revision, 'current', private.coaching_comment_json(c))));
  end if;
  update public.coaching_session_comments
     set deleted_at = case when p_deleted then now() end, revision = revision + 1
   where id = c.id
  returning * into c;
  return private.op_finish(p_operation_id, private.ok(private.coaching_comment_json(c)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.coaching_add_comment(uuid, uuid, text) to authenticated;
grant execute on function public.coaching_edit_comment(uuid, uuid, integer, text) to authenticated;
grant execute on function public.coaching_set_comment_deleted(uuid, uuid, integer, boolean) to authenticated;
