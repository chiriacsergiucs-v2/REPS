-- Sheets CSV import (WP-063, WP-064; F-023): T-113, T-114, T-115, T-116 (server half), T-118, T-120, T-222 (server
-- half), T-234 and T-070 (C-TR-04 transfer_import_candidates, C-TR-06 transfer_import_batch; BR-016, BR-019,
-- BR-038..BR-041, D-333, D-346, UI-D12). FX-06 import rows are built here; synthetic accounts only.
begin;
\ir _helpers.psql
select plan(46);

select tap.new_account('7a000000-0000-4000-8000-000000000001', 'ic@example.test');
select tap.new_account('7a000000-0000-4000-8000-000000000002', 'io@example.test');
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('7a0e0000-0000-4000-8000-000000000001', '7a000000-0000-4000-8000-000000000001', 'Ramat cu bara', 'ramat cu bara'),
  ('7a0e0000-0000-4000-8000-000000000002', '7a000000-0000-4000-8000-000000000002', 'Genuflexiuni', 'genuflexiuni');

create function tap.st(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql)->'value';
$$;
create function tap.import(p_sub uuid, p_op uuid, p_batch jsonb) returns jsonb language sql as $$
  select tap.st(p_sub, format('select public.transfer_import_batch(%L::uuid, %L::jsonb)', p_op, p_batch));
$$;
create function tap.candidates(p_sub uuid, p_fps text[], p_dates date[]) returns jsonb language sql as $$
  select tap.st(p_sub, format('select public.transfer_import_candidates(%L::text[], %L::date[])', p_fps, p_dates));
$$;
-- One import set and one import row (FX-06).
create function tap.iset(p_id text, p_row int, p_ref text, p_pos int, p_load text, p_reps int, p_unit text default 'kg')
returns jsonb language sql as $$
  select jsonb_build_object('id', p_id, 'exerciseRef', p_ref, 'position', p_pos, 'loadValue', p_load,
    'loadUnit', p_unit, 'reps', p_reps, 'excludedFromComparison', true, 'rowNumber', p_row);
$$;
create function tap.irow(p_row int, p_fp text, p_outcome text, p_label text default null) returns jsonb
language sql as $$
  select jsonb_build_object('rowNumber', p_row, 'fingerprint', p_fp, 'outcome', p_outcome)
    || case when p_outcome = 'imported' then jsonb_build_object('sourceCells', jsonb_build_array('c', p_fp)) else '{}' end
    || case when p_label is null then '{}'::jsonb else jsonb_build_object('unresolvedLabel', p_label) end;
$$;
create function tap.batch(p_sessions jsonb, p_rows jsonb, p_new jsonb default '[]') returns jsonb language sql as $$
  select jsonb_build_object('fileFingerprint', repeat('ab', 32),
    'format', jsonb_build_object('delimiter', 'semicolon', 'dateOrder', 'dmy', 'decimalMark', 'comma'),
    'columnMapping', jsonb_build_object('date', 0, 'exercise', 1, 'load', 2, 'unit', jsonb_build_object('fixed', 'kg'),
      'reps', 3),
    'newExercises', p_new, 'sessions', p_sessions, 'rows', p_rows);
$$;
create function tap.session(p_id text, p_date text, p_sets jsonb) returns jsonb language sql as $$
  select jsonb_build_object('id', p_id, 'sessionDate', p_date, 'entryZone', 'Europe/Bucharest', 'sets', p_sets);
$$;
create function tap.sets_of(p_client uuid) returns int language sql as
  $$ select count(*)::int from public.strength_sets where client_id = p_client $$;

\set c '''7a000000-0000-4000-8000-000000000001'''
\set o '''7a000000-0000-4000-8000-000000000002'''
\set row '''7a0e0000-0000-4000-8000-000000000001'''

