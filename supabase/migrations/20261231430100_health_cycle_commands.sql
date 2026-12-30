-- health_cycle_commands (Task 363, PF-043, F-140; ADR-057, owner decisions 2026-12-30). Every write of the health
-- domain, the trainer read and the estimate. Every function derives the actor from the session and has a fixed search
-- path. Command receipts hold ids and revisions only, never a cycle value (QG-05).

-- Shared gate of the writes: true when the command may run. A current consent is locked for the transaction, so a
-- withdrawal waits for the write. A receipt that already exists is let through so it replays (BR-019).
create function private.health_cycle_gate(p_operation_id uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform 1 from public.health_cycle_consents where account_id = auth.uid() and withdrawn_at is null for share;
  return found or exists (select 1 from public.platform_operations where operation_id = p_operation_id);
end $$;
revoke execute on function private.health_cycle_gate(uuid) from public, anon, authenticated;

create function public.health_give_cycle_consent(p_operation_id uuid, p_text_version text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; cur public.health_cycle_consents;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'health_give_cycle_consent',
    jsonb_build_object('textVersion', p_text_version));
  if v_prior is not null then return v_prior; end if;
  if p_text_version is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"textVersion","code":"required"}'));
  end if;
  if p_text_version <> private.health_cycle_text_version() then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"textVersion","code":"stale"}'));
  end if;
  insert into public.health_cycle_consents (account_id, text_version, created_operation_id)
  values (auth.uid(), p_text_version, p_operation_id)
  on conflict (account_id) where withdrawn_at is null do nothing;
  select * into cur from public.health_cycle_consents where account_id = auth.uid() and withdrawn_at is null;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('id', cur.id,
    'textVersion', cur.text_version, 'givenAt', cur.given_at, 'withdrawnAt', cur.withdrawn_at)));
end $$;

-- Withdrawal stops the athlete's reads and writes and every trainer read at once. Entries stay; sharing is turned off,
-- so a later consent does not silently show a trainer anything again.
create function public.health_withdraw_cycle_consent(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; cur public.health_cycle_consents;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'health_withdraw_cycle_consent', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;
  update public.health_cycle_consents set withdrawn_at = greatest(now(), given_at)
   where account_id = auth.uid() and withdrawn_at is null
  returning * into cur;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  update public.health_cycle_shares set share_dates = false, share_flow = false, share_symptoms = false,
    share_notes = false, share_estimate = false, revision = revision + 1, updated_at = now()
   where client_id = auth.uid()
     and (share_dates or share_flow or share_symptoms or share_notes or share_estimate);
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('id', cur.id,
    'textVersion', cur.text_version, 'givenAt', cur.given_at, 'withdrawnAt', cur.withdrawn_at)));
end $$;

-- p_entry: {journalDate, periodStart, periodEnd, flow|null, symptoms[], note|null}. One entry per day: base revision 0
-- means "no live entry for that day".
create function public.health_save_cycle_entry(p_operation_id uuid, p_base_revision integer, p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; r public.health_cycle_entries; v_current integer; v_date date; v_start boolean; v_end boolean;
  v_flow text; v_note text; v_symptoms text[];
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if not private.health_cycle_gate(p_operation_id) then return private.err('consent_required'); end if;
  v_prior := private.op_begin(p_operation_id, 'health_save_cycle_entry',
    jsonb_build_object('base_revision', p_base_revision, 'entry', p_entry));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if coalesce(p_entry->>'journalDate', '') !~ '^\d{4}-\d{2}-\d{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;
  begin
    v_date := (p_entry->>'journalDate')::date;
  exception when others then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"invalid"}'));
  end;
  -- One day of slack: the athlete's zone can be ahead of the server's date.
  if v_date > current_date + 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"future"}'));
  end if;
  if coalesce(jsonb_typeof(p_entry->'periodStart'), 'boolean') <> 'boolean'
     or coalesce(jsonb_typeof(p_entry->'periodEnd'), 'boolean') <> 'boolean' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"period","code":"invalid"}'));
  end if;
  v_start := coalesce((p_entry->>'periodStart')::boolean, false);
  v_end := coalesce((p_entry->>'periodEnd')::boolean, false);
  v_flow := p_entry->>'flow';
  if v_flow is not null and v_flow not in ('spotting', 'light', 'medium', 'heavy') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"flow","code":"invalid"}'));
  end if;
  if coalesce(jsonb_typeof(p_entry->'symptoms'), 'array') <> 'array' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"symptoms","code":"invalid"}'));
  end if;
  select coalesce(array_agg(distinct s), '{}') into v_symptoms
    from jsonb_array_elements_text(coalesce(p_entry->'symptoms', '[]'::jsonb)) s;
  if not coalesce(v_symptoms <@ array['cramps', 'headache', 'bloating', 'fatigue', 'mood_change', 'breast_tenderness',
      'back_pain', 'acne']::text[], false) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"symptoms","code":"invalid"}'));
  end if;
  v_note := nullif(btrim(coalesce(p_entry->>'note', '')), '');
  if char_length(v_note) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"note","code":"too_long"}'));
  end if;
  if not v_start and not v_end and v_flow is null and cardinality(v_symptoms) = 0 and v_note is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entry","code":"required"}'));
  end if;

  perform pg_advisory_xact_lock(hashtextextended('health_cycle_entry:' || auth.uid()::text || ':' || v_date::text, 0));
  select * into r from public.health_cycle_entries
   where client_id = auth.uid() and journal_date = v_date for update;
  v_current := case when not found or r.deleted_at is not null then 0 else r.revision end;
  if v_current <> p_base_revision then
    return private.op_finish(p_operation_id,
      private.err('stale_revision', jsonb_build_object('currentRevision', v_current)));
  end if;
  insert into public.health_cycle_entries as e (client_id, journal_date, period_start, period_end, flow, symptoms,
    note, created_operation_id)
  values (auth.uid(), v_date, v_start, v_end, v_flow, v_symptoms, v_note, p_operation_id)
  on conflict (client_id, journal_date) do update
    set period_start = excluded.period_start, period_end = excluded.period_end, flow = excluded.flow,
        symptoms = excluded.symptoms, note = excluded.note, deleted_at = null, revision = e.revision + 1,
        updated_at = now()
  returning * into r;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('id', r.id, 'revision', r.revision)));
