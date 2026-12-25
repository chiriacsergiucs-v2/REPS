-- Undo of an import batch (Task 198; PT-259, PF-120; transfer_undo_import), migration 20261222050300. Untouched imported
-- sessions (revision still 1) are soft-deleted and a revised one is returned as protected and stays; a session already
-- deleted is neither removed nor protected; the same operation id undoes once; another account's batch and a missing
-- batch answer the same `denied`. A re-import of the same fingerprints after an undo is a known open point: the
-- fingerprint index still holds the undone rows, asserted here as it stands. Synthetic accounts only (FX-01); the
-- batches and sessions are placed as the import would store them (FX-06).
begin;
\ir _helpers.psql
select plan(31);

select tap.new_account('e1980000-0000-4000-8000-0000000000a1', 'undo-owner@example.test');
select tap.new_account('e1980000-0000-4000-8000-0000000000a2', 'undo-other@example.test');
\set c '''e1980000-0000-4000-8000-0000000000a1'''
\set o '''e1980000-0000-4000-8000-0000000000a2'''
\set b1 '''e1980000-0000-4000-8000-0000000000b1'''
\set b2 '''e1980000-0000-4000-8000-0000000000b2'''
\set s1 '''e1980000-0000-4000-8000-0000000000e1'''
\set s2 '''e1980000-0000-4000-8000-0000000000e2'''
\set s3 '''e1980000-0000-4000-8000-0000000000e3'''
\set s4 '''e1980000-0000-4000-8000-0000000000e4'''

-- Batch 1 of the owner: three imported sessions (s1 untouched with two rows, s2 revised since, s3 deleted since), one
-- duplicate row and one unresolved row. Batch 2 of the other account: one untouched imported session.
insert into public.transfer_import_batches (id, client_id, file_fingerprint, delimiter, date_order, decimal_mark,
  column_mapping, row_count, imported_count, duplicate_count, possible_duplicate_skipped_count, unresolved_count,
  needs_confirmation_count, operation_id) values
  (:b1, :c, repeat('ab', 32), 'semicolon', 'dmy', 'comma', '{}', 6, 4, 1, 0, 1, 0, gen_random_uuid()),
  (:b2, :o, repeat('cd', 32), 'semicolon', 'dmy', 'comma', '{}', 1, 1, 0, 0, 0, 0, gen_random_uuid());
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, revision, created_operation_id) values
  (:s1, :c, '2026-12-01', 'Europe/Bucharest', 'imported', 1, gen_random_uuid()),
  (:s2, :c, '2026-12-02', 'Europe/Bucharest', 'imported', 2, gen_random_uuid()),
  (:s3, :c, '2026-12-03', 'Europe/Bucharest', 'imported', 3, gen_random_uuid()),
  (:s4, :o, '2026-12-01', 'Europe/Bucharest', 'imported', 1, gen_random_uuid());
update public.strength_sessions set deleted_at = now() where id = :s3;
insert into public.transfer_import_rows (batch_id, row_number, client_id, fingerprint, outcome, source_cells,
  unresolved_label, session_id) values
  (:b1, 1, :c, 'undo-fp-1', 'imported', '["a"]', null, :s1),
  (:b1, 2, :c, 'undo-fp-2', 'imported', '["b"]', null, :s1),
  (:b1, 3, :c, 'undo-fp-3', 'imported', '["c"]', null, :s2),
  (:b1, 4, :c, 'undo-fp-4', 'imported', '["d"]', null, :s3),
  (:b1, 5, :c, 'undo-fp-5', 'duplicate', null, null, null),
  (:b1, 6, :c, 'undo-fp-6', 'unresolved_exercise', null, 'Ramat cu haltera', null),
  (:b2, 1, :o, 'undo-fp-7', 'imported', '["e"]', null, :s4);

