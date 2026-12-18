-- transfer_activities (Task 274, was PT-526; PF-036 imported activity). Sources: Question 65 (one ADR per area, later
-- entries cite it: ADR-030 owner-only activity pattern), Question 61 (stay a PWA: file import only, no native shell),
-- ADR-025 (receipt-backed commands, typed errors), ADR-012 (never clamped), ADR-013.
-- Owner-only: one select policy for the owner, no trainer policy and no can_read call (as ADR-030 Decision 2 for the
-- strength activity entries). No client write policy: rows are written only by transfer_import_activities, with an
-- operation receipt (ADR-006, BR-019).
-- Cardio stays outside the strength denominator: nothing here touches strength_sessions or strength_sets.
-- Not here: file parsing, any screen, the trainer read, a command that writes the source preferences (Task 274 Out).
-- The preference table has an owner read policy only; its write command is a later task.
-- Legal items 36 (health data basis) and 30 (controller, Art. 9) are open: a warning, not a constraint. The import is
-- covered by the health-consent gate below (D-494) so no activity is stored before the consent exists.
-- Forward-only and additive (QG-10): new tables and functions; the one replaced function only gains a command name.

create table public.transfer_imported_activities (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references public.identity_profiles (id) on delete cascade,
  source            text not null check (btrim(source) <> ''),
  started_at        timestamptz not null,
  duration_seconds  integer check (duration_seconds >= 0),
  distance_m        numeric check (distance_m >= 0),
  energy_kcal       numeric check (energy_kcal >= 0),
  batch_id          uuid not null,
  source_ref        text not null check (btrim(source_ref) <> ''),
  created_at        timestamptz not null default now(),
  unique (client_id, source_ref)                                  -- AC 2: one row per source reference and client
);
alter table public.transfer_imported_activities enable row level security;
-- The unique index leads with client_id; this one serves the time-ordered read of one client's activities (AC 5).
create index transfer_imported_activities_client_started on public.transfer_imported_activities (client_id, started_at);
grant select on public.transfer_imported_activities to authenticated;
create policy transfer_imported_activities_owner on public.transfer_imported_activities
  for select to authenticated using (client_id = (select auth.uid()));

create table public.transfer_activity_source_preferences (
  client_id         uuid not null references public.identity_profiles (id) on delete cascade,
  activity_kind     text not null check (btrim(activity_kind) <> ''),
  preferred_source  text not null check (btrim(preferred_source) <> ''),
  primary key (client_id, activity_kind)                          -- leads with the owning column (AC 5)
);
alter table public.transfer_activity_source_preferences enable row level security;
grant select on public.transfer_activity_source_preferences to authenticated;
create policy transfer_activity_source_preferences_owner on public.transfer_activity_source_preferences
  for select to authenticated using (client_id = (select auth.uid()));

-- The checks of one activity of the batch: {source, sourceRef, startedAt, durationSeconds?, distanceM?, energyKcal?}.
-- Answers the error detail, or null when valid. distanceM and energyKcal are canonical decimal strings (D-408);
-- a leading minus is `negative`, anything else off-shape is `invalid`: refused, never rounded or clamped (ADR-012).
create function private.transfer_activity_invalid(p_item jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v_err jsonb; v_field text; v_ts timestamptz;
begin
  if jsonb_typeof(p_item) is distinct from 'object' then
    return jsonb_build_object('field', 'activities', 'code', 'invalid');
  end if;
  foreach v_field in array array['source', 'sourceRef'] loop
    if jsonb_typeof(p_item->v_field) is distinct from 'string' or btrim(normalize(p_item->>v_field, NFC)) = '' then
      return jsonb_build_object('field', v_field, 'code', 'required');
    end if;
  end loop;
  if jsonb_typeof(p_item->'startedAt') is distinct from 'string'
     or p_item->>'startedAt' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]+)?)?(Z|[+-][0-9]{2}:[0-9]{2})$' then
    return jsonb_build_object('field', 'startedAt', 'code', 'not_a_timestamp');
  end if;
  begin
    v_ts := (p_item->>'startedAt')::timestamptz;
  exception when others then
    return jsonb_build_object('field', 'startedAt', 'code', 'not_a_timestamp');
  end;
  v_err := private.strength_activity_count_error(p_item, 'durationSeconds');
  if v_err is not null then return v_err; end if;
  foreach v_field in array array['distanceM', 'energyKcal'] loop
    if p_item ? v_field and jsonb_typeof(p_item->v_field) <> 'null' then
      if jsonb_typeof(p_item->v_field) <> 'string' then
        return jsonb_build_object('field', v_field, 'code', 'invalid');
      end if;
      if p_item->>v_field ~ '^-' then return jsonb_build_object('field', v_field, 'code', 'negative'); end if;
      if p_item->>v_field !~ '^(0|[1-9][0-9]*)(\.[0-9]*[1-9])?$' then
        return jsonb_build_object('field', v_field, 'code', 'invalid');
      end if;
    end if;
  end loop;
  return null;