-- TV-035: a manual session on 2026-12-07 (barbell row 30 kg × 8) is confirmed first.
select is(tap.st(:c, format('select public.strength_finish_session(%L::uuid, %L::jsonb)',
  '7a0f0000-0000-4000-8000-000000000001', jsonb_build_object('id', '7a500000-0000-4000-8000-000000000001',
  'sessionDate', '2026-12-07', 'entryZone', 'Europe/Bucharest', 'sets', jsonb_build_array(jsonb_build_object(
  'id', '7a5e0000-0000-4000-8000-000000000001', 'exerciseId', :row, 'position', 1, 'loadValue', '30',
  'loadUnit', 'kg', 'reps', 8)))))#>>'{ok}', 'true', 'FX-04 a manual session on 2026-12-07 is confirmed');

-- T-116 server half / AC-F023-08: the candidate read names the manual (date, exercise) and stores nothing.
select is(tap.candidates(:c, '{}', '{2026-12-07,2026-12-01}'),
  jsonb_build_object('importedFingerprints', '[]'::jsonb, 'loggedOn',
    jsonb_build_array(jsonb_build_object('date', '2026-12-07', 'exerciseId', :row))),
  'T-116 AC-F023-08 the candidates list the manually logged exercise on a covered date');
select is((select count(*)::int from public.transfer_import_batches) + (select count(*)::int from
  public.transfer_import_rows where client_id = :c), 0, 'T-116 the candidate read stores nothing');

-- File A: row 1 a header (needs confirmation), row 2 barbell row on 2026-12-01 25 kg × 8, row 3 a new exercise
-- "Îndreptări" on 2026-12-05 5 kg × 8 (TV-034), row 4 "Ramat cu haltera" left unlinked, row 5 a possible duplicate
-- left aside, row 6 a second barbell row set on 2026-12-01.
create temp table file_a as select tap.batch(
  jsonb_build_array(
    tap.session('7a510000-0000-4000-8000-000000000001', '2026-12-01', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000001', 2, :row, 1, '25', 8),
      tap.iset('7a5f0000-0000-4000-8000-000000000002', 6, :row, 2, '27.5', 6))),
    tap.session('7a510000-0000-4000-8000-000000000002', '2026-12-05', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000003', 3, 'new:0', 1, '5', 8)))),
  jsonb_build_array(tap.irow(1, 'fa1', 'needs_confirmation'), tap.irow(2, 'fa2', 'imported'),
    tap.irow(3, 'fa3', 'imported'), tap.irow(4, 'fa4', 'unresolved_exercise', 'Ramat cu haltera'),
    tap.irow(5, 'fa5', 'possible_duplicate_skipped'), tap.irow(6, 'fa6', 'imported')),
  jsonb_build_array(jsonb_build_object('tempId', 'new:0', 'name', ' Îndreptări '))) as b;

-- T-222 session expiry: an unauthenticated call stores nothing, and the same operation id imports after sign-in.
select is(tap.as_role('authenticated', null, format('select public.transfer_import_batch(%L::uuid, %L::jsonb)',
    '7a0f0000-0000-4000-8000-0000000000a1', (select b from file_a)))#>>'{value,error,kind}', 'unauthenticated',
  'T-222 SM-5 row 22 an expired session is answered unauthenticated');
select is((select count(*)::int from public.platform_operations where operation_id = '7a0f0000-0000-4000-8000-0000000000a1'),
  0, 'T-222 the unauthenticated call keeps no receipt, so the same id can be retried');

create temp table result_a as select tap.import(:c, '7a0f0000-0000-4000-8000-0000000000a1', (select b from file_a)) as r;
select is((select r#>>'{ok}' from result_a), 'true', 'T-222 SM-5 row 23 the retry with the same id after sign-in imports');
select is((select (r->'value') - 'batchId' - 'sessionIds' from result_a), '{"rowCount": 6, "importedCount": 3,
  "duplicateCount": 0, "possibleDuplicateSkippedCount": 1, "unresolvedCount": 1, "needsConfirmationCount": 1,
  "unresolvedLabels": ["Ramat cu haltera"]}'::jsonb, 'T-113 AC-F023-05 the summary counts and lists the unlinked label');
select is((select jsonb_array_length(r#>'{value,sessionIds}') from result_a), 2,
  'D-333 sets are grouped into one session per date');

-- T-113 / AC-F023-05: the unlinked label's row never becomes a set and no exercise is created for it.
select is((select count(*)::int from public.strength_exercises where client_id = :c and name_key = 'ramat cu haltera'),
  0, 'T-113 no exercise is created for the unlinked label');
select is(tap.sets_of(:c), 4, 'T-113 only the three linked rows became sets (one manual set before)');
select is((select unresolved_label || '|' || coalesce(set_id::text, 'none') from public.transfer_import_rows
            where client_id = :c and row_number = 4), 'Ramat cu haltera|none',
  'T-113 the unresolved row keeps its label and points at no set');

-- UI-D12: the new exercise is created inside the import, trimmed and NFC.
select is((select count(*)::int from public.strength_exercises where client_id = :c and name = 'Îndreptări'), 1,
  'UI-D12 the new exercise is created by the import');

-- T-114 / AC-F023-06: history orders sessions by date and the set values equal the confirmed interpretation.
select is((select jsonb_agg(jsonb_build_array(x->>'sessionDate', x->>'source',
            (select jsonb_agg(jsonb_build_array(s->>'loadValue', s->>'loadUnit', s->'reps', s->'position'))
               from jsonb_array_elements(x->'sets') s)))
          from jsonb_array_elements(tap.st(:c, 'select public.strength_list_sessions(null, null)')) x),
  '[["2026-12-07", "logged", [["30", "kg", 8, 1]]], ["2026-12-05", "imported", [["5", "kg", 8, 1]]],
    ["2026-12-01", "imported", [["25", "kg", 8, 1], ["27.5", "kg", 6, 2]]]]'::jsonb,
  'T-114 AC-F023-06 sessions newest first with the confirmed values and source "imported"');
select is((select count(*)::int from public.strength_sets t join public.strength_sessions s on s.id = t.session_id
            where s.client_id = :c and s.source = 'imported' and t.excluded_from_comparison), 3,
  'D-346 imported sets are kept as recorded and excluded from comparison (convention unknown, OPEN-306)');

-- Lineage in transfer (D-417): imported rows point at their session and set and keep the original cells.
select is((select count(*)::int from public.transfer_import_rows where client_id = :c and outcome = 'imported'
            and session_id is not null and set_id is not null and source_cells is not null), 3,
  'D-417 each imported row keeps its source cells and points at its session and set');
select is((select count(*)::int from public.measurement_events where event_type = 'import_batch_confirmed'
            and actor_id = :c and attrs = '{"row_count": 6, "imported_count": 3, "duplicate_count": 0,
            "unresolved_count": 1}'::jsonb), 1, 'F-013 one import_batch_confirmed event with counts only');

-- T-234 / TV-034, AC-F023-09: the imported set prefills as recorded "from 5 Dec".
select is(tap.st(:c, format('select public.strength_resume_set(%L::uuid)',
    (select id from public.strength_exercises where client_id = :c and name = 'Îndreptări'))) - 'sessionId',
  '{"sessionDate": "2026-12-05", "loadValue": "5", "loadUnit": "kg", "reps": 8}'::jsonb,
  'T-234 AC-F023-09 TV-034 the imported set prefills 5 kg × 8 from 2026-12-05');
-- T-234 / TV-035: the manual 2026-12-07 session wins over the 2026-12-01 import confirmed later.
select is(tap.st(:c, format('select public.strength_resume_set(%L::uuid)', :row)) - 'sessionId',
  '{"sessionDate": "2026-12-07", "loadValue": "30", "loadUnit": "kg", "reps": 8}'::jsonb,
  'T-234 TV-035 session date wins over confirmation time');
-- T-070: the unresolved and needs-confirmation rows never became sets, so prefill can never return them.
select is((select count(*)::int from public.transfer_import_rows where client_id = :c
            and outcome in ('unresolved_exercise', 'needs_confirmation', 'possible_duplicate_skipped')
            and set_id is null and source_cells is null), 3,
  'T-070 rows left unresolved, unconfirmed or aside are no sets and keep no cells');
-- T-070 (G-036): an unresolved row cannot reach strength_sets at all, so strength_resume_set (which reads only
-- strength_sets) can never prefill from one. The import refuses a set that carries an unresolved row or has no resolved
-- unit, and the table itself cannot hold a set without an exercise or with another unit.
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000d1', tap.batch(jsonb_build_array(
    tap.session('7a540000-0000-4000-8000-000000000001', '2026-11-25', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000051', 1, :row, 1, '20', 5),
      tap.iset('7a5f0000-0000-4000-8000-000000000052', 2, :row, 2, '20', 5)))),
    jsonb_build_array(tap.irow(1, 'fe1', 'unresolved_exercise', 'Ramat cu haltera'), tap.irow(2, 'fe2', 'imported'))))
    ->'error', '{"kind": "invalid", "field": "rows", "code": "invalid_set", "rowNumber": 1}'::jsonb,
  'T-070 a set that carries an unresolved-exercise row is rejected');
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000d2', tap.batch(jsonb_build_array(
    tap.session('7a540000-0000-4000-8000-000000000002', '2026-11-25', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000053', 1, :row, 1, '20', 5, null)))),
    jsonb_build_array(tap.irow(1, 'fe3', 'imported'))))->'error',
  '{"kind": "invalid", "field": "rows", "code": "invalid_set", "rowNumber": 1}'::jsonb,
  'T-070 a set with an unresolved unit is rejected');
