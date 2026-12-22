-- Task 875. (1) transfer_import_batch caps newExercises at 5,000, the cap rows and activities already have
-- (20261231091600), with the same typed `too_many` before any write. (2) The bounded strength session reads answer a
-- negative p_limit with a typed invalid value {field: limit, code: negative} instead of SQLSTATE 2201W (QG-15); every
-- other input answers as before (null = all, 0 = []). Latest bodies: 20261231091600, 090100, 090300, 090400.
-- Forward-only (QG-10); same signatures, security mode and search_path. The grants are restated as the last statements.

create or replace function public.transfer_import_batch(p_operation_id uuid, p_batch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_row jsonb; v_session jsonb; v_set jsonb; v_new jsonb;
  v_rownum integer; v_n integer; v_pos integer; v_ref text; v_name text; v_exercise uuid; v_session_id uuid;
  v_set_id uuid;
  v_kind jsonb := '{}'::jsonb;       -- rowNumber -> outcome sent by the client
  v_final jsonb := '{}'::jsonb;      -- rowNumber -> outcome after the server's duplicate check
  v_carried jsonb := '{}'::jsonb;    -- rowNumber -> true when a set carries the row
  v_temp jsonb := '{}'::jsonb;       -- tempId -> exercise id (new exercises, UI-D12)
  v_lineage jsonb := '{}'::jsonb;    -- rowNumber -> {sessionId, setId}
  v_seen text[] := '{}';
  v_session_ids uuid[] := '{}';
  v_set_ids text[] := '{}';
  v_batch_id uuid := gen_random_uuid();
  v_counts jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'transfer_import_batch', coalesce(p_batch, 'null'::jsonb));
  if v_prior is not null then return v_prior; end if;            -- exact retry: the first result (BR-019, T-118)

  -- 1 Shape and values. Nothing is written until every check has passed (SM-5 row 20).
  if jsonb_typeof(p_batch) is distinct from 'object' then
    return private.transfer_reject(p_operation_id, 'rows', 'required');
  end if;
  if coalesce(p_batch->>'fileFingerprint', '') !~ '^[0-9a-f]{64}$' then      -- SHA-256 of the bytes (data-model.md)
    return private.transfer_reject(p_operation_id, 'file', 'fingerprint');
  end if;
  if jsonb_typeof(p_batch->'format') is distinct from 'object'
     or coalesce(p_batch#>>'{format,delimiter}', '') not in ('comma', 'semicolon', 'tab')
     or coalesce(p_batch#>>'{format,dateOrder}', '') not in ('dmy', 'mdy', 'ymd')
     or coalesce(p_batch#>>'{format,decimalMark}', '') not in ('point', 'comma') then   -- D-333
    return private.transfer_reject(p_operation_id, 'format', 'not_confirmed');
  end if;
  if jsonb_typeof(p_batch->'columnMapping') is distinct from 'object'
     or not (p_batch->'columnMapping' ?& array['date', 'exercise', 'load', 'unit', 'reps']) then   -- F-023 E2
    return private.transfer_reject(p_operation_id, 'mapping', 'required');
  end if;
  if jsonb_typeof(p_batch->'rows') is distinct from 'array' or jsonb_array_length(p_batch->'rows') = 0 then
    return private.transfer_reject(p_operation_id, 'rows', 'required');
  end if;
  if jsonb_array_length(p_batch->'rows') > 5000 then      -- Question 839: at most 5,000 rows per call
    return private.transfer_reject(p_operation_id, 'rows', 'too_many');
  end if;
  for v_row in select * from jsonb_array_elements(p_batch->'rows') loop
    if jsonb_typeof(v_row) is distinct from 'object' or jsonb_typeof(v_row->'rowNumber') is distinct from 'number'
       or coalesce(v_row->>'rowNumber', '') !~ '^[0-9]{1,9}$'
       or (v_row->>'rowNumber')::int < 1 then
      return private.transfer_reject(p_operation_id, 'rows', 'invalid_row');
    end if;
    v_rownum := (v_row->>'rowNumber')::int;
    if v_kind ? v_rownum::text
       or jsonb_typeof(v_row->'fingerprint') is distinct from 'string' or v_row->>'fingerprint' = ''
       or coalesce(v_row->>'outcome', '') not in ('imported', 'duplicate', 'possible_duplicate_skipped',
                                                  'unresolved_exercise', 'needs_confirmation')
       or ((v_row->>'outcome' = 'imported') <> (jsonb_typeof(v_row->'sourceCells') = 'array'
             and not exists (select 1 from jsonb_array_elements(v_row->'sourceCells') c
                             where jsonb_typeof(c) <> 'string')))
       or ((v_row->>'outcome' = 'unresolved_exercise') <> (jsonb_typeof(v_row->'unresolvedLabel') = 'string'
             and btrim(v_row->>'unresolvedLabel') <> '')) then
      return private.transfer_reject(p_operation_id, 'rows', 'invalid_row', v_rownum);
    end if;
    v_kind := v_kind || jsonb_build_object(v_rownum::text, v_row->>'outcome');
  end loop;
  if not exists (select 1 from jsonb_each_text(v_kind) k where k.value = 'imported') then     -- SM-5 row 9
    return private.transfer_reject(p_operation_id, 'rows', 'nothing_to_import');
  end if;

  if jsonb_typeof(coalesce(p_batch->'newExercises', '[]'::jsonb)) <> 'array' then
    return private.transfer_reject(p_operation_id, 'rows', 'invalid_new_exercise');
  end if;
  if jsonb_array_length(coalesce(p_batch->'newExercises', '[]'::jsonb)) > 5000 then      -- same cap as rows
    return private.transfer_reject(p_operation_id, 'rows', 'too_many');
  end if;
  for v_new in select * from jsonb_array_elements(coalesce(p_batch->'newExercises', '[]'::jsonb)) loop
    if jsonb_typeof(v_new) is distinct from 'object' or jsonb_typeof(v_new->'tempId') is distinct from 'string'
       or v_new->>'tempId' = '' or v_temp ? (v_new->>'tempId') or private.transfer_is_uuid(v_new->>'tempId')
       or jsonb_typeof(v_new->'name') is distinct from 'string'
       or private.strength_trim(normalize(v_new->>'name', NFC)) = '' then
      return private.transfer_reject(p_operation_id, 'rows', 'invalid_new_exercise');
    end if;
    v_temp := v_temp || jsonb_build_object(v_new->>'tempId', null);
  end loop;

  if jsonb_typeof(p_batch->'sessions') is distinct from 'array' or jsonb_array_length(p_batch->'sessions') = 0 then
    return private.transfer_reject(p_operation_id, 'rows', 'invalid_session');
  end if;
  for v_session in select * from jsonb_array_elements(p_batch->'sessions') loop
    if jsonb_typeof(v_session) is distinct from 'object' or not private.transfer_is_uuid(v_session->>'id')
       or (v_session->>'id')::uuid = any (v_session_ids)
       or private.strength_civil_date(v_session->>'sessionDate') is null
       or not private.valid_zone(v_session->>'entryZone')
       or jsonb_typeof(v_session->'sets') is distinct from 'array' or jsonb_array_length(v_session->'sets') = 0 then
      return private.transfer_reject(p_operation_id, 'rows', 'invalid_session');
    end if;
    v_session_ids := v_session_ids || (v_session->>'id')::uuid;
    v_n := 0;
    for v_set in select * from jsonb_array_elements(v_session->'sets') loop
      v_n := v_n + 1;
      v_rownum := case when jsonb_typeof(v_set->'rowNumber') = 'number' and coalesce(v_set->>'rowNumber', '') ~ '^[0-9]{1,9}$'
                       then (v_set->>'rowNumber')::int end;
      v_ref := v_set->>'exerciseRef';
      -- The value rules of private.strength_invalid_set (D-352, BR-015), with the exercise as an own id or a new one.
      if jsonb_typeof(v_set) is distinct from 'object' or not private.transfer_is_uuid(v_set->>'id')
         or (v_set->>'id') = any (v_set_ids)
         or v_rownum is null or (v_kind->>v_rownum::text) is distinct from 'imported' or v_carried ? v_rownum::text
         or coalesce(v_set->>'position', '') !~ '^[0-9]{1,9}$' or (v_set->>'position')::int <> v_n
         or coalesce(v_set->>'reps', '') !~ '^[0-9]{1,9}$' or (v_set->>'reps')::int < 1
         or coalesce(v_set->>'loadValue', '') !~ '^(0|[1-9][0-9]*)(\.[0-9]*[1-9])?$'
         or coalesce(v_set->>'loadUnit', '') not in ('kg', 'lb')
         or jsonb_typeof(v_set->'excludedFromComparison') is distinct from 'boolean'
         or not (v_temp ? coalesce(v_ref, '')
                 or (private.transfer_is_uuid(v_ref)
                     and exists (select 1 from public.strength_exercises
                                 where id = v_ref::uuid and client_id = auth.uid()))) then   -- T-120
        return private.transfer_reject(p_operation_id, 'rows', 'invalid_set', v_rownum);
      end if;
      v_set_ids := v_set_ids || (v_set->>'id');
      v_carried := v_carried || jsonb_build_object(v_rownum::text, true);
    end loop;
  end loop;
  if exists (select 1 from jsonb_each_text(v_kind) k where k.value = 'imported' and not v_carried ? k.key) then
    return private.transfer_reject(p_operation_id, 'rows', 'row_without_set');
  end if;
  -- Device-generated ids are never reused (D-401): another record with the id is a conflict, never an overwrite.
  if exists (select 1 from public.strength_sessions where id = any (v_session_ids))
     or exists (select 1 from public.strength_sets where id = any (v_set_ids::uuid[])) then
    return private.op_finish(p_operation_id, private.err('operation_conflict'));
  end if;

  -- 2 New exercises are created inside the import (UI-D12), reusing an existing one by name key (D-309, D-416).
  for v_new in select * from jsonb_array_elements(coalesce(p_batch->'newExercises', '[]'::jsonb)) loop
    v_name := private.strength_trim(normalize(v_new->>'name', NFC));
    select id into v_exercise from public.strength_exercises
     where client_id = auth.uid() and name_key = private.strength_name_key(v_name);
    if not found then
      insert into public.strength_exercises (client_id, name, name_key)
      values (auth.uid(), v_name, private.strength_name_key(v_name)) returning id into v_exercise;
    end if;
    v_temp := v_temp || jsonb_build_object(v_new->>'tempId', v_exercise);
  end loop;

  -- 3 The server is the authority on duplicates (BR-041): a fingerprint the caller already imported, or one imported
  -- earlier in this batch, becomes a duplicate and its set is dropped. The unique index is the final guard.
  for v_row in select x from jsonb_array_elements(p_batch->'rows') x order by (x->>'rowNumber')::int loop
    if v_row->>'outcome' = 'imported'
       and (v_row->>'fingerprint' = any (v_seen)
            or exists (select 1 from public.transfer_import_rows r where r.client_id = auth.uid()
                       and r.outcome = 'imported' and r.fingerprint = v_row->>'fingerprint')) then
      v_final := v_final || jsonb_build_object(v_row->>'rowNumber', 'duplicate');
    else
      v_final := v_final || jsonb_build_object(v_row->>'rowNumber', v_row->>'outcome');
      if v_row->>'outcome' = 'imported' then v_seen := v_seen || (v_row->>'fingerprint'); end if;
    end if;
  end loop;

  -- 4 Sessions grouped on the device by date and source session (D-333), source 'imported'; a session left without
  -- a set is dropped; positions are renumbered 1..n. Imported loads are kept as recorded and feed resume-last-set;
  -- the convention is not captured (OPEN-306), so the client marks them excluded from comparison (D-346, BR-035).
  v_session_ids := '{}';
  for v_session in select * from jsonb_array_elements(p_batch->'sessions') loop
    if not exists (select 1 from jsonb_array_elements(v_session->'sets') s
                   where v_final->>(s->>'rowNumber') = 'imported') then
      continue;
    end if;
    v_session_id := (v_session->>'id')::uuid;
    insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
    values (v_session_id, auth.uid(), (v_session->>'sessionDate')::date, v_session->>'entryZone', 'imported',
            p_operation_id);
    v_session_ids := v_session_ids || v_session_id;
    v_pos := 0;
    for v_set in select s from jsonb_array_elements(v_session->'sets') s order by (s->>'position')::int loop
      if v_final->>(v_set->>'rowNumber') <> 'imported' then continue; end if;
      v_pos := v_pos + 1;
      v_set_id := (v_set->>'id')::uuid;
      v_ref := v_set->>'exerciseRef';
      insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps,
        excluded_from_comparison)
      values (v_set_id, v_session_id, auth.uid(),
              case when v_temp ? v_ref then (v_temp->>v_ref)::uuid else v_ref::uuid end, v_pos,
              (v_set->>'loadValue')::numeric, v_set->>'loadUnit', (v_set->>'reps')::int,
              (v_set->>'excludedFromComparison')::boolean);
      v_lineage := v_lineage || jsonb_build_object(v_set->>'rowNumber',
        jsonb_build_object('sessionId', v_session_id, 'setId', v_set_id));
    end loop;
  end loop;

  -- 5 The batch with its recomputed counts, then every row with its outcome and lineage (source row reference).
  select jsonb_build_object(
      'rowCount', count(*),
      'importedCount', count(*) filter (where value = 'imported'),
      'duplicateCount', count(*) filter (where value = 'duplicate'),
      'possibleDuplicateSkippedCount', count(*) filter (where value = 'possible_duplicate_skipped'),
      'unresolvedCount', count(*) filter (where value = 'unresolved_exercise'),
      'needsConfirmationCount', count(*) filter (where value = 'needs_confirmation'))
    into v_counts from jsonb_each_text(v_final);
  insert into public.transfer_import_batches (id, client_id, file_fingerprint, delimiter, date_order, decimal_mark,
    column_mapping, row_count, imported_count, duplicate_count, possible_duplicate_skipped_count, unresolved_count,
    needs_confirmation_count, operation_id)
  values (v_batch_id, auth.uid(), p_batch->>'fileFingerprint', p_batch#>>'{format,delimiter}',
    p_batch#>>'{format,dateOrder}', p_batch#>>'{format,decimalMark}', p_batch->'columnMapping',
    (v_counts->>'rowCount')::int, (v_counts->>'importedCount')::int, (v_counts->>'duplicateCount')::int,
    (v_counts->>'possibleDuplicateSkippedCount')::int, (v_counts->>'unresolvedCount')::int,
    (v_counts->>'needsConfirmationCount')::int, p_operation_id);
  insert into public.transfer_import_rows (batch_id, row_number, client_id, fingerprint, outcome, source_cells,
    unresolved_label, session_id, set_id)
  select v_batch_id, (x->>'rowNumber')::int, auth.uid(), x->>'fingerprint', v_final->>(x->>'rowNumber'),
         case when v_final->>(x->>'rowNumber') = 'imported' then x->'sourceCells' end,
         case when x->>'outcome' = 'unresolved_exercise' then btrim(x->>'unresolvedLabel') end,
         (v_lineage#>>array[x->>'rowNumber', 'sessionId'])::uuid, (v_lineage#>>array[x->>'rowNumber', 'setId'])::uuid
  from jsonb_array_elements(p_batch->'rows') x;

  -- 6 One pilot event with ids and counts only (BR-044).
  perform private.record_event('import_batch_confirmed', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'batch_id', v_batch_id), jsonb_build_object('row_count', (v_counts->>'rowCount')::int,
    'imported_count', (v_counts->>'importedCount')::int, 'duplicate_count', (v_counts->>'duplicateCount')::int,
    'unresolved_count', (v_counts->>'unresolvedCount')::int));
  return private.op_finish(p_operation_id, private.ok(v_counts || jsonb_build_object(
    'batchId', v_batch_id,
    'sessionIds', to_jsonb(v_session_ids),
    'unresolvedLabels', coalesce((select jsonb_agg(distinct btrim(x->>'unresolvedLabel'))
                                  from jsonb_array_elements(p_batch->'rows') x
                                  where x->>'outcome' = 'unresolved_exercise'), '[]'::jsonb))));
end $$;

create or replace function public.strength_list_sessions(p_from date, p_to date, p_limit integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when p_limit < 0 then
    jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'invalid', 'field', 'limit', 'code', 'negative'))
  else (
  select coalesce(jsonb_agg(x.j order by x.session_date desc, x.confirmed_at desc), '[]'::jsonb)
  from (
    select s.session_date, s.confirmed_at,
      jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
        'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
        'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
            'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text,
            'loadUnit', t.load_unit, 'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison,
            'groupId', t.group_id, 'isWarmup', t.is_warmup)
            order by t.position)
          from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
          where t.session_id = s.id), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.client_id = (select auth.uid()) and s.deleted_at is null
      and (p_from is null or s.session_date >= p_from) and (p_to is null or s.session_date <= p_to)
    order by s.session_date desc, s.confirmed_at desc
    limit case when p_limit >= 0 then p_limit end      -- a negative value never reaches LIMIT (2201W)
  ) x) end;
