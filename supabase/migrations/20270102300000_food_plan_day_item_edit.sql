-- food_update_plan_day_item and food_delete_plan_day_item (F-066 Today checklist; Lista de azi drawing: "Editează",
-- "Șterge"). Only hand-added items (`plan_id` null): a planned meal follows its plan, and the plan sync would bring a
-- renamed or removed one back. Owner-only, as 20261231800000. Forward-only and additive (QG-10).

-- p_input = { itemId, baseRevision, label }.
create function public.food_update_plan_day_item(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_label text; cur public.food_plan_day_items;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_update_plan_day_item', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'itemId', '') !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"itemId","code":"invalid"}'));
  end if;
  if coalesce(p_input->>'baseRevision', '') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_label := btrim(coalesce(p_input->>'label', ''));
  if v_label = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"label","code":"required"}'));
  end if;
  if char_length(v_label) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"label","code":"too_long"}'));
  end if;
  select * into cur from public.food_plan_day_items
   where id = (p_input->>'itemId')::uuid and client_id = auth.uid() and plan_id is null for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> (p_input->>'baseRevision')::integer then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.plan_day_item_json(cur))));
  end if;
  update public.food_plan_day_items set label = v_label, revision = cur.revision + 1, updated_at = now()
   where id = cur.id returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.plan_day_item_json(cur)));
end $$;

-- p_input = { itemId, baseRevision }.
create function public.food_delete_plan_day_item(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_plan_day_items;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_delete_plan_day_item', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'itemId', '') !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"itemId","code":"invalid"}'));
  end if;
  if coalesce(p_input->>'baseRevision', '') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into cur from public.food_plan_day_items
   where id = (p_input->>'itemId')::uuid and client_id = auth.uid() and plan_id is null for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> (p_input->>'baseRevision')::integer then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.plan_day_item_json(cur))));
  end if;
  delete from public.food_plan_day_items where id = cur.id;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('id', cur.id)));
end $$;

grant execute on function public.food_update_plan_day_item(uuid, jsonb),
  public.food_delete_plan_day_item(uuid, jsonb) to authenticated;