select is(tap.sets_of(:c), 4, 'T-070 the two rejected imports stored no set');
select throws_ok($$ insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value,
    load_unit, reps) values (gen_random_uuid(), '7a510000-0000-4000-8000-000000000001',
    '7a000000-0000-4000-8000-000000000001', null, 9, 20, 'kg', 5) $$, '23502', null,
  'T-070 the schema cannot hold a set without a resolved exercise');
select throws_ok($$ insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value,
    load_unit, reps) values (gen_random_uuid(), '7a510000-0000-4000-8000-000000000001',
    '7a000000-0000-4000-8000-000000000001', '7a0e0000-0000-4000-8000-000000000001', 9, 20, 'buc', 5) $$, '23514', null,
  'T-070 the schema cannot hold a set with a unit other than kg or lb');
-- The client later adds the exercise the unresolved label named: prefill still finds nothing for it.
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('7a0e0000-0000-4000-8000-000000000003', '7a000000-0000-4000-8000-000000000001', 'Ramat cu haltera', 'ramat cu haltera');
select is(tap.st(:c, 'select public.strength_resume_set(''7a0e0000-0000-4000-8000-000000000003''::uuid)'), 'null'::jsonb,
  'T-070 strength_resume_set never returns the unresolved row, even once its label exists as an exercise');

