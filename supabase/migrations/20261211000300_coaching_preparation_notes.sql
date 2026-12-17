-- coaching_preparation_notes (WP-056; F-068). Source: docs/flow-04/data-model.md §4.6 (coaching_preparation_notes,
-- coaching_save_prep_note, coaching_set_prep_note_hidden), BR-031, D-348 (supersedes D-336), OPEN-317.
-- One trainer-only cue per pair. It holds no client data and is not a publication: no measurement event (AC-F068-04).
-- Unpin hides the row (deleted_at) and Undo shows it again; a new pin on a hidden row replaces its text (D-348).
-- Hidden cues are kept until the retention decision (OPEN-317, OPEN-314).

create table public.coaching_preparation_notes (
  relationship_id  uuid primary key,
  client_id        uuid not null,
  trainer_id       uuid not null,
  body             text not null check (char_length(btrim(body)) >= 1),                 -- upper bound OPEN-401
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz,                                                         -- unpinned (D-348)
  revision         integer not null default 1 check (revision >= 1),
  foreign key (relationship_id, client_id, trainer_id)
    references public.consent_relationships (id, client_id, trainer_id) on delete cascade
);
alter table public.coaching_preparation_notes enable row level security;

-- C-CH-11: the pair's trainer only; never the client (BR-031, AC-F068-02, T-167). Hidden rows are not served.
grant select (relationship_id, body, updated_at, revision) on public.coaching_preparation_notes to authenticated;
create policy coaching_preparation_notes_trainer on public.coaching_preparation_notes for select to authenticated
  using (trainer_id = (select auth.uid()) and deleted_at is null);

create function private.coaching_prep_json(p public.coaching_preparation_notes) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('relationshipId', p.relationship_id, 'body', p.body, 'updatedAt', p.updated_at,
    'revision', p.revision, 'hidden', p.deleted_at is not null);
$$;

-- C-CH-09 savePreparationNote (AC-F068-01, AC-F068-04). Base 0 = a new cue: when a pinned cue exists the answer is
-- stale with the current cue, which the screen opens for editing (F-068 E2); a hidden cue is replaced (D-348).
create function public.coaching_save_prep_note(p_operation_id uuid, p_relationship_id uuid, p_base_revision integer,
  p_body text)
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

-- C-CH-10 unpinPreparationNote (p_hidden = true) / undoUnpinPreparationNote (p_hidden = false) (D-348, AC-F068-03,
-- AC-F068-05): the same text is hidden or shown again; revision + 1.
create function public.coaching_set_prep_note_hidden(p_operation_id uuid, p_relationship_id uuid,
  p_base_revision integer, p_hidden boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; p public.coaching_preparation_notes;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_set_prep_note_hidden', jsonb_build_object(
    'relationship_id', p_relationship_id, 'base_revision', p_base_revision, 'hidden', p_hidden));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null or p_hidden is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into p from public.coaching_preparation_notes where relationship_id = p_relationship_id for update;
  if not found or p.trainer_id <> auth.uid() then                                  -- BR-031: one answer (D-424)
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  if p.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', p.revision, 'current', private.coaching_prep_json(p))));
  end if;
  update public.coaching_preparation_notes
     set deleted_at = case when p_hidden then now() end, updated_at = now(), revision = revision + 1
   where relationship_id = p.relationship_id
  returning * into p;
  return private.op_finish(p_operation_id, private.ok(private.coaching_prep_json(p)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.coaching_save_prep_note(uuid, uuid, integer, text) to authenticated;
grant execute on function public.coaching_set_prep_note_hidden(uuid, uuid, integer, boolean) to authenticated;
