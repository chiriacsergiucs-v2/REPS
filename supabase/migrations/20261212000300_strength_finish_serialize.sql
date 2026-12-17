-- strength_finish_session: serialize finishes of one session (G-114; D-426, SM-3 row 11, BR-019). Forward-only fix
-- of 20261210000210_strength_sessions.sql, which is applied and stays unchanged (QG-10).
-- The race: two finishes of one session id under two operation ids, sent at once, both passed the session lookup
-- before either committed. The loser then saw the winner's sets at its set-id check and answered
-- `operation_conflict`, which op_finish stored in its receipt, so every retry kept answering it; or it reached the
-- insert and raised 23505 on the session key (CI run 48668091903, S3 job 149586617502).
-- The fix: a transaction-level advisory lock on the session id, taken just before the lookup. A second finish of the
-- same session waits for the first to commit or roll back; under read committed its next statement sees the committed
-- session, so it answers `already_confirmed {sessionId, revision}` and its receipt stores that answer. Finishes of
-- different sessions take different keys and never wait for each other. Without overlap the lock is free and the
-- function answers exactly as before. Signature, security definer, search_path and grant are those of the original.
create or replace function public.strength_finish_session(p_operation_id uuid, p_session jsonb)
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

-- `create or replace` keeps the owner and the existing grant; restated so the grant is visible here (§4.8, D-438).
grant execute on function public.strength_finish_session(uuid, jsonb) to authenticated;
