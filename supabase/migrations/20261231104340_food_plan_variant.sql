-- Plan variant and medication flag on food_plan_settings (Task 434, PT-823; PF-046 GLP-1 three-meal plan mode).
-- Forward-only and additive: two columns and a new body of food_set_plan_settings; its grant stays.
--
-- `plan_variant` is `default` or `three_meals`; what a three-meal plan contains is not decided here (Task 435).
-- `medication_flag` is nullable: null means not stated. Both columns are read under the existing owner policy (owner
-- with a current health consent, no trainer branch). The command takes optional `planVariant` and `medicationFlag`:
-- an absent key keeps the stored value, `medicationFlag: null` clears it. The flag is never part of the result, so it
-- is not kept in the operation receipt (only the input hash is); the owner reads it from the table (QG-05).

alter table public.food_plan_settings
  add column plan_variant text not null default 'default' check (plan_variant in ('default', 'three_meals')),
  add column medication_flag boolean;

create or replace function public.food_set_plan_settings(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_days integer; v_source text; cur public.food_plan_settings; v_result jsonb;
  v_variant text; v_flag boolean;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_plan_settings', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if jsonb_typeof(p_input->'hardDaysPerWeek') is distinct from 'number' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"hardDaysPerWeek","code":"required"}'));
  end if;
  if (p_input->>'hardDaysPerWeek')::numeric <> trunc((p_input->>'hardDaysPerWeek')::numeric) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"hardDaysPerWeek","code":"not_integer"}'));
  end if;
  if (p_input->>'hardDaysPerWeek')::numeric not between 0 and 7 then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"hardDaysPerWeek","code":"out_of_range","min":0,"max":7}'));
  end if;
  v_days := (p_input->>'hardDaysPerWeek')::numeric::integer;

  if jsonb_typeof(p_input->'targetSource') is distinct from 'string' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"targetSource","code":"required"}'));
  end if;
  v_source := p_input->>'targetSource';
  if v_source not in ('manual', 'trainer', 'calculated') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"targetSource","code":"invalid"}'));
  end if;

  if p_input ? 'planVariant' then
    if jsonb_typeof(p_input->'planVariant') is distinct from 'string'
       or p_input->>'planVariant' not in ('default', 'three_meals') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"planVariant","code":"invalid"}'));
    end if;
    v_variant := p_input->>'planVariant';
  end if;
  if p_input ? 'medicationFlag' then
    if jsonb_typeof(p_input->'medicationFlag') not in ('boolean', 'null') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"medicationFlag","code":"invalid"}'));
    end if;
    v_flag := (p_input->>'medicationFlag')::boolean;
  end if;

  insert into public.food_plan_settings as s
    (client_id, hard_days_per_week, target_source, plan_variant, medication_flag, last_operation_id)
  values (auth.uid(), v_days, v_source, coalesce(v_variant, 'default'), v_flag, p_operation_id)
  on conflict (client_id) do update
    set hard_days_per_week = excluded.hard_days_per_week, target_source = excluded.target_source,
        plan_variant = coalesce(v_variant, s.plan_variant),
        medication_flag = case when p_input ? 'medicationFlag' then v_flag else s.medication_flag end,
        revision = s.revision + 1, updated_at = now(), last_operation_id = excluded.last_operation_id
  returning * into cur;
  v_result := private.ok(jsonb_build_object('hardDaysPerWeek', cur.hard_days_per_week,
    'targetSource', cur.target_source,
    'planVariant', cur.plan_variant, 'revision', cur.revision));
  return private.op_finish(p_operation_id, v_result);
end $$;
