-- Day review: the client removes their own mark (Task 234, F-039 day review; ADR-037; C-FO-103
-- `food_clear_day_review`). The row is deleted, so no unmarked day stays in the export as reviewed. The actor is the
-- session account, so a trainer has no path to it (BR-046); `op_begin` refuses a `food_` command without a current health
-- consent (ADR-044). Removing a mark that does not exist is ok. No table, column or policy change (additive, QG-10).
create function public.food_clear_day_review(p_operation_id uuid, p_journal_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_clear_day_review',
    jsonb_build_object('journalDate', p_journal_date));
  if v_prior is not null then return v_prior; end if;

  if p_journal_date is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;

  delete from public.food_day_reviews where client_id = auth.uid() and journal_date = p_journal_date;

  return private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('clientId', auth.uid(), 'journalDate', p_journal_date)));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_clear_day_review(uuid, date) to authenticated;
