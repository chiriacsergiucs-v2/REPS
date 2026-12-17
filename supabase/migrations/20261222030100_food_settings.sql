-- Food settings (Task 303, PT-600; PF-021 Net carbohydrate setting). Source: ADR-025 (one additive owner-only food
-- pattern, cited per Questions 53 and 64: own row type, `client_id`, row-level security, a command with an operation
-- id), ADR-010, contracts C-FO-35. Forward-only and additive: one table and one command, nothing else.
--
-- One row per client holding the net-carbohydrate switch. The row is read by its owner only (no trainer read) and is
-- written only by food_set_settings. Net carbohydrate is carbohydrate minus fibre, sugar alcohols not subtracted
-- (owner answer to Question 105); this migration does not compute it and adds no fibre or sugar-alcohol column.
create table public.food_settings (
  client_id         uuid primary key references public.identity_profiles (id) on delete cascade,
  net_carbs_mode    boolean not null default false,
  revision          integer not null default 1 check (revision >= 1),
  updated_at        timestamptz not null default now(),
  last_operation_id uuid not null
);
alter table public.food_settings enable row level security;
grant select on public.food_settings to authenticated;
create policy food_settings_owner on public.food_settings
  for select to authenticated using (client_id = (select auth.uid()));

create function private.food_settings_json(s public.food_settings) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('clientId', s.client_id, 'netCarbsMode', s.net_carbs_mode, 'revision', s.revision);
$$;

-- C-FO-35 setFoodSettings: the actor is the session account, never a parameter. The first save creates revision 1;
-- each later save with a new operation id adds one revision; a repeat of an operation id returns the stored result.
create function public.food_set_settings(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_settings; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_settings', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;
  if jsonb_typeof(p_input->'netCarbsMode') is distinct from 'boolean' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"netCarbsMode","code":"required"}'));
  end if;
  insert into public.food_settings as s (client_id, net_carbs_mode, last_operation_id)
  values (auth.uid(), (p_input->>'netCarbsMode')::boolean, p_operation_id)
  on conflict (client_id) do update
    set net_carbs_mode = excluded.net_carbs_mode, revision = s.revision + 1, updated_at = now(),
        last_operation_id = excluded.last_operation_id
  returning * into cur;
  v_result := private.ok(private.food_settings_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_set_settings(uuid, jsonb) to authenticated;
