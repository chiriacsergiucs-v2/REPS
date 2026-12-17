-- strength_activity_entries (Task 84, was PT-009; PF-034 Exercise, steps and activity logging). Source: ADR-030
-- Decision 1 and 2 (owner-only, no trainer path, Questions 58 and 67), ADR-025 (owner-only table, receipt-backed
-- commands, base revisions, soft delete), ADR-012 (typed errors, never clamped), ADR-013 (civil dates).
-- Owner-only: one select policy for the owner, no trainer policy and no can_read call (ADR-030 Decision 2). No client
-- write policy: rows change only through the three commands below, each with an operation receipt (ADR-006, BR-019).
-- Activity rows stay apart from workout sessions: no session, set or calendar count reads them (BR-042).
-- Not here (ADR-030 Decision 4): the calorie-burn estimate, the optional profile fields and the kind-to-MET mapping.
-- `kind` is the client's own text until the offered kinds are decided (ADR-030 Open items); no list is invented.
-- Forward-only and additive (QG-10): a new table and new functions; no existing object changes.

create table public.strength_activity_entries (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references public.identity_profiles (id) on delete cascade,
  activity_date     date not null,                                                   -- civil date (ADR-013)
  kind              text not null check (btrim(kind) <> ''),
  duration_seconds  integer check (duration_seconds >= 0),                           -- never negative (Task 84 AC 4)
  distance_m        numeric check (distance_m >= 0),
  steps             integer check (steps >= 0),
  note              text,
  revision          integer not null default 1 check (revision >= 1),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz
);
alter table public.strength_activity_entries enable row level security;
create index strength_activity_entries_client_date on public.strength_activity_entries (client_id, activity_date)
  where deleted_at is null;                                                          -- Task 84 AC 5
grant select on public.strength_activity_entries to authenticated;
create policy strength_activity_entries_owner on public.strength_activity_entries
  for select to authenticated using (client_id = (select auth.uid()));              -- ADR-030 Decision 2

-- The ActivityEntry value of the contracts (camelCase; the distance as a canonical decimal string, D-408).
create function private.strength_activity_json(a public.strength_activity_entries) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'clientId', a.client_id, 'activityDate', a.activity_date, 'kind', a.kind,
    'durationSeconds', a.duration_seconds, 'distanceM', a.distance_m::text, 'steps', a.steps, 'note', a.note,
    'revision', a.revision, 'deletedAt', a.deleted_at);
$$;

-- A whole JSON number from 0 to the integer range, or JSON null / absent. Answers the error detail, or null when valid.
-- A negative value is `negative`; a fraction or a value above the column's range is `invalid`: refused, never rounded
-- or clamped (ADR-012).
create function private.strength_activity_count_error(p_entry jsonb, p_field text) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v numeric;
begin
  if not (p_entry ? p_field) or jsonb_typeof(p_entry->p_field) = 'null' then return null; end if;
  if jsonb_typeof(p_entry->p_field) <> 'number' then
    return jsonb_build_object('field', p_field, 'code', 'invalid');
  end if;
  v := (p_entry->>p_field)::numeric;
  if v < 0 then return jsonb_build_object('field', p_field, 'code', 'negative'); end if;
  if v <> trunc(v) or v > 2147483647 then return jsonb_build_object('field', p_field, 'code', 'invalid'); end if;
  return null;
end $$;

