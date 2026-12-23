-- Delete answers without a health consent (ADR-044, F-003, QG-13; completes 20261231093900). A delete stays open without
-- consent (Art. 17) and the record itself is a read, so the success answer, like the `stale_revision` answer, leaves the
-- record out without a current consent: it names the row, its deletion time and its new revision. With a consent the
-- answer is unchanged, and a restore needs a consent, so it always answers the record. The removal of a schedule
-- override already answers only the date and the action it was given.
-- Forward-only: bodies only; signatures, grants and stored receipts are unchanged.

-- body of food_set_entry_deleted, as in 20261231093900_health_consent_on_reads.sql
create or replace function public.food_set_entry_deleted(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_entries; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then                                                                  -- D-431
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_entry_deleted', jsonb_build_object('entryId', p_entry_id,
    'baseRevision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;

  select * into cur from public.food_entries where id = p_entry_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.replaced_by is not null then                                                              -- BR-013
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"route","code":"replaced"}'));
  end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', cur.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.food_entry_json(cur)) else '{}'::jsonb end));
  end if;
  update public.food_entries set
    deleted_at = case when p_deleted then now() end,
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(case when private.has_health_consent(auth.uid())
    then private.food_entry_json(cur)
    else jsonb_build_object('id', cur.id, 'deletedAt', cur.deleted_at, 'revision', cur.revision) end);
  return private.op_finish(p_operation_id, v_result);
end $$;

-- body of food_set_water_deleted, as in 20261231093900_health_consent_on_reads.sql
create or replace function public.food_set_water_deleted(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_water_entries; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_water_deleted', jsonb_build_object('entryId', p_entry_id,
    'baseRevision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;

  select * into cur from public.food_water_entries where id = p_entry_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', cur.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.water_json(cur)) else '{}'::jsonb end));
  end if;
  update public.food_water_entries set
    deleted_at = case when p_deleted then now() end,
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(case when private.has_health_consent(auth.uid())
    then private.water_json(cur)
    else jsonb_build_object('id', cur.id, 'deletedAt', cur.deleted_at, 'revision', cur.revision) end);
  return private.op_finish(p_operation_id, v_result);
end $$;

-- body of strength_set_session_deleted, as in 20261231093900_health_consent_on_reads.sql
create or replace function public.strength_set_session_deleted(p_operation_id uuid, p_session_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; s public.strength_sessions;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_session_deleted', jsonb_build_object(
    'session_id', p_session_id, 'base_revision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;
  select * into s from public.strength_sessions where id = p_session_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if s.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', s.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.strength_session_json(s.id)) else '{}'::jsonb end));
  end if;
  update public.strength_sessions
     set deleted_at = case when p_deleted then now() end, revision = revision + 1, updated_at = now()
   where id = s.id
  returning * into s;
  return private.op_finish(p_operation_id, private.ok(case when private.has_health_consent(auth.uid())
    then private.strength_session_json(s.id)
    else jsonb_build_object('id', s.id, 'deletedAt', s.deleted_at, 'revision', s.revision) end));
end $$;

-- body of strength_set_reminder_deleted, as in 20261231093900_health_consent_on_reads.sql
create or replace function public.strength_set_reminder_deleted(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.strength_exercise_reminders;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_reminder_deleted', jsonb_build_object(
    'exercise_id', p_exercise_id, 'base_revision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;
  select * into r from public.strength_exercise_reminders
   where client_id = auth.uid() and exercise_id = p_exercise_id for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if r.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', r.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.strength_reminder_json(r)) else '{}'::jsonb end));
  end if;
  update public.strength_exercise_reminders
     set deleted_at = case when p_deleted then now() end, revision = revision + 1, updated_at = now()
   where client_id = r.client_id and exercise_id = r.exercise_id
  returning * into r;
  return private.op_finish(p_operation_id, private.ok(case when private.has_health_consent(auth.uid())
    then private.strength_reminder_json(r)
    else jsonb_build_object('exerciseId', r.exercise_id, 'deletedAt', r.deleted_at, 'revision', r.revision) end));
end $$;

-- body of strength_set_activity_deleted, as in 20261231093900_health_consent_on_reads.sql
create or replace function public.strength_set_activity_deleted(p_operation_id uuid, p_activity_id uuid,
  p_base_revision integer, p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; a public.strength_activity_entries;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_activity_deleted', jsonb_build_object(
    'activity_id', p_activity_id, 'base_revision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;
  select * into a from public.strength_activity_entries
   where id = p_activity_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if a.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', a.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.strength_activity_json(a)) else '{}'::jsonb end));
  end if;
  update public.strength_activity_entries
     set deleted_at = case when p_deleted then now() end, revision = revision + 1, updated_at = now()
   where id = a.id
  returning * into a;
  return private.op_finish(p_operation_id, private.ok(case when private.has_health_consent(auth.uid())
    then private.strength_activity_json(a)
    else jsonb_build_object('id', a.id, 'deletedAt', a.deleted_at, 'revision', a.revision) end));
end $$;
