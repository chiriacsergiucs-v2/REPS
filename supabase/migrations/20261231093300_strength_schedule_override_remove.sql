-- strength_remove_schedule_override (Task 158, PF-037; F-108; acceptance 2 "an override can be set and removed").
-- Source: ADR-034 decisions 4 and 10 and its revision 2026-12-20 (the schedule is owner-only), ADR-010 (idempotent
-- commands), ADR-012 (errors are values), D-494 (a delete stays possible without a current health consent). Forward-only
-- and additive: one command; no table, column or policy changes. The row is deleted: the select-only owner policy of
-- migration 20261231060100 stays the only policy, so this function is the only way to remove a row.

-- D-494: a removal needs no health consent. The exempt list of private.health_consent_subject is extended in place, so
-- an entry added to the list by another migration is kept; the block fails when the list is not where it is expected.
do $migration$
declare
  v_def text := pg_catalog.pg_get_functiondef('private.health_consent_subject(text,jsonb)'::regprocedure);
  v_new text;
begin
  v_new := pg_catalog.replace(v_def, '''strength_set_activity_deleted''',
    '''strength_set_activity_deleted'', ''strength_remove_schedule_override''');
  if v_new = v_def then
    raise exception 'health_consent_subject: the delete exemption list was not found';
  end if;
  execute v_new;
end $migration$;

-- Input p_override: `date` (ISO date) and `action` (`move`, `skip`, `retime` or `intensity`). The actor is the session
-- account, never a parameter, so only the caller's own row can be named. The base revision is that of the row; a
-- different current revision is `stale_revision` with the current row, and no row (never set, or already removed) is
-- `not_found`. Nothing is written by a refusal. The same operation id returns the first result (BR-019).
create function public.strength_remove_schedule_override(p_operation_id uuid, p_base_revision integer, p_override jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_date date; v_action text; o public.strength_schedule_overrides;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  -- `deleted: true` marks the call as a delete for the consent exemption above.
  v_prior := private.op_begin(p_operation_id, 'strength_remove_schedule_override', jsonb_build_object(
    'base_revision', p_base_revision, 'override', p_override, 'deleted', true));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if jsonb_typeof(p_override) is distinct from 'object' or jsonb_typeof(p_override->'date') is distinct from 'string'
     or (p_override->>'date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"date","code":"required"}'));
  end if;
  begin
    v_date := (p_override->>'date')::date;
  exception when others then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"date","code":"invalid"}'));
  end;
  if jsonb_typeof(p_override->'action') is distinct from 'string' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"action","code":"required"}'));
  end if;
  v_action := p_override->>'action';
  if v_action not in ('move', 'skip', 'retime', 'intensity') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"action","code":"invalid"}'));
  end if;

  -- The lock of strength_set_schedule_override, so a set and a removal of one row run one after the other.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('strength_set_schedule_override:' || auth.uid()::text, 0));
  select * into o from public.strength_schedule_overrides
   where client_id = auth.uid() and override_date = v_date and action = v_action for update;
  if not found then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  if o.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', o.revision, 'current', private.strength_schedule_override_json(o))));
  end if;
  delete from public.strength_schedule_overrides
   where client_id = auth.uid() and override_date = v_date and action = v_action;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('date', v_date, 'action', v_action)));
end $$;

-- Exposed function of this file (§4.8, D-438): last statement.
grant execute on function public.strength_remove_schedule_override(uuid, integer, jsonb) to authenticated;
