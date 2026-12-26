-- food_save_recipe_steps (Tasks 178 and 179; F-114 Batch-prep plan; the step write Task 177 left out). Sources: ADR-039
-- (table), ADR-010 (idempotent commands), ADR-012 (errors are values), ADR-025 (owner-only), ADR-028 (the health consent
-- gate covers every `food_` command through `private.op_begin`). Forward-only and additive (QG-10).
--
-- Replaces the steps of one of the caller's recipes. The position of a step is its place in the list, so the order the
-- client set is the stored order (Question 103: the client may reorder manually). No step kind and no computed ordering
-- (ADR-039 decision 4). The recipe's revision guards the replace and moves on with it.

-- p_input = { recipeId, baseRevision, steps: [{ text, minutes? }] }. An empty list removes every step. A refusal is a
-- typed value naming the field and, for a step, its 1-based `line`, and stores nothing.
create function public.food_save_recipe_steps(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_step jsonb; v_pos integer := 0; v_field text; v_code text; cur public.food_recipes;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_recipe_steps', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_input->>'recipeId', '') !~* v_uuid then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"recipeId","code":"invalid"}'));
  end if;
  if coalesce(p_input->>'baseRevision', '') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if jsonb_typeof(p_input->'steps') is distinct from 'array' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"steps","code":"required"}'));
  end if;
  if jsonb_array_length(p_input->'steps') > 100 then                                              -- size cap
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"steps","code":"too_many"}'));
  end if;

  for v_step in select value from jsonb_array_elements(p_input->'steps') loop
    v_pos := v_pos + 1;
    v_field := null;
    if jsonb_typeof(v_step) is distinct from 'object' then
      v_field := 'steps'; v_code := 'required';
    elsif btrim(coalesce(v_step->>'text', '')) = '' then
      v_field := 'text'; v_code := 'required';
    elsif char_length(btrim(v_step->>'text')) > 2000 then
      v_field := 'text'; v_code := 'too_long';
    elsif v_step->>'minutes' is not null and v_step->>'minutes' !~ '^[0-9]{1,5}$' then
      v_field := 'minutes'; v_code := 'whole';
    end if;
    if v_field is not null then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_field, 'code', v_code, 'line', v_pos)));
    end if;
  end loop;

  select * into cur from public.food_recipes
   where id = (p_input->>'recipeId')::uuid and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> (p_input->>'baseRevision')::integer then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.recipe_json(cur))));
  end if;

  delete from public.food_recipe_steps where recipe_id = cur.id;
  insert into public.food_recipe_steps (recipe_id, client_id, position, text, minutes)
  select cur.id, auth.uid(), t.ord::integer, btrim(t.step->>'text'), (t.step->>'minutes')::integer
    from jsonb_array_elements(p_input->'steps') with ordinality as t(step, ord);
  update public.food_recipes set updated_at = now(), revision = cur.revision + 1 where id = cur.id returning * into cur;

  return private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('recipeId', cur.id, 'revision', cur.revision)));
end $$;

-- Exposed function of this file (§4.8, D-438): last statement of the file.
grant execute on function public.food_save_recipe_steps(uuid, jsonb) to authenticated;