end $$;

-- transfer_import_activities: stores the activities of one parsed file for the signed-in client. A retry with the same
-- operation id returns the first result (op_begin, BR-019; AC 1). A source reference the client already holds, or one
-- repeated inside the batch, is skipped and counted as a duplicate (AC 2). Every value is checked before the first
-- write, so a rejected batch stores nothing but its receipt.
-- p_batch: {activities: [{source, sourceRef, startedAt, durationSeconds?, distanceM?, energyKcal?}]}
create function public.transfer_import_activities(p_operation_id uuid, p_batch jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_item jsonb; v_bad jsonb; v_batch_id uuid := gen_random_uuid(); v_imported integer := 0; v_n integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'transfer_import_activities', coalesce(p_batch, 'null'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if jsonb_typeof(p_batch) is distinct from 'object' or jsonb_typeof(p_batch->'activities') is distinct from 'array'
     or jsonb_array_length(p_batch->'activities') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"activities","code":"required"}'));
  end if;
  for v_item in select * from jsonb_array_elements(p_batch->'activities') loop
    v_bad := private.transfer_activity_invalid(v_item);
    if v_bad is not null then return private.op_finish(p_operation_id, private.err('invalid', v_bad)); end if;
  end loop;

  for v_item in select * from jsonb_array_elements(p_batch->'activities') loop
    insert into public.transfer_imported_activities (client_id, source, started_at, duration_seconds, distance_m,
      energy_kcal, batch_id, source_ref)
    values (auth.uid(), btrim(normalize(v_item->>'source', NFC)), (v_item->>'startedAt')::timestamptz,
            (v_item->>'durationSeconds')::numeric::integer, (v_item->>'distanceM')::numeric,
            (v_item->>'energyKcal')::numeric, v_batch_id, btrim(normalize(v_item->>'sourceRef', NFC)))
    on conflict (client_id, source_ref) do nothing;
    get diagnostics v_n = row_count;
    v_imported := v_imported + v_n;
  end loop;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('batchId', v_batch_id,
    'importedCount', v_imported, 'duplicateCount', jsonb_array_length(p_batch->'activities') - v_imported)));
end $$;

-- The health-consent gate (D-494, ADR-028) covers the import by its command name. The function is replaced as in
-- 20261220000220_strength_activity_entries.sql with one name added; nothing else changes.
create or replace function private.health_consent_subject(p_command text, p_input jsonb) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_client uuid; v_from date;
begin
  if not (p_command like 'food\_%' or p_command like 'strength\_%'
          or p_command in ('transfer_import_batch', 'transfer_import_activities')) then
    return null;
  end if;
  if p_command in ('food_set_entry_deleted', 'food_set_water_deleted', 'strength_set_session_deleted',
                   'strength_set_reminder_deleted', 'strength_set_activity_deleted')
     and (p_input->>'deleted')::boolean is true then
    return null;
  end if;
  if p_command = 'food_set_trainer_goal' then
    begin
      v_client := (p_input->>'clientId')::uuid;
      v_from := (p_input#>>'{input,effectiveFrom}')::date;
    exception when others then
      return null;   -- malformed input: the command's own validation answers
    end;
    if v_client is null or v_from is null or v_client = auth.uid()
       or not private.can_read(auth.uid(), v_client, 'nutrition', v_from) then
      return null;   -- not authorized: the command answers `denied` itself
    end if;
    return v_client;
  end if;
  return auth.uid();
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.transfer_import_activities(uuid, jsonb) to authenticated;
