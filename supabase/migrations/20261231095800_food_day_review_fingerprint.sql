-- Day review: the mark stores a fingerprint of the day's entries (Task 232, F-039 day review; ADR-037 revision
-- 2026-12-23, owner decision of that day; replaces the number of 20261231092800, forward-only, QG-10).
--
-- The number "maximum revision plus count" could repeat: an edit with a delete, or the replacement of a revision-1
-- energy-only entry, left it unchanged and the mark survived. The fingerprint is the SHA-256 of the day's live entries
-- as `id:revision`, ordered by id, so an edit, an add, a delete or a replacement changes it. It is still computed at
-- read time from the rows the caller may see: no trigger, no stored aggregate (ADR-009).
--
-- Existing marks have no fingerprint and so have lapsed; the client marks the day again. `revision_seen` is no longer
-- written or read and becomes nullable; it is not dropped (additive, QG-10). Policies and grants are unchanged. The
-- expression is written out in both functions because the read runs as the caller and API roles cannot execute a
-- `private` helper (D-436). The column's name keeps it out of the journal export (20261231094200).

alter table public.food_day_reviews
  add column fingerprint text,
  alter column revision_seen drop not null;

-- C-FO-66 setDayReviewed, as 20261231092800 with the fingerprint.
create or replace function public.food_set_day_reviewed(p_operation_id uuid, p_journal_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_seen text; r public.food_day_reviews; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_day_reviewed',
    jsonb_build_object('journalDate', p_journal_date));
  if v_prior is not null then return v_prior; end if;

  if p_journal_date is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;

  select encode(sha256(convert_to(
           coalesce(string_agg(e.id::text || ':' || e.revision::text, ',' order by e.id), ''), 'UTF8')), 'hex')
    into v_seen
    from public.food_entries e
   where e.client_id = auth.uid() and e.journal_date = p_journal_date and e.deleted_at is null;

  insert into public.food_day_reviews (client_id, journal_date, fingerprint)
  values (auth.uid(), p_journal_date, v_seen)
  on conflict (client_id, journal_date)
  do update set reviewed_at = now(), revision_seen = null, fingerprint = excluded.fingerprint
  returning * into r;

  v_result := private.ok(jsonb_build_object('clientId', r.client_id, 'journalDate', r.journal_date,
    'reviewedAt', r.reviewed_at));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-67 readDayReview, as 20261231092800 with the fingerprint. A mark without one (null) never matches.
create or replace function public.food_get_day_review(p_client_id uuid, p_journal_date date)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  r public.food_day_reviews; v_now text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated'));
  end if;
  if p_client_id is null then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'clientId', 'code', 'required'));
  end if;
  if p_journal_date is null then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'journalDate', 'code', 'required'));
  end if;

  select * into r from public.food_day_reviews d
   where d.client_id = p_client_id and d.journal_date = p_journal_date;          -- row-level security: owner or grant
  if not found then return jsonb_build_object('ok', true, 'value', null); end if;

  select encode(sha256(convert_to(
           coalesce(string_agg(e.id::text || ':' || e.revision::text, ',' order by e.id), ''), 'UTF8')), 'hex')
    into v_now
    from public.food_entries e
   where e.client_id = p_client_id and e.journal_date = p_journal_date and e.deleted_at is null;
  if v_now is distinct from r.fingerprint then return jsonb_build_object('ok', true, 'value', null); end if;

  return jsonb_build_object('ok', true, 'value', jsonb_build_object('clientId', r.client_id,
    'journalDate', r.journal_date, 'reviewedAt', r.reviewed_at));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file. create or replace keeps the earlier
-- grants; they are repeated so the file states the API surface.
grant execute on function public.food_set_day_reviewed(uuid, date) to authenticated;
grant execute on function public.food_get_day_review(uuid, date) to authenticated;
