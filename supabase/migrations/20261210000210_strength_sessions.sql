-- strength_sessions (WP-041; F-008, F-004). Source: docs/flow-04/data-model.md §4.5 (strength_sessions, strength_sets,
-- strength_finish_session in full) and §6.2 (idempotent finish, D-426). Only confirmed sessions reach the server; the
-- draft stays on the device (D-316). Reads are owner-only now: the trainer branch
-- `or (deleted_at is null and private.can_read(auth.uid(), client_id, 'workouts', session_date))` is added to the
-- session policy by the trainer-read package (WP-059); the set policy follows the session policy, so it needs no change.

create table public.strength_sessions (
  id                   uuid primary key,
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  session_date         date not null,
  entry_zone           text not null,
  source               text not null check (source in ('logged', 'imported')),
  confirmed_at         timestamptz not null default now(),
  updated_at           timestamptz,
  deleted_at           timestamptz,
  revision             integer not null default 1 check (revision >= 1),
  created_operation_id uuid not null,
  unique (id, client_id)
);
create unique index strength_sessions_one_per_finish
  on public.strength_sessions (created_operation_id) where source = 'logged';     -- BR-019, [B:402]
create index strength_sessions_client_date on public.strength_sessions (client_id, session_date) where deleted_at is null;

create table public.strength_sets (
  id                       uuid primary key,
  session_id               uuid not null,
  client_id                uuid not null,
  exercise_id              uuid not null,
  position                 integer not null check (position >= 1),
  load_value               numeric not null check (load_value >= 0),
  load_unit                text not null check (load_unit in ('kg', 'lb')),
  reps                     integer not null check (reps >= 1),                     -- AC-F008-02, D-352
  excluded_from_comparison boolean not null default false,
  foreign key (session_id, client_id) references public.strength_sessions (id, client_id) on delete cascade,
  foreign key (exercise_id, client_id) references public.strength_exercises (id, client_id),
  unique (session_id, position) deferrable initially deferred
);
create index strength_sets_client_exercise on public.strength_sets (client_id, exercise_id);

alter table public.strength_sessions enable row level security;
alter table public.strength_sets     enable row level security;
grant select on public.strength_sessions, public.strength_sets to authenticated;
create policy strength_sessions_owner on public.strength_sessions for select to authenticated
  using (client_id = (select auth.uid()));
create policy strength_sets_via_session on public.strength_sets for select to authenticated
  using (exists (select 1 from public.strength_sessions s where s.id = strength_sets.session_id));  -- session RLS applies

-- A civil date 'YYYY-MM-DD' that names a real day, else null (D-307; '2026-02-30' is not a date).
create function private.strength_civil_date(p_raw text) returns date
language plpgsql immutable set search_path = '' as $$
declare v date;
begin
  if coalesce(p_raw, '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return null; end if;
  begin
    v := p_raw::date;
  exception when others then
    return null;
  end;
  return case when to_char(v, 'YYYY-MM-DD') = p_raw then v end;
end $$;

-- One session as the client reads it (C-ST-13 shape): decimals as canonical strings (D-408), sets in order with the
-- exercise's current name. Used by commands only (security definer callers have checked ownership).
create function private.strength_session_json(p_session_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
    'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
    'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
        'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text, 'loadUnit', t.load_unit,
        'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison) order by t.position)
      from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
      where t.session_id = s.id), '[]'::jsonb))
  from public.strength_sessions s where s.id = p_session_id;
$$;

