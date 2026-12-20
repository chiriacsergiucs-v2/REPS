-- food_plan_settings and food_set_plan_settings (Task 316, PT-613; PF-061 hard training days for the meal plan; F-110
-- Training-aware weekly meal plan). Source: ADR-025 (one additive owner-only food pattern, cited per Questions 53 and
-- 64: own row type, `client_id`, row-level security, a command with an operation id, no trainer path), ADR-010
-- (idempotent commands), ADR-012 (errors are values), owner decision G2 2026-12-20. Forward-only and additive: one
-- table and one command, nothing else.
--
-- One row per client holds the number of hard training days per week and where the figure came from. The range of
-- `hard_days_per_week` is the integer 0 to 7 in the database (a week has seven days); an out-of-range or non-integer
-- value is a typed refusal and is never clamped (ADR-012). The app's default choice of 2 to 5 is a screen concern, not
-- stored here. `target_source` is one of `manual`, `trainer`, `calculated`; `calculated` is reserved (the calculator
-- PF-027 is not built) and `trainer` is reserved for a later coaching path: this command is the owner's own write and
-- takes the three values as given.
--
-- Domain edge (T-017): no foreign key and no read points into a strength table; the only reference is the owner's
-- profile. This migration does not generate a plan and adds no allergy or cooking filter (PF-063). Owner-only: the
-- select policy allows the owner and no one else and no `private.can_read` call exists, so a trainer reads nothing
-- (BR-025). Writes go only through the command.

create table public.food_plan_settings (
  client_id          uuid primary key references public.identity_profiles (id) on delete cascade,
  hard_days_per_week integer not null check (hard_days_per_week between 0 and 7),
  target_source      text not null check (target_source in ('manual', 'trainer', 'calculated')),
  revision           integer not null default 1 check (revision >= 1),
  updated_at         timestamptz not null default now(),
  last_operation_id  uuid not null
);
alter table public.food_plan_settings enable row level security;
grant select on public.food_plan_settings to authenticated;
create policy food_plan_settings_owner on public.food_plan_settings
  for select to authenticated using (client_id = (select auth.uid()));

-- food_set_plan_settings: the actor is the session account, never a parameter. Input: `hardDaysPerWeek` (a JSON
-- integer, 0 to 7) and `targetSource` (`manual`, `trainer` or `calculated`). The first save creates revision 1; each
-- later save with a new operation id replaces the row and adds one revision; a repeat of an operation id returns the
-- stored result and writes nothing again.
create function public.food_set_plan_settings(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_days integer; v_source text; cur public.food_plan_settings; v_result jsonb;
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

  insert into public.food_plan_settings as s (client_id, hard_days_per_week, target_source, last_operation_id)
  values (auth.uid(), v_days, v_source, p_operation_id)
  on conflict (client_id) do update
    set hard_days_per_week = excluded.hard_days_per_week, target_source = excluded.target_source,
        revision = s.revision + 1, updated_at = now(), last_operation_id = excluded.last_operation_id
  returning * into cur;
  v_result := private.ok(jsonb_build_object('hardDaysPerWeek', cur.hard_days_per_week,
    'targetSource', cur.target_source, 'revision', cur.revision));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_set_plan_settings(uuid, jsonb) to authenticated;
