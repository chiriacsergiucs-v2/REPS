-- Undo of a deleted set of a confirmed session (D-342, audit P5-03): strength_revise_session inserts the set again, so
-- it takes the set's `excludedFromComparison` on insert; without it an excluded imported set would come back counted.
-- An existing set keeps its stored flag (the update is unchanged). Signature and grants are unchanged.
-- p_session: {sessionDate, sets: [{id, exerciseId, position, loadValue, loadUnit, reps, groupId?, isWarmup?, effort?,
-- excludedFromComparison?}]}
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
  select x.n::int into v_bad from jsonb_array_elements(p_session->'sets') with ordinality x(s, n)
   where x.s ? 'excludedFromComparison' and jsonb_typeof(x.s->'excludedFromComparison') not in ('boolean', 'null')
   order by x.n limit 1;
  if v_bad is not null then
    return private.op_finish(p_operation_id,
      private.err('invalid', jsonb_build_object('field', 'sets', 'code', 'invalid_set', 'position', v_bad)));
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
  insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps, group_id, is_warmup, effort,
    excluded_from_comparison)
  select (x->>'id')::uuid, s.id, s.client_id, (x->>'exerciseId')::uuid, (x->>'position')::int,
         (x->>'loadValue')::numeric, x->>'loadUnit', (x->>'reps')::int,
         case when jsonb_typeof(x->'groupId') = 'string' then (x->>'groupId')::uuid end,
         coalesce((x->>'isWarmup')::boolean, false),
         case when jsonb_typeof(x->'effort') = 'number' then (x->>'effort')::smallint end,
         coalesce((x->>'excludedFromComparison')::boolean, false)
    from jsonb_array_elements(p_session->'sets') x
   where not exists (select 1 from public.strength_sets t where t.id = (x->>'id')::uuid);
  update public.strength_sessions set session_date = v_date, revision = revision + 1, updated_at = now()
   where id = s.id;
  return private.op_finish(p_operation_id, private.ok(private.strength_session_json(s.id)));
end $$;