end $$;

-- A delete stays open after a withdrawal (erasure); a restore needs a current consent.
create function public.health_set_cycle_entry_deleted(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.health_cycle_entries;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_deleted is distinct from true and not private.health_cycle_gate(p_operation_id) then
    return private.err('consent_required');
  end if;
  v_prior := private.op_begin(p_operation_id, 'health_set_cycle_entry_deleted', jsonb_build_object(
    'entry_id', p_entry_id, 'base_revision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;
  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;
  select * into r from public.health_cycle_entries where id = p_entry_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if r.revision <> p_base_revision then
    return private.op_finish(p_operation_id,
      private.err('stale_revision', jsonb_build_object('currentRevision', r.revision)));
  end if;
  update public.health_cycle_entries set deleted_at = case when p_deleted then now() end, revision = revision + 1,
    updated_at = now() where id = r.id returning * into r;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('id', r.id, 'revision', r.revision)));
end $$;

-- Permanent erasure of every entry and share of the caller, with or without consent: after a withdrawal the entries are
-- hidden, so they cannot be deleted one by one. The consent records stay as proof.
create function public.health_delete_cycle_data(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_n integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  -- Waits for saves and shares in flight (they hold the consent row), so none of their rows survives the erasure.
  perform 1 from public.health_cycle_consents where account_id = auth.uid() and withdrawn_at is null for update;
  v_prior := private.op_begin(p_operation_id, 'health_delete_cycle_data', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;
  delete from public.health_cycle_shares where client_id = auth.uid();
  delete from public.health_cycle_entries where client_id = auth.uid();
  get diagnostics v_n = row_count;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('deleted', v_n)));
end $$;

-- p_parts: {dates, flow, symptoms, notes, estimate}, all booleans. Base revision 0 means "nothing shared yet". Turning
-- everything off stays open without consent.
create function public.health_set_cycle_sharing(p_operation_id uuid, p_relationship_id uuid, p_base_revision integer,
  p_parts jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; rel public.consent_relationships; r public.health_cycle_shares; v_current integer; v_key text;
  v_dates boolean; v_flow boolean; v_symptoms boolean; v_notes boolean; v_estimate boolean; v_any boolean;
  v_consented boolean;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_consented := private.health_cycle_gate(p_operation_id);   -- locks the consent row before the receipt
  v_any := coalesce(p_parts @? '$.* ? (@ == true)', false);
  if v_any and not v_consented then return private.err('consent_required'); end if;
  v_prior := private.op_begin(p_operation_id, 'health_set_cycle_sharing', jsonb_build_object(
    'relationship_id', p_relationship_id, 'base_revision', p_base_revision, 'parts', p_parts));
  if v_prior is not null then return v_prior; end if;
  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  foreach v_key in array array['dates', 'flow', 'symptoms', 'notes', 'estimate'] loop
    if jsonb_typeof(p_parts->v_key) is distinct from 'boolean' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"parts","code":"required"}'));
    end if;
  end loop;
  v_dates := (p_parts->>'dates')::boolean; v_flow := (p_parts->>'flow')::boolean;
  v_symptoms := (p_parts->>'symptoms')::boolean; v_notes := (p_parts->>'notes')::boolean;
  v_estimate := (p_parts->>'estimate')::boolean;
  select * into rel from public.consent_relationships where id = p_relationship_id for update;
  if not found or rel.client_id <> auth.uid() or rel.state <> 'accepted' then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  select * into r from public.health_cycle_shares where relationship_id = rel.id;
  v_current := case when found then r.revision else 0 end;
  if v_current <> p_base_revision then
    return private.op_finish(p_operation_id,
      private.err('stale_revision', jsonb_build_object('currentRevision', v_current)));
  end if;
  insert into public.health_cycle_shares as s (relationship_id, client_id, trainer_id, share_dates, share_flow,
    share_symptoms, share_notes, share_estimate)
  values (rel.id, rel.client_id, rel.trainer_id, v_dates, v_flow, v_symptoms, v_notes, v_estimate)
  on conflict (relationship_id) do update
    set share_dates = excluded.share_dates, share_flow = excluded.share_flow,
        share_symptoms = excluded.share_symptoms, share_notes = excluded.share_notes,
        share_estimate = excluded.share_estimate, revision = s.revision + 1, updated_at = now()
  returning * into r;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('relationshipId', r.relationship_id,
    'revision', r.revision)));