$$;

create or replace function public.strength_list_exercise_sessions(p_exercise_id uuid, p_limit integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when p_limit < 0 then
    jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'invalid', 'field', 'limit', 'code', 'negative'))
  else (
  select coalesce(jsonb_agg(x.j order by x.session_date desc, x.confirmed_at desc), '[]'::jsonb)
  from (
    select s.session_date, s.confirmed_at,
      jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
        'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
        'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
            'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text,
            'loadUnit', t.load_unit, 'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison,
            'groupId', t.group_id, 'isWarmup', t.is_warmup)
            order by t.position)
          from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
          where t.session_id = s.id and t.exercise_id = p_exercise_id), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.client_id = (select auth.uid()) and s.deleted_at is null
      and exists (select 1 from public.strength_sets t
        where t.session_id = s.id and t.client_id = s.client_id and t.exercise_id = p_exercise_id)
    order by s.session_date desc, s.confirmed_at desc
    limit case when p_limit >= 0 then p_limit end      -- a negative value never reaches LIMIT (2201W)
  ) x) end;
$$;

create or replace function public.strength_list_client_sessions(p_client_id uuid, p_from date, p_to date, p_limit integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when p_limit < 0 then
    jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'invalid', 'field', 'limit', 'code', 'negative'))
  else (
  select coalesce(jsonb_agg(x.j order by x.session_date desc, x.confirmed_at desc), '[]'::jsonb)
  from (
    select s.session_date, s.confirmed_at,
      jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
        'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
        'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
            'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text,
            'loadUnit', t.load_unit, 'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison,
            'effort', t.effort)
            order by t.position)
          from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
          where t.session_id = s.id), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.client_id = p_client_id and s.deleted_at is null
      and (p_from is null or s.session_date >= p_from) and (p_to is null or s.session_date <= p_to)
    order by s.session_date desc, s.confirmed_at desc
    limit case when p_limit >= 0 then p_limit end      -- a negative value never reaches LIMIT (2201W)
  ) x) end;
$$;

-- Exposed functions of this group (§4.8, D-438): restated as the last statements.
grant execute on function public.transfer_import_batch(uuid, jsonb) to authenticated;
grant execute on function public.strength_list_sessions(date, date, integer) to authenticated;
grant execute on function public.strength_list_exercise_sessions(uuid, integer) to authenticated;
grant execute on function public.strength_list_client_sessions(uuid, date, date, integer) to authenticated;
