-- G-122: the exercise name key and the stored name trim the white space that the device trims. The server used `btrim`
-- (U+0020 only) while the device `String.prototype.trim` also strips tab, line breaks, vertical tab, form feed, NBSP and
-- the Unicode space separators; a name sent to the RPC directly ("Squat\t") got a key the device did not match, and "\t"
-- passed as non-empty. `private.strength_trim` strips the same set as ECMAScript `trim` (WhiteSpace and
-- LineTerminator); `strength_name_key`, `strength_create_exercise`, `strength_rename_exercise` and the exercise
-- creation inside `transfer_import_batch` use it (D-416, C-ST-26). The bodies below are the earlier ones with only
-- that call changed. Forward-only (QG-10): the earlier migrations are not edited.

create function private.strength_trim(p_text text) returns text language sql immutable set search_path = '' as
  $$ select regexp_replace(p_text, '^[\t\n\v\f\r    -     　﻿]+|[\t\n\v\f\r    -     　﻿]+$', '', 'g') $$;

create or replace function private.strength_name_key(p_name text) returns text language sql immutable set search_path = '' as
  $$ select lower(normalize(private.strength_trim(p_name), NFC)) $$;

-- Keys stored before this migration are recomputed where the new key differs, no other exercise of the owner already
-- holds it and, among exercises that would share it, only the oldest takes it (the unique key per owner, D-309, is
-- never broken by this update).
update public.strength_exercises e
   set name_key = c.new_key
  from (select id, client_id, private.strength_name_key(name) as new_key,
               row_number() over (partition by client_id, private.strength_name_key(name) order by created_at, id) as n
          from public.strength_exercises) c
 where e.id = c.id and c.n = 1 and e.name_key is distinct from c.new_key
   and not exists (select 1 from public.strength_exercises o
                    where o.client_id = e.client_id and o.id <> e.id and o.name_key = c.new_key);

create or replace function public.strength_create_exercise(p_operation_id uuid, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; e public.strength_exercises;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_create_exercise', jsonb_build_object('name', p_name));
  if v_prior is not null then return v_prior; end if;

  v_name := private.strength_trim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then                                                        -- F-007 E1
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  v_key := private.strength_name_key(v_name);
  select * into e from public.strength_exercises where client_id = auth.uid() and name_key = v_key;
  if found then
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'exercise', private.strength_exercise_json(e), 'created', false)));
  end if;
  insert into public.strength_exercises (client_id, name, name_key) values (auth.uid(), v_name, v_key)
  returning * into e;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'exercise', private.strength_exercise_json(e), 'created', true)));
end $$;

create or replace function public.strength_rename_exercise(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
  p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; e public.strength_exercises; v_other uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_rename_exercise', jsonb_build_object(
    'exercise_id', p_exercise_id, 'base_revision', p_base_revision, 'name', p_name));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_name := private.strength_trim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  select * into e from public.strength_exercises where id = p_exercise_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if e.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', e.revision, 'current', private.strength_exercise_json(e))));
  end if;
  v_key := private.strength_name_key(v_name);
  select id into v_other from public.strength_exercises
   where client_id = auth.uid() and name_key = v_key and id <> e.id;
  if found then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'name', 'code', 'name_taken', 'existingId', v_other)));
  end if;
  update public.strength_exercises set name = v_name, name_key = v_key, revision = revision + 1
   where id = e.id returning * into e;
  return private.op_finish(p_operation_id, private.ok(private.strength_exercise_json(e)));
end $$;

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
     or exists (select 1 from public.strength_sets where id::text = any (v_set_ids)) then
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
