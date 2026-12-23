-- food_save_serving refuses a serving for a food per 100 mL (Task 194, F-030): mass only, nothing converted. The model
-- and the screens refuse it already; this makes the database decide (ADR-009). Forward-only: the function of
-- 20261231092600 with that one check added; its grant is kept by `create or replace`. No stored row is changed.
create or replace function public.food_save_serving(p_operation_id uuid, p_serving jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_state text; cur public.food_personal_servings; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_serving', coalesce(p_serving, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(coalesce(p_serving->>'name', ''));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then                                                            -- typed_bounds convention
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}'));
  end if;
  if coalesce(p_serving->>'grams', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' or (p_serving->>'grams')::numeric <= 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"grams","code":"positive"}'));
  end if;
  v_state := coalesce(p_serving->>'preparationState', 'not_stated');
  if v_state not in ('as_sold', 'prepared', 'not_stated') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"preparationState","code":"invalid"}'));
  end if;
  if coalesce(p_serving->>'foodId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodId","code":"invalid"}'));
  end if;
  if not exists (select 1 from public.food_personal_foods
                  where id = (p_serving->>'foodId')::uuid and client_id = auth.uid() and deleted_at is null) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  -- Mass only: a serving in grams of a food per 100 mL would need a volume-to-weight conversion, which nothing does.
  if exists (select 1 from public.food_personal_foods
              where id = (p_serving->>'foodId')::uuid and client_id = auth.uid() and basis <> 'per_100_g') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodId","code":"mass_only"}'));
  end if;

  insert into public.food_personal_servings (food_id, client_id, name, grams, preparation_state, created_operation_id)
  values ((p_serving->>'foodId')::uuid, auth.uid(), v_name, trim_scale((p_serving->>'grams')::numeric), v_state,
    p_operation_id)
  returning * into cur;

  v_result := private.ok(private.personal_serving_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;
