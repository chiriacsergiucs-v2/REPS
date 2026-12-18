-- transfer_undo_import (Task 198; PT-259, PF-120). Source: 20261211000500_transfer_import.sql (batches, rows, lineage
-- from row to session), the soft delete of strength_set_session_deleted (deleted_at, revision + 1), PA-005 (question 53)
-- and PA-001 (question 49: no new edge; transfer already reads strength).
--
-- transfer_undo_import(p_batch_id, p_operation_id): for one batch of the caller, soft-deletes the imported sessions that
-- are untouched since the import and returns the protected rest for confirmation. A session is untouched when its
-- revision is still 1, the revision the import gave it: a later revision (an edit, a revision of its sets, a delete and
-- undo) is a change by the client, so that session is protected and stays. A session already deleted is skipped; it is
-- not protected, it is gone. No check of coaching notes from transfer: transfer may not depend on coaching (Question 49).
-- The same operation id answers the first result (the undo happens once); another account's batch and a missing batch
-- answer the same `denied`. Output holds ids and counts only.
create function public.transfer_undo_import(p_batch_id uuid, p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; b public.transfer_import_batches; v_removed uuid[]; v_protected uuid[];
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'transfer_undo_import', jsonb_build_object('batch_id', p_batch_id));
  if v_prior is not null then return v_prior; end if;

  select * into b from public.transfer_import_batches where id = p_batch_id and client_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('denied')); end if;

  -- The live sessions this batch created are locked first, so a revision cannot land between the check and the delete.
  perform 1 from public.strength_sessions s
   where s.client_id = auth.uid() and s.deleted_at is null
     and s.id in (select r.session_id from public.transfer_import_rows r
                  where r.batch_id = b.id and r.client_id = auth.uid() and r.outcome = 'imported'
                    and r.session_id is not null)
   for update;
  with batch_sessions as (
    select s.id, s.revision
    from public.strength_sessions s
    where s.client_id = auth.uid() and s.deleted_at is null
      and s.id in (select r.session_id from public.transfer_import_rows r
                   where r.batch_id = b.id and r.client_id = auth.uid() and r.outcome = 'imported'
                     and r.session_id is not null)),
  removed as (
    update public.strength_sessions s
       set deleted_at = now(), revision = s.revision + 1, updated_at = now()
      from batch_sessions bs where s.id = bs.id and bs.revision = 1
    returning s.id)
  select coalesce((select array_agg(id order by id) from removed), '{}'),
         coalesce((select array_agg(id order by id) from batch_sessions where revision <> 1), '{}')
    into v_removed, v_protected;

  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'batchId', b.id,
    'removedSessionIds', to_jsonb(v_removed),
    'protectedSessionIds', to_jsonb(v_protected),
    'removedCount', cardinality(v_removed),
    'protectedCount', cardinality(v_protected))));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.transfer_undo_import(uuid, uuid) to authenticated;
