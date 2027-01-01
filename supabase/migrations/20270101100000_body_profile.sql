-- body_profiles (setup wizard, task W1; body domain). One row per account with what the calorie proposal needs and the
-- screening answer. No birth date is stored, only the age in years. `health_flag` is true when the screening was
-- answered yes or skipped. Owner-only: no trainer policy and no can_read call (ADR-025). Reads need current health
-- consent (ADR-044); writes go only through the two commands below, each with an operation receipt. The delete stays
-- open without consent (ADR-028). The body_ prefix already puts the save behind the consent gate. Forward-only (QG-10).

create table public.body_profiles (
  account_id      uuid primary key references public.identity_profiles (id) on delete cascade,
  sex             text check (sex in ('male', 'female')),
  age_years       integer check (age_years > 0),
  height_cm       numeric check (height_cm > 0 and height_cm < 'infinity'::numeric),
  weight_kg       numeric check (weight_kg > 0 and weight_kg < 'infinity'::numeric),
  activity_factor numeric check (activity_factor in (1.2, 1.375, 1.55, 1.725, 1.9)),
  health_flag     boolean not null default true,
  revision        integer not null default 1 check (revision >= 1),
  updated_at      timestamptz not null default now()
);
alter table public.body_profiles enable row level security;
grant select on public.body_profiles to authenticated;
create policy body_profiles_owner on public.body_profiles
  for select to authenticated using (account_id = (select auth.uid()) and (select exists (
    select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- The profile on the wire (camelCase); decimals cross as text.
create function private.body_profile_json(p public.body_profiles) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('accountId', p.account_id, 'sex', p.sex, 'ageYears', p.age_years,
    'heightCm', trim_scale(p.height_cm)::text, 'weightKg', trim_scale(p.weight_kg)::text,
    'activityFactor', trim_scale(p.activity_factor)::text, 'healthFlag', p.health_flag, 'revision', p.revision,
    'updatedAt', p.updated_at);
$$;

-- Replaces the caller's whole profile. A missing or null field is stored empty; anything but `healthFlag: false` is
-- stored as true. No value is rounded or clamped (ADR-012).
create function public.body_save_profile(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.body_profiles; v_field text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'body_save_profile', jsonb_build_object('input', p_input));
  if v_prior is not null then return v_prior; end if;

  if p_input is null or jsonb_typeof(p_input) <> 'object' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"input","code":"required"}'));
  end if;
  if p_input->>'sex' not in ('male', 'female') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"sex","code":"unknown"}'));
  end if;
  -- Sanity limits against typing mistakes, the same as the wizard's; `case` keeps a non-number from being cast.
  if not (case when coalesce(p_input->>'ageYears', '1') ~ '^[0-9]{1,3}$'
      then coalesce((p_input->>'ageYears')::integer, 1) between 1 and 120 else false end) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"ageYears","code":"out_of_range"}'));
  end if;
  foreach v_field in array array['heightCm', 'weightKg'] loop
    if p_input->>v_field is null then continue; end if;
    if not (case when p_input->>v_field ~ '^[0-9]{1,20}(\.[0-9]{1,20})?$'
        then (p_input->>v_field)::numeric between (case v_field when 'heightCm' then 50 else 20 end)
          and (case v_field when 'heightCm' then 250 else 400 end)
        else false end) then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_field, 'code', 'out_of_range')));
    end if;
  end loop;
  if p_input->>'activityFactor' not in ('1.2', '1.375', '1.55', '1.725', '1.9') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"activityFactor","code":"unknown"}'));
  end if;

  insert into public.body_profiles as b (account_id, sex, age_years, height_cm, weight_kg, activity_factor, health_flag)
  values (auth.uid(), p_input->>'sex', (p_input->>'ageYears')::integer, (p_input->>'heightCm')::numeric,
    (p_input->>'weightKg')::numeric, (p_input->>'activityFactor')::numeric,
    (p_input->'healthFlag') is distinct from 'false'::jsonb)
  on conflict (account_id) do update set
    sex = excluded.sex, age_years = excluded.age_years, height_cm = excluded.height_cm,
    weight_kg = excluded.weight_kg, activity_factor = excluded.activity_factor, health_flag = excluded.health_flag,
    revision = b.revision + 1, updated_at = now()
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.body_profile_json(cur)));
end $$;

-- private.health_consent_subject is the definition of 20261231950200 with only the new delete name added.
create or replace function private.health_consent_subject(p_command text, p_input jsonb) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_client uuid; v_from date;
begin
  if p_command in ('coaching_add_comment', 'coaching_edit_comment') then
    return auth.uid();
  end if;
  -- Questionnaire answers and child feeding and nappy events are treated as health data (owner decision 2026-12-26).
  if p_command = 'coaching_answer_questionnaire' then
    return auth.uid();
  end if;
  if p_command = 'feeding_log_event' then
    -- The guardian's consent, answered only to a caller who holds the write permission. The permission is read here and
    -- not through `private.can_write`, which is false without that consent: the refusal would read as `not_found`.
    begin
      select d.account_id into v_client
        from public.consent_circles c
        join public.identity_dependent_profiles d on d.id = c.subject_profile_id
        join public.consent_circle_permissions p on p.circle_id = c.id
       where c.id = (p_input->>'circle_id')::uuid
         and p.account_id = auth.uid() and p.category = p_input->>'kind' and p.can_write;
    exception when others then
      return null;
    end;
    return v_client;   -- null when the caller may not write: the command answers itself
  end if;
  if not (p_command like 'food\_%' or p_command like 'strength\_%' or p_command like 'transfer\_%'
          or p_command like 'body\_%') then
    return null;
  end if;
  if p_command in ('food_delete_meal_plans', 'food_delete_grocery_list', 'body_delete_all_measurements',
                   'body_delete_all_calorie_targets', 'food_delete_trainer_template',
                   'food_unsend_trainer_template', 'food_clear_day_review', 'body_delete_all_profile') then
    return null;
  end if;
  if p_command in ('food_set_entry_deleted', 'food_set_water_deleted', 'strength_set_session_deleted',
                   'strength_set_reminder_deleted', 'strength_set_activity_deleted',
                   'strength_remove_schedule_override', 'food_set_favourite', 'body_set_measurement_deleted')
     and (p_input->>'deleted')::boolean is true then
    return null;
  end if;
  if p_command = 'food_set_trainer_goal' then
    begin
      v_client := (p_input->>'clientId')::uuid;
      v_from := (p_input#>>'{input,effectiveFrom}')::date;
    exception when others then
      return null;   -- malformed input: the command's own validation answers
    end;
    if v_client is null or v_from is null or v_client = auth.uid()
       or not private.can_read(auth.uid(), v_client, 'nutrition', v_from) then
      return null;   -- not authorized: the command answers `denied` itself
    end if;
    return v_client;
  end if;
  return auth.uid();
end $$;
revoke execute on function private.health_consent_subject(text, jsonb) from public, anon, authenticated;

create function public.body_delete_all_profile(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_removed integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'body_delete_all_profile', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;
  delete from public.body_profiles where account_id = auth.uid();
  get diagnostics v_removed = row_count;
  -- The save receipts hold the profile itself. They keep their operation id, so a late retry writes nothing and answers
  -- `not_found`.
  update public.platform_operations set result = private.err('not_found')
   where actor_id = auth.uid() and command = 'body_save_profile';
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('removed', v_removed)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.body_save_profile(uuid, jsonb) to authenticated;
grant execute on function public.body_delete_all_profile(uuid) to authenticated;