-- Validates an ordered set list for p_client (finish and revise share it): positions 1..n, reps an integer >= 1,
-- load >= 0 written as a plain decimal, unit kg or lb, an exercise of the client, set ids distinct (D-352, BR-015).
-- Returns null when valid, else the 1-based position of the first invalid set.
create function private.strength_invalid_set(p_client uuid, p_sets jsonb) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare v_set jsonb; v_n int := 0;
begin
  if jsonb_typeof(p_sets) is distinct from 'array' then return 0; end if;
  if (select count(distinct x->>'id') from jsonb_array_elements(p_sets) x) <> jsonb_array_length(p_sets) then
    return 0;
  end if;
  for v_set in select * from jsonb_array_elements(p_sets) loop
    v_n := v_n + 1;
    if jsonb_typeof(v_set) <> 'object'
       or coalesce(v_set->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(v_set->>'exerciseId', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(v_set->>'position', '') !~ '^[0-9]{1,9}$' or (v_set->>'position')::int <> v_n
       or coalesce(v_set->>'reps', '') !~ '^[0-9]{1,9}$' or (v_set->>'reps')::int < 1
       or coalesce(v_set->>'loadValue', '') !~ '^(0|[1-9][0-9]*)(\.[0-9]*[1-9])?$'
       or coalesce(v_set->>'loadUnit', '') not in ('kg', 'lb')
       or not exists (select 1 from public.strength_exercises
                      where id = (v_set->>'exerciseId')::uuid and client_id = p_client) then
      return v_n;
    end if;
  end loop;
  return null;
end $$;

-- C-ST-08 finishWorkout (F-008 step 3, SM-3 rows 9-11, BR-019, TV-022, AC-F004-01..03, D-314, D-426).
create function public.strength_finish_session(p_operation_id uuid, p_session jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
-- p_session: {id, sessionDate, entryZone, sets: [{id, exerciseId, position, loadValue, loadUnit, reps}], elapsedMs?}
declare v_prior jsonb; v_bad int; v_n int; v_result jsonb; v_existing public.strength_sessions;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_finish_session', coalesce(p_session, 'null'::jsonb) - 'elapsedMs');
  if v_prior is not null then return v_prior; end if;            -- exact retry: same session back (TV-022a)

  if jsonb_typeof(p_session) is distinct from 'object'
     or coalesce(p_session->>'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sessionId","code":"required"}'));
  end if;
  if jsonb_typeof(p_session->'sets') is distinct from 'array' or jsonb_array_length(p_session->'sets') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sets","code":"empty_session"}'));  -- D-314
  end if;
  if private.strength_civil_date(p_session->>'sessionDate') is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sessionDate","code":"not_a_date"}'));
  end if;
  if not private.valid_zone(p_session->>'entryZone') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  select * into v_existing from public.strength_sessions where id = (p_session->>'id')::uuid;
  if found then
    -- Never a second session (SM-3 row 11). The caller's own session answers so that the device can clear its draft
    -- even after its receipt was purged or its first answer was lost (D-426, FLOW 09 RV2-010).
    if v_existing.client_id <> auth.uid() then
      return private.op_finish(p_operation_id, private.err('operation_conflict'));
    end if;
    if v_existing.created_operation_id = p_operation_id then
      return private.op_finish(p_operation_id, private.ok(jsonb_build_object('sessionId', v_existing.id,
        'revision', v_existing.revision, 'confirmedAt', v_existing.confirmed_at,
        'setCount', (select count(*) from public.strength_sets where session_id = v_existing.id))));
    end if;
    return private.op_finish(p_operation_id, private.err('already_confirmed', jsonb_build_object(
      'sessionId', v_existing.id, 'revision', v_existing.revision)));
  end if;
  v_bad := private.strength_invalid_set(auth.uid(), p_session->'sets');
  if v_bad is not null then
    return private.op_finish(p_operation_id,
      private.err('invalid', jsonb_build_object('field', 'sets', 'code', 'invalid_set', 'position', v_bad)));
  end if;
  if exists (select 1 from public.strength_sets t, jsonb_array_elements(p_session->'sets') x
             where t.id = (x->>'id')::uuid) then                   -- a set id is never reused (D-401)
    return private.op_finish(p_operation_id, private.err('operation_conflict'));
  end if;
  v_n := jsonb_array_length(p_session->'sets');

  insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
  values ((p_session->>'id')::uuid, auth.uid(), (p_session->>'sessionDate')::date, p_session->>'entryZone',
          'logged', p_operation_id);
  insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps)
  select (s->>'id')::uuid, (p_session->>'id')::uuid, auth.uid(), (s->>'exerciseId')::uuid, (s->>'position')::int,
         (s->>'loadValue')::numeric, s->>'loadUnit', (s->>'reps')::int
  from jsonb_array_elements(p_session->'sets') s;

  perform private.record_event('workout_session_confirmed', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'session_id', (p_session->>'id')::uuid),
    case when coalesce(p_session->>'elapsedMs', '') ~ '^[0-9]{1,15}$'
         then jsonb_build_object('elapsed_ms', (p_session->>'elapsedMs')::bigint) else '{}'::jsonb end);  -- AC-F018-07
  v_result := private.ok(jsonb_build_object('sessionId', p_session->>'id', 'revision', 1,
    'confirmedAt', now(), 'setCount', v_n));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_finish_session(uuid, jsonb) to authenticated;