create function tap.undo(p_sub uuid, p_batch uuid, p_op uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.transfer_undo_import(%L::uuid, %L::uuid)', p_batch, p_op))
         -> 'value';
$$;
create function tap.session_state(p_id uuid) returns jsonb language sql as $$
  select jsonb_build_object('deleted', deleted_at is not null, 'revision', revision) from public.strength_sessions where id = p_id $$;

-- Authorization first.
select is(tap.as_role('anon', null, format($$ select public.transfer_undo_import(%L::uuid, gen_random_uuid()) $$, :b1))->>'sqlstate',
  '42501', 'T-020 an anonymous undo is refused');
select is(tap.undo(null, :b1, 'e1980000-0000-4000-8000-000000000001') #>> '{error,kind}', 'unauthenticated',
  'an undo without a signed-in actor is refused');
select is(tap.undo(:c, :b1, null) #> '{error}', '{"kind": "invalid", "field": "operationId", "code": "required"}'::jsonb,
  'an undo without an operation id is invalid');

-- Another account's batch and a missing batch answer the same `denied`; nothing changes.
select is(tap.undo(:o, :b1, 'e1980000-0000-4000-8000-000000000002') #> '{error}', '{"kind": "denied"}'::jsonb,
  'T-187 another account''s batch is denied');
select is(tap.undo(:c, 'e1980000-0000-4000-8000-0000000000ff', 'e1980000-0000-4000-8000-000000000003') #> '{error}',
  '{"kind": "denied"}'::jsonb, 'T-187 a missing batch answers the same denied');
select is(tap.undo(:c, :b2, 'e1980000-0000-4000-8000-000000000004') #> '{error}', '{"kind": "denied"}'::jsonb,
  'T-187 the owner cannot undo the other account''s batch either');
select is(tap.session_state(:s1), '{"deleted": false, "revision": 1}'::jsonb, 'T-187 the denied calls removed nothing');
select is(tap.session_state(:s4), '{"deleted": false, "revision": 1}'::jsonb, 'T-187 the other account''s session is untouched');

-- Ledger P6-22: the preview answers the live sessions of the asked ids, the caller's own only.
\set preview 'select public.transfer_preview_undo(array[%L, %L, %L, %L]::uuid[])'
select is(tap.as_role('authenticated', :c, format(:'preview', :s1, :s2, :s3, :s4)) -> 'value', jsonb_build_array(
  jsonb_build_object('sessionId', :s1::uuid, 'sessionDate', '2026-12-01', 'setCount', 0, 'revision', 1),
  jsonb_build_object('sessionId', :s2::uuid, 'sessionDate', '2026-12-02', 'setCount', 0, 'revision', 2)),
  'P6-22 the preview leaves out deleted and other accounts'' sessions');
select is(tap.as_role('anon', null, format(:'preview', :s1, :s2, :s3, :s4)) ->> 'sqlstate', '42501',
  'P6-22 an anonymous preview is refused');

-- The undo: s1 removed, s2 protected (revision 2), s3 already deleted: neither.
create temp table u1 as select tap.undo(:c, :b1, 'e1980000-0000-4000-8000-000000000010') as r;
select is((select r #>> '{ok}' from u1), 'true', 'the undo of the owner''s batch succeeds');
select is((select r #> '{value}' from u1), jsonb_build_object('batchId', 'e1980000-0000-4000-8000-0000000000b1',
  'removedSessionIds', jsonb_build_array('e1980000-0000-4000-8000-0000000000e1'),
  'protectedSessionIds', jsonb_build_array('e1980000-0000-4000-8000-0000000000e2'),
  'removedCount', 1, 'protectedCount', 1), 'the answer names the one removed and the one protected session, ids and counts only');
select is(tap.session_state(:s1), '{"deleted": true, "revision": 2}'::jsonb, 'the untouched session is soft-deleted, revision + 1');
select is((select count(*) from public.strength_sessions where id = :s1), 1::bigint, 'the removed session is soft-deleted, not erased');
select is(tap.session_state(:s2), '{"deleted": false, "revision": 2}'::jsonb, 'the revised session stays, unchanged');
select is(tap.session_state(:s3), '{"deleted": true, "revision": 3}'::jsonb,
  'a session already deleted is skipped: its revision is not bumped again');
select is(tap.session_state(:s4), '{"deleted": false, "revision": 1}'::jsonb, 'the other account''s session is untouched');
select is((select count(*) from public.transfer_import_rows where batch_id = :b1), 6::bigint, 'the import rows (lineage) stay');

-- The same operation id undoes once.
select is(tap.undo(:c, :b1, 'e1980000-0000-4000-8000-000000000010'), (select r from u1),
  'BR-019 a retry with the same operation id answers the first result');
select is(tap.session_state(:s1), '{"deleted": true, "revision": 2}'::jsonb, 'BR-019 the retry did not delete or bump twice');
select is(tap.undo(:c, :b2, 'e1980000-0000-4000-8000-000000000010') #>> '{error,kind}', 'operation_conflict',
  'T-026 the same id for another batch is operation_conflict');

-- A second undo with a new id: s1 is gone and not protected, s2 is still protected; nothing else changes.
select is(tap.undo(:c, :b1, 'e1980000-0000-4000-8000-000000000011') #> '{value}', jsonb_build_object(
  'batchId', 'e1980000-0000-4000-8000-0000000000b1', 'removedSessionIds', '[]'::jsonb,
  'protectedSessionIds', jsonb_build_array('e1980000-0000-4000-8000-0000000000e2'), 'removedCount', 0, 'protectedCount', 1),
  'a second undo with a new id removes nothing more and still protects the revised session');
select is(tap.session_state(:s1), '{"deleted": true, "revision": 2}'::jsonb, 'the second undo left the removed session as it was');

-- The other account undoes its own batch.
select is(tap.undo(:o, :b2, 'e1980000-0000-4000-8000-000000000012') #>> '{value,removedCount}', '1',
  'the other account undoes its own batch');
select is(tap.session_state(:s4), '{"deleted": true, "revision": 2}'::jsonb, 'its session is soft-deleted');

-- Known open point: the fingerprint index still holds the undone rows, so a re-import of the same fingerprints is
-- refused by transfer_import_rows_fingerprint_once. Asserted as it stands; a fix needs its own task.
insert into public.transfer_import_batches (id, client_id, file_fingerprint, delimiter, date_order, decimal_mark,
  column_mapping, row_count, imported_count, duplicate_count, possible_duplicate_skipped_count, unresolved_count,
  needs_confirmation_count, operation_id) values
  ('e1980000-0000-4000-8000-0000000000b3', :c, repeat('ab', 32), 'semicolon', 'dmy', 'comma', '{}', 1, 1, 0, 0, 0, 0,
   gen_random_uuid());
select throws_ok($$ insert into public.transfer_import_rows (batch_id, row_number, client_id, fingerprint, outcome,
  source_cells) values ('e1980000-0000-4000-8000-0000000000b3', 1, 'e1980000-0000-4000-8000-0000000000a1', 'undo-fp-1',
  'imported', '["a"]') $$, '23505',
  'duplicate key value violates unique constraint "transfer_import_rows_fingerprint_once"',
  'known open point: a re-import of an undone fingerprint is still refused by the fingerprint index');
select lives_ok($$ insert into public.transfer_import_rows (batch_id, row_number, client_id, fingerprint, outcome,
  source_cells) values ('e1980000-0000-4000-8000-0000000000b3', 1, 'e1980000-0000-4000-8000-0000000000a1', 'undo-fp-new',
  'imported', '["a"]') $$, 'a new fingerprint is accepted, so the refusal above is the fingerprint and nothing else');

-- Task 907 (ADR-044): without a current consent an undo is refused, writes no receipt and removes nothing.
select tap.new_account_without_consent('e1980000-0000-4000-8000-0000000000a3', 'undo-noconsent@example.test');
\set nc '''e1980000-0000-4000-8000-0000000000a3'''
update public.identity_health_consents set withdrawn_at = now() where account_id = :o;
update public.strength_sessions set deleted_at = null, revision = 1 where id = :s4;
select is(tap.undo(:o, :b2, 'e1980000-0000-4000-8000-000000000020') #>> '{error,kind}', 'consent_required',
  'Task 907 an undo after the consent is withdrawn answers consent_required');
select is(tap.undo(:nc, :b2, 'e1980000-0000-4000-8000-000000000021') #>> '{error,kind}', 'consent_required',
  'Task 907 an undo by a never-consented account answers consent_required');
select is((select count(*) from public.platform_operations where operation_id in
  ('e1980000-0000-4000-8000-000000000020', 'e1980000-0000-4000-8000-000000000021')), 0::bigint,
  'Task 907 the refused undo writes no receipt');
select is(tap.session_state(:s4), '{"deleted": false, "revision": 1}'::jsonb, 'Task 907 the refused undo removed nothing');

select * from finish();
rollback;