-- The checks shared by log and revise (Task 84 AC 4). p_entry: {activityDate, kind, durationSeconds?, distanceM?,
-- steps?, note?}. distanceM is a decimal string in metres (D-408); a leading minus is `negative`.
create function private.strength_activity_invalid(p_entry jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v_err jsonb; v_field text;
begin
  if jsonb_typeof(p_entry) is distinct from 'object' then
    return jsonb_build_object('field', 'activityDate', 'code', 'required');
  end if;
  if private.strength_civil_date(p_entry->>'activityDate') is null then
    return jsonb_build_object('field', 'activityDate', 'code', 'not_a_date');
  end if;
  if jsonb_typeof(p_entry->'kind') is distinct from 'string'
     or btrim(normalize(p_entry->>'kind', NFC)) = '' then
    return jsonb_build_object('field', 'kind', 'code', 'required');
  end if;
  foreach v_field in array array['durationSeconds', 'steps'] loop
    v_err := private.strength_activity_count_error(p_entry, v_field);
    if v_err is not null then return v_err; end if;
  end loop;
  if p_entry ? 'distanceM' and jsonb_typeof(p_entry->'distanceM') <> 'null' then
    if jsonb_typeof(p_entry->'distanceM') <> 'string' then
      return jsonb_build_object('field', 'distanceM', 'code', 'invalid');
    end if;
    if p_entry->>'distanceM' ~ '^-' then return jsonb_build_object('field', 'distanceM', 'code', 'negative'); end if;
    if p_entry->>'distanceM' !~ '^(0|[1-9][0-9]*)(\.[0-9]*[1-9])?$' then
      return jsonb_build_object('field', 'distanceM', 'code', 'invalid');
    end if;
  end if;
  if p_entry ? 'note' and jsonb_typeof(p_entry->'note') not in ('string', 'null') then
    return jsonb_build_object('field', 'note', 'code', 'invalid');
  end if;
  return null;
end $$;

-- The health-consent gate (D-494, ADR-028) covers every strength command by its name prefix, so the three commands
-- below are gated with no change. Only the erasure rule needs the new delete command: a soft delete (`deleted` true)
-- stays open after a withdrawal (Art. 17), a restore is a write. The function is replaced as in
-- 20261217000100_identity_health_consent.sql with that one name added; nothing else changes.
-- D-494: which commands the gate covers. Every food and strength command and the import write journal data; a delete
-- (`deleted` true) is erasure and stays open after a withdrawal (Art. 17), a restore (`deleted` false) is a write.
-- `food_set_trainer_goal` is decided by the client's consent, since the goal is the client's data (AC-F001-08); the
-- gate applies only once the caller may read the client's nutrition, so a caller without a grant gets the command's own
-- `denied` and learns nothing about another account's consent (F-003).
create or replace function private.health_consent_subject(p_command text, p_input jsonb) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_client uuid; v_from date;
begin
  if not (p_command like 'food\_%' or p_command like 'strength\_%' or p_command = 'transfer_import_batch') then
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

-- strength_log_activity: a new entry for the signed-in client. A retry with the same operation id returns the first
-- result (op_begin, BR-019; Task 84 AC 2).
create function public.strength_log_activity(p_operation_id uuid, p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_bad jsonb; a public.strength_activity_entries;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_log_activity', coalesce(p_entry, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_bad := private.strength_activity_invalid(p_entry);
  if v_bad is not null then return private.op_finish(p_operation_id, private.err('invalid', v_bad)); end if;
  insert into public.strength_activity_entries (client_id, activity_date, kind, duration_seconds, distance_m, steps,
    note)
  values (auth.uid(), private.strength_civil_date(p_entry->>'activityDate'),
          btrim(normalize(p_entry->>'kind', NFC)), (p_entry->>'durationSeconds')::numeric::integer,
          (p_entry->>'distanceM')::numeric, (p_entry->>'steps')::numeric::integer,
          nullif(btrim(normalize(coalesce(p_entry->>'note', ''), NFC)), ''))
  returning * into a;
  return private.op_finish(p_operation_id, private.ok(private.strength_activity_json(a)));
end $$;

-- strength_revise_activity: replaces the fields of a live entry under a base revision, as strength_revise_session.
-- A stale base revision answers stale_revision with the current record (Task 84 AC 3; BR-020, D-344).
create function public.strength_revise_activity(p_operation_id uuid, p_activity_id uuid, p_base_revision integer,
  p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_bad jsonb; a public.strength_activity_entries;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_revise_activity', jsonb_build_object(
    'activity_id', p_activity_id, 'base_revision', p_base_revision, 'entry', p_entry));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then                                                     -- D-431
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into a from public.strength_activity_entries
   where id = p_activity_id and client_id = auth.uid() and deleted_at is null for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if a.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', a.revision, 'current', private.strength_activity_json(a))));
  end if;
  v_bad := private.strength_activity_invalid(p_entry);
  if v_bad is not null then return private.op_finish(p_operation_id, private.err('invalid', v_bad)); end if;
  update public.strength_activity_entries
     set activity_date = private.strength_civil_date(p_entry->>'activityDate'),
         kind = btrim(normalize(p_entry->>'kind', NFC)),
         duration_seconds = (p_entry->>'durationSeconds')::numeric::integer,
         distance_m = (p_entry->>'distanceM')::numeric,
         steps = (p_entry->>'steps')::numeric::integer,
         note = nullif(btrim(normalize(coalesce(p_entry->>'note', ''), NFC)), ''),
         revision = revision + 1, updated_at = now()
   where id = a.id
  returning * into a;
  return private.op_finish(p_operation_id, private.ok(private.strength_activity_json(a)));
end $$;

-- strength_set_activity_deleted: soft delete or restore (Undo) under a base revision; revision + 1 (ADR-025).
create function public.strength_set_activity_deleted(p_operation_id uuid, p_activity_id uuid,
  p_base_revision integer, p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; a public.strength_activity_entries;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_activity_deleted', jsonb_build_object(
    'activity_id', p_activity_id, 'base_revision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;
  select * into a from public.strength_activity_entries
   where id = p_activity_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if a.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', a.revision, 'current', private.strength_activity_json(a))));
  end if;
  update public.strength_activity_entries
     set deleted_at = case when p_deleted then now() end, revision = revision + 1, updated_at = now()
   where id = a.id
  returning * into a;
  return private.op_finish(p_operation_id, private.ok(private.strength_activity_json(a)));
end $$;

-- strength_list_activities (own): live entries between two civil dates (null = open end), newest first. Invoker:
-- row-level security decides, so only the owner's rows are returned (ADR-030 Decision 1, Task 84 AC 5). The value is
-- built inline (the shape of private.strength_activity_json): API roles cannot execute private functions (D-436).
create function public.strength_list_activities(p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'clientId', a.client_id, 'activityDate', a.activity_date,
      'kind', a.kind, 'durationSeconds', a.duration_seconds, 'distanceM', a.distance_m::text, 'steps', a.steps,
      'note', a.note, 'revision', a.revision, 'deletedAt', a.deleted_at)
    order by a.activity_date desc, a.created_at desc), '[]'::jsonb)
  from public.strength_activity_entries a
  where a.client_id = (select auth.uid()) and a.deleted_at is null
    and (p_from is null or a.activity_date >= p_from) and (p_to is null or a.activity_date <= p_to);
$$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_log_activity(uuid, jsonb) to authenticated;
grant execute on function public.strength_revise_activity(uuid, uuid, integer, jsonb) to authenticated;
grant execute on function public.strength_set_activity_deleted(uuid, uuid, integer, boolean) to authenticated;
grant execute on function public.strength_list_activities(date, date) to authenticated;
