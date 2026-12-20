-- Task 241 (PT-439; PF-118): `effort` on the sets and in the set save commands. Builds on the commands as left by
-- 20261222040200_strength_sets_warmup.sql (Task 238), which are replaced here with the field added and nothing else
-- changed. Cites the strength table pattern of Question 65 (ADR-025 per Question 53). Forward-only (QG-10).
-- Contract: a set of the save payload may carry `effort`, a whole number from 1 to 10 (RPE; owner answer Question 114) or
-- null. A set with no rating stays null, never 0. A key that is absent means "no change" on a revise and null on a
-- finish; a value that is not a whole number from 1 to 10 (also 0, 11, a fraction, a string) is refused with `invalid`
-- field `sets`, code `invalid_set`, and the set's position, never clamped (QG-15). The table check is a second line.
-- The checks of private.strength_invalid_set and the warm-up and group checks are untouched (T-035). The owner reads and
-- the trainer reads are not changed in this task (Out: no UI, no automatic change of load); only the owner writes (T-018).

alter table public.strength_sets
  add column effort smallint,
  add constraint strength_sets_effort_range check (effort is null or effort between 1 and 10);

create or replace function private.strength_set_extras_invalid(p_client uuid, p_session_id uuid, p_sets jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_set jsonb; v_n int := 0; v_group uuid;
begin
  for v_set in select * from jsonb_array_elements(p_sets) loop
    v_n := v_n + 1;
    if v_set ? 'effort' and jsonb_typeof(v_set->'effort') <> 'null'
       and (jsonb_typeof(v_set->'effort') <> 'number' or (v_set->>'effort') !~ '^([1-9]|10)$') then
      return jsonb_build_object('field', 'sets', 'code', 'invalid_set', 'position', v_n);
    end if;
    if v_set ? 'isWarmup' and jsonb_typeof(v_set->'isWarmup') not in ('boolean', 'null') then
      return jsonb_build_object('field', 'sets', 'code', 'invalid_set', 'position', v_n);
    end if;
    if v_set ? 'groupId' and jsonb_typeof(v_set->'groupId') <> 'null' then
      if jsonb_typeof(v_set->'groupId') <> 'string'
         or (v_set->>'groupId') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        return jsonb_build_object('field', 'sets', 'code', 'invalid_set', 'position', v_n);
      end if;
      v_group := (v_set->>'groupId')::uuid;
      if exists (select 1 from public.strength_sets t
                  where t.client_id = p_client and t.group_id = v_group and t.session_id <> p_session_id) then
        return jsonb_build_object('field', 'sets', 'code', 'group_of_another_session', 'position', v_n);
      end if;
    end if;
  end loop;
  return null;
end $$;

create or replace function public.strength_finish_session(p_operation_id uuid, p_session jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
-- p_session: {id, sessionDate, entryZone, sets: [{id, exerciseId, position, loadValue, loadUnit, reps, groupId?, isWarmup?, effort?}], elapsedMs?}
declare v_prior jsonb; v_bad int; v_extra jsonb; v_n int; v_result jsonb; v_existing public.strength_sessions;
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
  -- One finish of a session id at a time (G-114, D-426): held until this transaction ends.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('strength_finish_session:' || ((p_session->>'id')::uuid)::text, 0));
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
  v_extra := private.strength_set_extras_invalid(auth.uid(), (p_session->>'id')::uuid, p_session->'sets');
  if v_extra is not null then
    return private.op_finish(p_operation_id, private.err('invalid', v_extra));
  end if;
  if exists (select 1 from public.strength_sets t, jsonb_array_elements(p_session->'sets') x
             where t.id = (x->>'id')::uuid) then                   -- a set id is never reused (D-401)
    return private.op_finish(p_operation_id, private.err('operation_conflict'));
  end if;
  v_n := jsonb_array_length(p_session->'sets');

  insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
  values ((p_session->>'id')::uuid, auth.uid(), (p_session->>'sessionDate')::date, p_session->>'entryZone',
          'logged', p_operation_id);
  insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps, group_id, is_warmup, effort)
  select (s->>'id')::uuid, (p_session->>'id')::uuid, auth.uid(), (s->>'exerciseId')::uuid, (s->>'position')::int,
         (s->>'loadValue')::numeric, s->>'loadUnit', (s->>'reps')::int,
         case when jsonb_typeof(s->'groupId') = 'string' then (s->>'groupId')::uuid end,
         coalesce((s->>'isWarmup')::boolean, false),
         case when jsonb_typeof(s->'effort') = 'number' then (s->>'effort')::smallint end
  from jsonb_array_elements(p_session->'sets') s;

  perform private.record_event('workout_session_confirmed', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'session_id', (p_session->>'id')::uuid),
    case when coalesce(p_session->>'elapsedMs', '') ~ '^[0-9]{1,15}$'
         then jsonb_build_object('elapsed_ms', (p_session->>'elapsedMs')::bigint) else '{}'::jsonb end);  -- AC-F018-07
  v_result := private.ok(jsonb_build_object('sessionId', p_session->>'id', 'revision', 1,
    'confirmedAt', now(), 'setCount', v_n));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- p_session: {sessionDate, sets: [{id, exerciseId, position, loadValue, loadUnit, reps, groupId?, isWarmup?, effort?}]}; an absent key keeps the stored value.
