-- transfer_import (WP-063, WP-064; F-023 Sheets CSV import). Source: docs/flow-04/data-model.md §4.7
-- (transfer_import_batches, transfer_import_rows, transfer_import_candidates, transfer_import_batch), SM-5, BR-019,
-- BR-038..BR-041, D-333, D-346, D-417.
-- Lineage lives in transfer (rows point to sessions and sets), so strength never references transfer (D-417).
-- Deviation from §4.7, recorded in the WP-063 report: the candidate read returns jsonb in the C-TR-04 shape
-- ({importedFingerprints, loggedOn}) instead of a row set, as the strength reads do (D-408 note in 20261210000220).
-- The import inserts strength rows with the same value checks as strength_finish_session (data-model.md §5); every
-- check runs before the first write, so a rejected batch stores nothing but its operation receipt (SM-5 row 20).

create table public.transfer_import_batches (
  id                                uuid primary key default gen_random_uuid(),
  client_id                         uuid not null references public.identity_profiles (id) on delete cascade,
  file_fingerprint                  text not null,
  delimiter                         text not null check (delimiter in ('comma', 'semicolon', 'tab')),
  date_order                        text not null check (date_order in ('dmy', 'mdy', 'ymd')),
  decimal_mark                      text not null check (decimal_mark in ('point', 'comma')),
  column_mapping                    jsonb not null check (jsonb_typeof(column_mapping) = 'object'),
  row_count                         integer not null check (row_count >= 0),
  imported_count                    integer not null check (imported_count >= 0),
  duplicate_count                   integer not null check (duplicate_count >= 0),
  possible_duplicate_skipped_count  integer not null check (possible_duplicate_skipped_count >= 0),
  unresolved_count                  integer not null check (unresolved_count >= 0),
  needs_confirmation_count          integer not null check (needs_confirmation_count >= 0),
  confirmed_at                      timestamptz not null default now(),
  operation_id                      uuid not null unique,
  unique (id, client_id),
  check (row_count = imported_count + duplicate_count + possible_duplicate_skipped_count
                     + unresolved_count + needs_confirmation_count)
);

create table public.transfer_import_rows (
  batch_id          uuid not null,
  row_number        integer not null check (row_number >= 1),
  client_id         uuid not null,
  fingerprint       text not null,
  outcome           text not null check (outcome in ('imported', 'duplicate', 'possible_duplicate_skipped',
                                                     'unresolved_exercise', 'needs_confirmation')),
  source_cells      jsonb,
  unresolved_label  text,
  session_id        uuid references public.strength_sessions (id) on delete set null,
  set_id            uuid references public.strength_sets (id) on delete set null,
  primary key (batch_id, row_number),
  foreign key (batch_id, client_id) references public.transfer_import_batches (id, client_id) on delete cascade,
  check ((outcome = 'imported') = (source_cells is not null)),
  check ((outcome = 'unresolved_exercise') = (unresolved_label is not null))
);
create unique index transfer_import_rows_fingerprint_once
  on public.transfer_import_rows (client_id, fingerprint) where outcome = 'imported';   -- BR-041, AC-F023-07
create index transfer_import_rows_session on public.transfer_import_rows (session_id) where session_id is not null;
create index transfer_import_rows_set on public.transfer_import_rows (set_id) where set_id is not null;

alter table public.transfer_import_batches enable row level security;
alter table public.transfer_import_rows    enable row level security;
grant select on public.transfer_import_batches, public.transfer_import_rows to authenticated;
create policy transfer_import_batches_owner on public.transfer_import_batches for select to authenticated
  using (client_id = (select auth.uid()));
create policy transfer_import_rows_owner on public.transfer_import_rows for select to authenticated
  using (client_id = (select auth.uid()));

-- C-TR-04 getImportCandidates (AC-F023-07, AC-F023-08): which of the given fingerprints the caller already imported,
-- and which (date, exercise) pairs hold a manually logged set on the given dates. A read: it stores nothing.
create function public.transfer_import_candidates(p_fingerprints text[], p_dates date[])
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'importedFingerprints', coalesce((
      select jsonb_agg(distinct r.fingerprint)
      from public.transfer_import_rows r
      where r.client_id = (select auth.uid()) and r.outcome = 'imported'
        and r.fingerprint = any (coalesce(p_fingerprints, '{}'))), '[]'::jsonb),
    'loggedOn', coalesce((
      select jsonb_agg(jsonb_build_object('date', x.session_date, 'exerciseId', x.exercise_id)
                       order by x.session_date, x.exercise_id)
      from (select distinct s.session_date, t.exercise_id
            from public.strength_sessions s join public.strength_sets t on t.session_id = s.id
            where s.client_id = (select auth.uid()) and s.deleted_at is null and s.source = 'logged'
              and s.session_date = any (coalesce(p_dates, '{}'))) x), '[]'::jsonb));
$$;

create function private.transfer_is_uuid(p text) returns boolean language sql immutable set search_path = '' as
  $$ select coalesce(p, '') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' $$;

create function private.transfer_reject(p_operation_id uuid, p_field text, p_code text, p_row integer default null)
returns jsonb language sql security definer set search_path = '' as $$
  select private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object('field', p_field, 'code', p_code)
    || case when p_row is null then '{}'::jsonb else jsonb_build_object('rowNumber', p_row) end));
$$;

-- C-TR-06 importWorkouts (F-023 step 6, SM-5 rows 9-12 and 20, BR-019, BR-041, D-333, D-346, UI-D12).
-- p_batch: {fileFingerprint, format: {delimiter, dateOrder, decimalMark}, columnMapping,
--           newExercises: [{tempId, name}], sessions: [{id, sessionDate, entryZone,
--           sets: [{id, exerciseRef, position, loadValue, loadUnit, reps, excludedFromComparison, rowNumber}]}],
--           rows: [{rowNumber, fingerprint, outcome, sourceCells?, unresolvedLabel?}]}
create function public.transfer_import_batch(p_operation_id uuid, p_batch jsonb)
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
       or btrim(normalize(v_new->>'name', NFC)) = '' then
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
    v_name := btrim(normalize(v_new->>'name', NFC));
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

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.transfer_import_candidates(text[], date[]) to authenticated;
grant execute on function public.transfer_import_batch(uuid, jsonb) to authenticated;
