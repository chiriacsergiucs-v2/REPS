-- food_day_reviews, food_set_day_reviewed and food_get_day_review (Task 232, F-039 day review; ADR-037, owner decisions
-- 2026-12-20 G7 and 2026-12-21 Question 830). Sources: ADR-009 (authorization in the database), ADR-025 (additive food
-- pattern), ADR-010 (idempotent commands), ADR-012 (errors are values), BR-046 (a trainer never edits a client's record).
--
-- The client marks a food day as reviewed. The mark is stored with `revision_seen`, the revision of the day's entries at
-- that moment; it counts only while the current revision of the day equals it. The revision of a day is the maximum
-- revision of its entries plus their count (ADR-037 point 6): an edit raises the maximum, an add raises the count, a
-- delete lowers it, so any change lapses the mark at read time. There is no trigger and no stored aggregate (ADR-009,
-- Task 232 out of scope). Entries counted are the day's current ones: not deleted (a replaced energy-only entry is
-- deleted with `replaced_by` set, so its replacement counts instead). KNOWN GAP (open on Task 232): replacing an
-- energy-only entry inserts the new entry at revision 1 and deletes the old one, so when the replaced entry was at
-- revision 1 the number is unchanged and the mark survives that edit; ADR-037 names only the max+1 with delete collision.
-- The owner's formula is kept as decided; closing the gap needs an owner decision (formula or the replace function).
--
-- Authorization: the table has a select policy only. The owner reads their rows; a trainer reads a row only through
-- `private.can_read` for the category `nutrition` on that date, so without a grant the trainer gets nothing (AC 2) and a
-- revocation applies on the next read (AC 3). There is no insert, update or delete policy and no write grant, so the
-- only writer is `food_set_day_reviewed`, which acts as the session account and never takes a client id, so a trainer
-- cannot set the mark (AC 4, BR-046). The read function runs as the caller (security invoker) so row-level security
-- decides both the mark and the entries it counts; it calls no `private` helper (API roles cannot execute them, D-436).
--
-- Rulings: marking a day with no entries is allowed (revision 0), as no source refuses it; marking again replaces the
-- stored revision and time. No way to remove the mark is built: none is in the task or ADR-037.

create table public.food_day_reviews (
  client_id     uuid not null references public.identity_profiles (id) on delete cascade,
  journal_date  date not null,
  reviewed_at   timestamptz not null default now(),
  revision_seen bigint not null check (revision_seen >= 0),
  primary key (client_id, journal_date)
);
alter table public.food_day_reviews enable row level security;
grant select on public.food_day_reviews to authenticated;
create policy food_day_reviews_owner_or_granted on public.food_day_reviews
  for select to authenticated using (
    client_id = (select auth.uid())
    or private.can_read((select auth.uid()), client_id, 'nutrition', journal_date));

-- C-FO-66 setDayReviewed. Marks the caller's food day as reviewed at the day's current revision. The same operation id
-- returns the first result (ADR-010). The actor is the session account (the client).
create function public.food_set_day_reviewed(p_operation_id uuid, p_journal_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_rev bigint; r public.food_day_reviews; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_day_reviewed',
    jsonb_build_object('journalDate', p_journal_date));
  if v_prior is not null then return v_prior; end if;

  if p_journal_date is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;

  select coalesce(max(e.revision), 0) + count(*) into v_rev
    from public.food_entries e
   where e.client_id = auth.uid() and e.journal_date = p_journal_date and e.deleted_at is null;

  insert into public.food_day_reviews (client_id, journal_date, revision_seen)
  values (auth.uid(), p_journal_date, v_rev)
  on conflict (client_id, journal_date) do update set reviewed_at = now(), revision_seen = excluded.revision_seen
  returning * into r;

  v_result := private.ok(jsonb_build_object('clientId', r.client_id, 'journalDate', r.journal_date,
    'reviewedAt', r.reviewed_at));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- C-FO-67 readDayReview. The DayReview of one client and day, or `null` when there is no mark, the mark has lapsed (the
-- day's revision is not the one seen), or the caller may not read it. A trainer gets a value only with the nutrition
-- grant; an owner reads their own. The mark is computed at read time from the entries the caller can see.
create function public.food_get_day_review(p_client_id uuid, p_journal_date date)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  r public.food_day_reviews; v_rev bigint;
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

  select coalesce(max(e.revision), 0) + count(*) into v_rev
    from public.food_entries e
   where e.client_id = p_client_id and e.journal_date = p_journal_date and e.deleted_at is null;
  if v_rev is distinct from r.revision_seen then return jsonb_build_object('ok', true, 'value', null); end if;

  return jsonb_build_object('ok', true, 'value', jsonb_build_object('clientId', r.client_id,
    'journalDate', r.journal_date, 'reviewedAt', r.reviewed_at));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_set_day_reviewed(uuid, date) to authenticated;
grant execute on function public.food_get_day_review(uuid, date) to authenticated;