-- T-118 / BR-019: a timeout retry with the same id and payload returns the first result and imports once.
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000a1', (select b from file_a)), (select r from result_a),
  'T-118 the retry with the same operation id returns the first result');
select is(tap.sets_of(:c), 4, 'T-118 the retry added no set');
select is((select count(*)::int from public.transfer_import_batches where client_id = :c), 1,
  'T-118 one batch for the operation');
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000a1', tap.batch('[]', '[]'))#>>'{error,kind}',
  'operation_conflict', 'BR-019 the same id with another payload is a conflict');

-- T-116 / AC-F023-07: the candidates now name the imported fingerprints.
select is(tap.candidates(:c, '{fa2,fa3,fa4,zz}', '{}')->'importedFingerprints', '["fa2", "fa3"]'::jsonb,
  'T-116 BR-041 imported fingerprints are returned; unresolved and unknown ones are not');

-- T-115 / AC-F023-07: file B (two rows, all imported) imported twice adds 0 sets the second time and counts every row
-- as a duplicate, even when the device thought they were ready (the server re-checks, BR-041).
create temp table file_b_sessions as select jsonb_build_array(
  tap.session('7a520000-0000-4000-8000-000000000001', '2026-11-30', jsonb_build_array(
    tap.iset('7a5f0000-0000-4000-8000-000000000011', 1, :row, 1, '20', 10),
    tap.iset('7a5f0000-0000-4000-8000-000000000012', 2, :row, 2, '20', 10)))) as s;
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000b1', tap.batch((select s from file_b_sessions),
    jsonb_build_array(tap.irow(1, 'fb1', 'imported'), tap.irow(2, 'fb2', 'imported'))))#>>'{value,importedCount}', '2',
  'T-115 the first import of file B adds two sets');
select is((tap.import(:c, '7a0f0000-0000-4000-8000-0000000000b2', tap.batch(jsonb_build_array(
    tap.session('7a520000-0000-4000-8000-000000000002', '2026-11-30', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000021', 1, :row, 1, '20', 10),
      tap.iset('7a5f0000-0000-4000-8000-000000000022', 2, :row, 2, '20', 10)))),
    jsonb_build_array(tap.irow(1, 'fb1', 'imported'), tap.irow(2, 'fb2', 'imported'))))->'value')
    - 'batchId' - 'unresolvedLabels',
  '{"rowCount": 2, "importedCount": 0, "duplicateCount": 2, "possibleDuplicateSkippedCount": 0,
    "unresolvedCount": 0, "needsConfirmationCount": 0, "sessionIds": []}'::jsonb,
  'T-115 AC-F023-07 the second import adds 0 sets and the duplicate count equals the row count');
select is(tap.sets_of(:c), 6, 'T-115 no set was added by the second import');
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000b3', tap.batch(jsonb_build_array(
    tap.session('7a520000-0000-4000-8000-000000000003', '2026-11-29', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000031', 1, :row, 1, '15', 10),
      tap.iset('7a5f0000-0000-4000-8000-000000000032', 2, :row, 2, '15', 10)))),
    jsonb_build_array(tap.irow(1, 'fc1', 'imported'), tap.irow(2, 'fc1', 'imported'))))#>>'{value,duplicateCount}',
  '1', 'BR-041 a fingerprint repeated inside one file is imported once');

