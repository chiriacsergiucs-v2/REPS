-- food_start_fast and the reopen path of food_revise_fast answer `already_open` under a race (Task 803; issue ledger
-- S22; QG-15, ADR-012). Source: 20261215000100_food_water_fasting.sql. Both checked for an open fast and then wrote with
-- no lock, so two devices at once both passed the check and the second hit the unique index food_fasts_one_open with a
-- raw 23505. Each now takes a transaction-scoped advisory lock keyed on the caller before that check, so the second
-- caller waits for the first to commit and then sees its open fast. Forward-only: both functions are replaced with the
-- same signature, security definer, empty search_path and grants (kept by `create or replace`); nothing else changes.

create or replace function public.food_start_fast(p_operation_id uuid, p_started_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_fasts; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_start_fast', jsonb_build_object('startedAt', p_started_at));
  if v_prior is not null then return v_prior; end if;
  if p_started_at is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"startedAt","code":"required"}'));
  end if;

  perform pg_advisory_xact_lock(hashtextextended('food_fast:' || auth.uid()::text, 0));   -- one open fast (Task 803)
  select * into cur from public.food_fasts where client_id = auth.uid() and ended_at is null;
  if found then
    return private.op_finish(p_operation_id, private.err('already_open', jsonb_build_object(
      'current', private.fast_json(cur))));
  end if;
  insert into public.food_fasts (client_id, started_at, created_operation_id)
  values (auth.uid(), p_started_at, p_operation_id)
  returning * into cur;
  v_result := private.ok(private.fast_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_revise_fast(p_operation_id uuid, p_fast_id uuid, p_base_revision integer,
  p_started_at timestamptz, p_ended_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_fasts; v_other public.food_fasts; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'food_revise_fast', jsonb_build_object('fastId', p_fast_id,
    'baseRevision', p_base_revision, 'startedAt', p_started_at, 'endedAt', p_ended_at));
  if v_prior is not null then return v_prior; end if;
  if p_started_at is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"startedAt","code":"required"}'));
  end if;

  select * into cur from public.food_fasts where id = p_fast_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.fast_json(cur))));
  end if;
  if p_ended_at is not null and p_ended_at < p_started_at then
    return private.op_finish(p_operation_id, private.err('end_before_start'));
  end if;
  if p_ended_at is null then
    perform pg_advisory_xact_lock(hashtextextended('food_fast:' || auth.uid()::text, 0)); -- one open fast (Task 803)
    select * into v_other from public.food_fasts
     where client_id = auth.uid() and ended_at is null and id <> cur.id;
    if found then
      return private.op_finish(p_operation_id, private.err('already_open', jsonb_build_object(
        'current', private.fast_json(v_other))));
    end if;
  end if;
  update public.food_fasts set started_at = p_started_at, ended_at = p_ended_at, revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(private.fast_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): the grants carry over a replace; restated as the last statements.
grant execute on function public.food_start_fast(uuid, timestamptz) to authenticated;
grant execute on function public.food_revise_fast(uuid, uuid, integer, timestamptz, timestamptz) to authenticated;
