-- Audit (database, 2026-12-31): two concurrent first writes of a preparation note both found no row, and the second
-- raised a unique violation instead of answering `stale_revision`. As 20261231126700 (audit P1-68): the command takes a
-- transaction advisory lock on the row's key before it reads. The body is 20261220000110 with only the lock added.
-- Forward-only (QG-10); create or replace keeps the grants.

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
  perform pg_advisory_xact_lock(hashtextextended('coaching_prep_note:' || r.id::text, 0));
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