create or replace function public.strength_revise_session(p_operation_id uuid, p_session_id uuid, p_base_revision integer,
  p_session jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; s public.strength_sessions; v_bad int; v_date date; v_extra jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_revise_session', jsonb_build_object(
    'session_id', p_session_id, 'base_revision', p_base_revision, 'session', p_session));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then                                             -- D-431, TV-037
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into s from public.strength_sessions
   where id = p_session_id and client_id = auth.uid() and deleted_at is null for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;   -- BR-046
  if s.revision is distinct from p_base_revision then                         -- BR-020, TV-023
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', s.revision, 'current', private.strength_session_json(s.id))));
  end if;
  if jsonb_typeof(p_session) is distinct from 'object' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sets","code":"required"}'));
  end if;
  if jsonb_typeof(p_session->'sets') = 'array' and jsonb_array_length(p_session->'sets') = 0 then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"sets","code":"delete_session_instead"}'));   -- D-347, AC-F018-08
  end if;
  v_date := private.strength_civil_date(p_session->>'sessionDate');
  if v_date is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sessionDate","code":"not_a_date"}'));
  end if;
  v_bad := private.strength_invalid_set(auth.uid(), p_session->'sets');
  if v_bad is not null then
    return private.op_finish(p_operation_id,
      private.err('invalid', jsonb_build_object('field', 'sets', 'code', 'invalid_set', 'position', v_bad)));
  end if;
  v_extra := private.strength_set_extras_invalid(auth.uid(), s.id, p_session->'sets');
  if v_extra is not null then
    return private.op_finish(p_operation_id, private.err('invalid', v_extra));
  end if;
  if exists (select 1 from public.strength_sets t, jsonb_array_elements(p_session->'sets') x
             where t.id = (x->>'id')::uuid and t.session_id <> s.id) then  -- a set of another session
    return private.op_finish(p_operation_id, private.err('operation_conflict'));
  end if;

  delete from public.strength_sets t where t.session_id = s.id
    and not exists (select 1 from jsonb_array_elements(p_session->'sets') x where (x->>'id')::uuid = t.id);
  update public.strength_sets t set exercise_id = (x->>'exerciseId')::uuid, position = (x->>'position')::int,
         load_value = (x->>'loadValue')::numeric, load_unit = x->>'loadUnit', reps = (x->>'reps')::int,
         group_id = case when x ? 'groupId' then (case when jsonb_typeof(x->'groupId') = 'string' then (x->>'groupId')::uuid end) else t.group_id end,
         is_warmup = case when x ? 'isWarmup' then coalesce((x->>'isWarmup')::boolean, false) else t.is_warmup end,
         effort = case when x ? 'effort' then (case when jsonb_typeof(x->'effort') = 'number' then (x->>'effort')::smallint end) else t.effort end
    from jsonb_array_elements(p_session->'sets') x
   where t.session_id = s.id and t.id = (x->>'id')::uuid;
  insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps, group_id, is_warmup, effort)
  select (x->>'id')::uuid, s.id, s.client_id, (x->>'exerciseId')::uuid, (x->>'position')::int,
         (x->>'loadValue')::numeric, x->>'loadUnit', (x->>'reps')::int,
         case when jsonb_typeof(x->'groupId') = 'string' then (x->>'groupId')::uuid end,
         coalesce((x->>'isWarmup')::boolean, false),
         case when jsonb_typeof(x->'effort') = 'number' then (x->>'effort')::smallint end
    from jsonb_array_elements(p_session->'sets') x
   where not exists (select 1 from public.strength_sets t where t.id = (x->>'id')::uuid);
  update public.strength_sessions set session_date = v_date, revision = revision + 1, updated_at = now()
   where id = s.id;
  return private.op_finish(p_operation_id, private.ok(private.strength_session_json(s.id)));
end $$;

grant execute on function public.strength_finish_session(uuid, jsonb) to authenticated;
grant execute on function public.strength_revise_session(uuid, uuid, integer, jsonb) to authenticated;
