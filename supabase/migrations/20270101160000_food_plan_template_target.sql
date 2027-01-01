-- Starter plan portions scaled to a calorie target (setup wizard, goal setup-wizard-2027-01-01):
-- food_apply_plan_template takes an optional `targetKcal` (a decimal string). Each portion is then the template portion
-- times the target over the template's average energy per day, in numeric arithmetic, rounded UP to 0.1 g or ml, so
-- that a day is never below the target (the template days are equal). Without it the template portions are used. Macros scale with the portions; they are not
-- fitted to macro targets. Forward-only (QG-10): the live function is edited, not copied.

do $$
declare
  v_oid oid := 'public.food_apply_plan_template(uuid, jsonb)'::regprocedure;
  v_def text := pg_catalog.pg_get_functiondef(v_oid);
  v_edit text[];
  v_new text;
begin
  foreach v_edit slice 1 in array array[
    ['v_ok boolean; ', 'v_ok boolean; v_target numeric; v_daily numeric; '],
    -- After the first pass, so that every line has been checked.
    ['  -- One plan per client and week (ADR-048).',
$edit$  if p_input ? 'targetKcal' then
    if coalesce(p_input->>'targetKcal', '') !~ v_decimal or (p_input->>'targetKcal')::numeric <= 0 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"targetKcal","code":"invalid"}'));
    end if;
    v_target := (p_input->>'targetKcal')::numeric;
    select sum((i->>'portion')::numeric * (i->'food'->>'energyValue')::numeric / 100
        / case i->'food'->>'energyUnit' when 'kJ' then 4.184 else 1 end) / count(distinct i->>'weekday')
      into v_daily from jsonb_array_elements(v_body->'items') i;
    if coalesce(v_daily, 0) <= 0 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"template","code":"invalid"}'));
    end if;
  end if;

  -- One plan per client and week (ADR-048).$edit$],
    ['trim_scale((v_item->>''portion'')::numeric))',
     'case when v_target is null then trim_scale((v_item->>''portion'')::numeric)
      else trim_scale(ceil((v_item->>''portion'')::numeric * v_target * 10 / v_daily) / 10) end)']
  ] loop
    v_new := replace(v_def, v_edit[1], v_edit[2]);
    if v_new = v_def then raise exception 'food_apply_plan_template: % not found', v_edit[1]; end if;
    v_def := v_new;
  end loop;
  execute v_def;
end $$;