-- T-120: rows for another account's exercise and rows that break the set rules are rejected; nothing is stored.
create temp table before_reject as select tap.sets_of(:c) as n,
  (select count(*)::int from public.transfer_import_batches) as batches,
  (select count(*)::int from public.strength_exercises where client_id = :c) as exercises;
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000c1', tap.batch(jsonb_build_array(
    tap.session('7a530000-0000-4000-8000-000000000001', '2026-11-20', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000041', 1, '7a0e0000-0000-4000-8000-000000000002', 1, '20', 5)))),
    jsonb_build_array(tap.irow(1, 'fd1', 'imported'))))->'error',
  '{"kind": "invalid", "field": "rows", "code": "invalid_set", "rowNumber": 1}'::jsonb,
  'T-120 TH-020 a row naming another account''s exercise is rejected');
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000c2', tap.batch(jsonb_build_array(
    tap.session('7a530000-0000-4000-8000-000000000002', '2026-11-20', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000042', 1, 'new:0', 1, '20', 0)))),
    jsonb_build_array(tap.irow(1, 'fd2', 'imported')),
    jsonb_build_array(jsonb_build_object('tempId', 'new:0', 'name', 'Fandări'))))->'error'->>'code', 'invalid_set',
  'T-120 D-352 a row with 0 repetitions is rejected');
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000c3', tap.batch(jsonb_build_array(
    tap.session('7a530000-0000-4000-8000-000000000003', '2026-11-20', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000043', 1, :row, 1, '-5', 5)))),
    jsonb_build_array(tap.irow(1, 'fd3', 'imported'))))->'error'->>'code', 'invalid_set',
  'T-120 D-352 a negative load is rejected');
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000c4', tap.batch(jsonb_build_array(
    tap.session('7a500000-0000-4000-8000-000000000001', '2026-11-20', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000044', 1, :row, 1, '5', 5)))),
    jsonb_build_array(tap.irow(1, 'fd4', 'imported'))))->'error'->>'kind', 'operation_conflict',
  'D-401 a session id that already exists is never overwritten');
select is((select jsonb_build_array(tap.sets_of(:c), (select count(*)::int from public.transfer_import_batches),
            (select count(*)::int from public.strength_exercises where client_id = :c))),
  (select jsonb_build_array(n, batches, exercises) from before_reject),
  'T-222 SM-5 row 20 a rejected import stores no set, batch or new exercise');
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000c5', tap.batch(jsonb_build_array(
    tap.session('7a530000-0000-4000-8000-000000000005', '2026-11-20', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000045', 1, :row, 1, '5', 5)))),
    jsonb_build_array(tap.irow(1, 'fd5', 'needs_confirmation'))))->'error'->>'code', 'nothing_to_import',
  'SM-5 row 9 an import with no row to import is invalid');
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000c6', tap.batch('[]', jsonb_build_array(
    tap.irow(1, 'fd6', 'imported'))) || '{"format": {"delimiter": "comma", "dateOrder": null, "decimalMark": "point"}}')
    ->'error'->>'field', 'format', 'BR-038 an import without a confirmed date order is invalid');
select is(tap.import(:c, '7a0f0000-0000-4000-8000-0000000000c7', tap.batch(jsonb_build_array(
    tap.session('7a530000-0000-4000-8000-000000000007', '2026-11-21', jsonb_build_array(
      tap.iset('7a5f0000-0000-4000-8000-000000000047', 1, 'long', 1, '5', 5)))),
    jsonb_build_array(tap.irow(1, 'fd7', 'imported')),
    jsonb_build_array(jsonb_build_object('tempId', 'long', 'name', repeat('x', 2001)))))->'error',
  '{"kind": "invalid", "field": "name", "code": "too_long", "rowNumber": 1}'::jsonb,
  'QG-15 an imported exercise name over 2,000 characters is a typed error with its row');

-- Owner only: the other account sees none of the client's batches, rows or fingerprints.
select is(tap.st(:o, 'select count(*)::int from public.transfer_import_batches')::int
          + tap.st(:o, 'select count(*)::int from public.transfer_import_rows')::int, 0,
  'T-120 RLS another account reads none of the client''s batches or rows');
select is(tap.candidates(:o, '{fa2,fa3}', '{2026-12-07}'), '{"importedFingerprints": [], "loggedOn": []}'::jsonb,
  'T-120 another account''s candidate read names none of the client''s rows');
select is(tap.as_role('anon', null, 'select public.transfer_import_batch(gen_random_uuid(), ''{}''::jsonb)')->>'sqlstate',
  '42501', 'T-020 the import is refused without a signed-in session');
select is(tap.as_role('anon', null, 'select public.transfer_import_candidates(''{}'', ''{}'')')->>'sqlstate',
  '42501', 'T-020 the candidate read is refused without a signed-in session');

select * from finish();
rollback;
