-- A trainer's goal and a trainer's note edit lock the consent relationship `for share` before they ask can_read, as
-- coaching_publish_note does (D-432; audit P6-02; BR-023, ADR-009). Without the lock a revocation that commits between
-- the check and the write let the write through. consent_change_grant locks the row `for update`. Forward-only (QG-10).

-- Trainer goal: as 20261216000100_food_goals_nutrients_targets.sql, with the lock.
create or replace function public.food_set_trainer_goal(p_operation_id uuid, p_client_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_error jsonb; cur public.food_goals; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_client_id is null then return private.err('invalid', '{"field":"clientId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_trainer_goal', jsonb_build_object('clientId', p_client_id,
    'input', coalesce(p_input, '{}'::jsonb)));
  if v_prior is not null then return v_prior; end if;
  v_error := private.goal_validate(coalesce(p_input, '{}'::jsonb));
  if v_error is not null then return private.op_finish(p_operation_id, v_error); end if;
  -- Lock order (D-432): the relationship is locked `for share` before the decision, so a concurrent revocation either
  -- committed before the check or waits until this transaction ends.
  perform 1 from public.consent_relationships
   where client_id = p_client_id and trainer_id = auth.uid() and state = 'accepted' for share;
  if p_client_id = auth.uid()
     or not private.can_read(auth.uid(), p_client_id, 'nutrition', (p_input->>'effectiveFrom')::date) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  insert into public.food_goals (client_id, set_by, effective_from, energy_value, energy_unit, protein_g, fat_g,
    carbohydrate_g, created_operation_id)
  values (p_client_id, auth.uid(), (p_input->>'effectiveFrom')::date,
    trim_scale((p_input->'energy'->>'value')::numeric), p_input->'energy'->>'unit',
    (p_input->>'proteinG')::numeric, (p_input->>'fatG')::numeric, (p_input->>'carbohydrateG')::numeric,
    p_operation_id)
  returning * into cur;
  v_result := private.ok(private.goal_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Note edit: as 20261231091800_typed_bounds.sql, with the lock.
create or replace function public.coaching_edit_note(p_operation_id uuid, p_note_id uuid, p_base_revision integer, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; n public.coaching_session_notes; s public.strength_sessions;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_edit_note', jsonb_build_object(
    'note_id', p_note_id, 'base_revision', p_base_revision, 'body', p_body));
  if v_prior is not null then return v_prior; end if;
  if char_length(btrim(coalesce(p_body, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}')); end if;

  if char_length(btrim(coalesce(p_body, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"empty"}'));
  end if;
  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into n from public.coaching_session_notes where id = p_note_id for update;
  if found then
    select * into s from public.strength_sessions where id = n.session_id and deleted_at is null;
  end if;
  -- Lock order (D-432), as coaching_publish_note: the relationship is locked `for share` before the decision.
  perform 1 from public.consent_relationships
   where client_id = s.client_id and trainer_id = auth.uid() and state = 'accepted' for share;
  -- Not the author, or the session no longer readable: one answer, nothing changed (D-424, D-349).
  if n.id is null or n.trainer_id <> auth.uid() or s.id is null
     or not private.can_read(auth.uid(), s.client_id, 'workouts', s.session_date) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  if n.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', n.revision, 'current', private.coaching_note_json(n.id))));
  end if;
  update public.coaching_session_notes
     set body = btrim(p_body), edited_at = now(), revision = revision + 1
   where id = n.id;
  return private.op_finish(p_operation_id, private.ok(private.coaching_note_json(n.id)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file. create or replace keeps the earlier
-- grants; they are repeated so the file states the API surface.
grant execute on function public.food_set_trainer_goal(uuid, uuid, jsonb) to authenticated;
grant execute on function public.coaching_edit_note(uuid, uuid, integer, text) to authenticated;