end $$;

-- Estimated next period start: the last logged start plus the mean length of the last 6 cycles (rounded to a day),
-- shown only with at least 3 logged period starts (2 cycle lengths). Not medical advice.
create function private.health_cycle_estimate(p_client uuid) returns date
language sql stable set search_path = '' as $$
  with starts as (
    select journal_date as d, journal_date - lag(journal_date) over (order by journal_date) as len
      from public.health_cycle_entries
     where client_id = p_client and period_start and deleted_at is null),
  cycles as (select d, len from starts where len is not null order by d desc limit 6)
  select case when count(*) >= 2
    then (select max(d) from starts) + round(avg(len))::integer end
  from cycles;
$$;
revoke execute on function private.health_cycle_estimate(uuid) from public, anon, authenticated;

-- The athlete's own estimate; null without consent or with too few cycles.
create function public.health_cycle_estimate()
returns date language sql stable security definer set search_path = '' as $$
  select private.health_cycle_estimate(auth.uid())
   where exists (select 1 from public.health_cycle_consents where account_id = auth.uid() and withdrawn_at is null);
$$;

-- The one trainer read. Needs an accepted relationship, the client's current cycle consent and at least one shared
-- part; otherwise `denied`, with no hint of which is missing. Only shared keys are returned, and a day appears only
-- when a shared part has something on it.
create function public.health_trainer_cycle(p_client_id uuid, p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare s public.health_cycle_shares; v_entries jsonb; v_value jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  select sh.* into s
    from public.health_cycle_shares sh
    join public.consent_relationships r on r.id = sh.relationship_id and r.state = 'accepted'
   where r.client_id = p_client_id and r.trainer_id = auth.uid()
     and (sh.share_dates or sh.share_flow or sh.share_symptoms or sh.share_notes or sh.share_estimate)
     and exists (select 1 from public.health_cycle_consents c
                  where c.account_id = r.client_id and c.withdrawn_at is null);
  if not found then return private.err('denied'); end if;
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) or p_to < p_from
     or p_to - p_from > 400 then
    return private.err('invalid', '{"field":"range","code":"invalid"}');
  end if;
  select coalesce(jsonb_agg(
           jsonb_build_object('journalDate', e.journal_date)
           || case when s.share_dates then jsonb_build_object('periodStart', e.period_start, 'periodEnd', e.period_end)
                   else '{}'::jsonb end
           || case when s.share_flow then jsonb_build_object('flow', e.flow) else '{}'::jsonb end
           || case when s.share_symptoms then jsonb_build_object('symptoms', e.symptoms) else '{}'::jsonb end
           || case when s.share_notes then jsonb_build_object('note', e.note) else '{}'::jsonb end
           order by e.journal_date), '[]'::jsonb)
    into v_entries
    from public.health_cycle_entries e
   where e.client_id = p_client_id and e.deleted_at is null and e.journal_date between p_from and p_to
     and ((s.share_dates and (e.period_start or e.period_end)) or (s.share_flow and e.flow is not null)
          or (s.share_symptoms and cardinality(e.symptoms) > 0) or (s.share_notes and e.note is not null));
  v_value := jsonb_build_object('parts', jsonb_build_object('dates', s.share_dates, 'flow', s.share_flow,
    'symptoms', s.share_symptoms, 'notes', s.share_notes, 'estimate', s.share_estimate), 'entries', v_entries);
  if s.share_estimate then
    v_value := v_value || jsonb_build_object('estimate', private.health_cycle_estimate(p_client_id));
  end if;
  return private.ok(v_value);
end $$;

grant execute on function public.health_give_cycle_consent(uuid, text) to authenticated;
grant execute on function public.health_withdraw_cycle_consent(uuid) to authenticated;
grant execute on function public.health_save_cycle_entry(uuid, integer, jsonb) to authenticated;
grant execute on function public.health_set_cycle_entry_deleted(uuid, uuid, integer, boolean) to authenticated;
grant execute on function public.health_delete_cycle_data(uuid) to authenticated;
grant execute on function public.health_set_cycle_sharing(uuid, uuid, integer, jsonb) to authenticated;
grant execute on function public.health_cycle_estimate() to authenticated;
grant execute on function public.health_trainer_cycle(uuid, date, date) to authenticated;
