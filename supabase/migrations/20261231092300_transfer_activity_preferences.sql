-- transfer_activity_preferences (Task 277, was PT-529; PF-036, F-126). Adds what the activity source screen needs on top of
-- 20261222060100_transfer_activities.sql (Task 274): the write command of transfer_activity_source_preferences (that
-- migration left it for a later task) and the two owner reads of the imported activities and the preferences. ADR-030
-- pattern: owner only, no trainer path, no can_read call; cardio stays outside the strength denominator. Receipt-backed
-- command (ADR-025, BR-019); typed errors, never clamped (ADR-012). The table has no client write grant: only this
-- function writes it. Additive and forward-only (QG-10): new functions, no table or policy changes.

-- transfer_set_activity_source_preference: sets the preferred source of one activity kind for the signed-in client
-- (an upsert). A retry with the same operation id returns the first result (op_begin). A blank or over-long text is
-- refused, never trimmed to fit.
create function public.transfer_set_activity_source_preference(
  p_operation_id uuid, p_activity_kind text, p_preferred_source text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_kind text; v_source text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'transfer_set_activity_source_preference',
    jsonb_build_object('activityKind', p_activity_kind, 'preferredSource', p_preferred_source));
  if v_prior is not null then return v_prior; end if;

  v_kind := btrim(normalize(coalesce(p_activity_kind, ''), NFC));
  v_source := btrim(normalize(coalesce(p_preferred_source, ''), NFC));
  if v_kind = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"activityKind","code":"required"}'));
  end if;
  if char_length(v_kind) > 64 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"activityKind","code":"too_long"}'));
  end if;
  if v_source = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"preferredSource","code":"required"}'));
  end if;
  if char_length(v_source) > 64 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"preferredSource","code":"too_long"}'));
  end if;

  insert into public.transfer_activity_source_preferences (client_id, activity_kind, preferred_source)
  values (auth.uid(), v_kind, v_source)
  on conflict (client_id, activity_kind) do update set preferred_source = excluded.preferred_source;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('activityKind', v_kind,
    'preferredSource', v_source)));
end $$;

-- transfer_list_imported_activities (own): the signed-in client's imported activities, newest first. Invoker: row-level
-- security returns only the owner's rows (ADR-030 Decision 1). Decimals are text (D-408).
create function public.transfer_list_imported_activities()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'source', a.source, 'sourceRef', a.source_ref,
      'startedAt', a.started_at, 'durationSeconds', a.duration_seconds, 'distanceM', a.distance_m::text,
      'energyKcal', a.energy_kcal::text)
    order by a.started_at desc, a.id), '[]'::jsonb)
  from public.transfer_imported_activities a
  where a.client_id = (select auth.uid());
$$;

-- transfer_list_activity_source_preferences (own): one row per activity kind the client has set.
create function public.transfer_list_activity_source_preferences()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('activityKind', p.activity_kind, 'preferredSource', p.preferred_source)
    order by p.activity_kind), '[]'::jsonb)
  from public.transfer_activity_source_preferences p
  where p.client_id = (select auth.uid());
$$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.transfer_set_activity_source_preference(uuid, text, text) to authenticated;
grant execute on function public.transfer_list_imported_activities() to authenticated;
grant execute on function public.transfer_list_activity_source_preferences() to authenticated;
