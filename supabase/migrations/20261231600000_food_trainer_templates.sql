-- Trainer food templates (Task 1032; F-044 Trainer-shared food templates; B:204-206). Sources: ADR-060, ADR-009
-- (authorization in the database), ADR-010 (idempotent commands), ADR-012 (errors are values), ADR-044 (health consent),
-- owner answer to Question 889 (2026-12-30). Forward-only and additive (QG-10).
--
-- A template is one food with its values per 100 g or 100 mL, written by a trainer; recipes are not templates. It is
-- readable by its trainer and by the accepted clients the trainer sent it to. A send hangs on the relationship, so it
-- goes when the relationship goes. A client who saves a template gets an ordinary personal food of their own, which no
-- later change or deletion of the template touches. A send gives the trainer no journal access: nothing here reads or
-- writes a grant, and `private.can_read` does not know these tables.

create table public.food_trainer_templates (
  id                     uuid primary key default gen_random_uuid(),
  trainer_id             uuid not null references public.identity_profiles (id) on delete cascade,
  name                   text not null check (char_length(btrim(name)) between 1 and 200),
  basis                  text not null check (basis in ('per_100_g', 'per_100_ml')),
  energy_unit            text not null check (energy_unit in ('kcal', 'kJ')),
  energy_value           numeric not null check (energy_value >= 0),
  protein_per_basis      numeric check (protein_per_basis >= 0),
  fat_per_basis          numeric check (fat_per_basis >= 0),
  carbohydrate_per_basis numeric check (carbohydrate_per_basis >= 0),
  default_portion        numeric check (default_portion > 0),          -- grams or millilitres of the basis
  created_at             timestamptz not null default now(),
  updated_at             timestamptz,
  revision               integer not null default 1 check (revision >= 1),
  created_operation_id   uuid not null unique
);
create index food_trainer_templates_trainer on public.food_trainer_templates (trainer_id);

create table public.food_trainer_template_sends (
  template_id     uuid not null references public.food_trainer_templates (id) on delete cascade,
  relationship_id uuid not null,
  client_id       uuid not null,
  trainer_id      uuid not null,
  sent_at         timestamptz not null default now(),
  primary key (template_id, relationship_id),
  foreign key (relationship_id, client_id, trainer_id)
    references public.consent_relationships (id, client_id, trainer_id) on delete cascade
);
create index food_trainer_template_sends_client on public.food_trainer_template_sends (client_id);
create index food_trainer_template_sends_relationship
  on public.food_trainer_template_sends (relationship_id, client_id, trainer_id);

alter table public.food_trainer_templates      enable row level security;
alter table public.food_trainer_template_sends enable row level security;
grant select on public.food_trainer_templates, public.food_trainer_template_sends to authenticated;

create policy food_trainer_template_sends_parties on public.food_trainer_template_sends for select to authenticated
  using (trainer_id = (select auth.uid()) or (client_id = (select auth.uid()) and (select exists (
    select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null))));
create policy food_trainer_templates_trainer_or_sent on public.food_trainer_templates for select to authenticated using (
  trainer_id = (select auth.uid())
  or exists (
    select 1 from public.food_trainer_template_sends s
    join public.consent_relationships r on r.id = s.relationship_id
    where s.template_id = food_trainer_templates.id and s.client_id = (select auth.uid()) and r.state = 'accepted'));

create function private.trainer_template_json(t public.food_trainer_templates) returns jsonb language sql stable
set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'trainerId', t.trainer_id, 'name', t.name, 'basis', t.basis,
    'energyUnit', t.energy_unit, 'energyValue', trim_scale(t.energy_value)::text,
    'proteinPerBasis', trim_scale(t.protein_per_basis)::text, 'fatPerBasis', trim_scale(t.fat_per_basis)::text,
    'carbohydratePerBasis', trim_scale(t.carbohydrate_per_basis)::text,
    'defaultPortion', trim_scale(t.default_portion)::text,
    'createdAt', t.created_at, 'updatedAt', t.updated_at, 'revision', t.revision);
$$;
revoke execute on function private.trainer_template_json(public.food_trainer_templates) from public, anon, authenticated;

-- Deleting and unsending only take data away, so they need no health consent (ADR-049's precedent). Otherwise as
-- 20261231510200.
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
                   'food_unsend_trainer_template') then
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

-- saveTrainerTemplate. A create has no `templateId`; a replace names it and the `baseRevision` seen. A replace writes
-- every value, so an optional one that is left out is removed.
create function public.food_save_trainer_template(p_operation_id uuid, p_template jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_key text; v_id uuid; cur public.food_trainer_templates;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_decimal constant text := '^[0-9]{1,20}(\.[0-9]{1,20})?$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_trainer_template', coalesce(p_template, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_name := btrim(coalesce(p_template->>'name', ''));
  if char_length(v_name) not between 1 and 200 then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'name', 'code', case when v_name = '' then 'required' else 'too_long' end)));
  end if;
  if coalesce(p_template->>'basis', '') not in ('per_100_g', 'per_100_ml') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"required"}'));
  end if;
  if coalesce(p_template->>'energyUnit', '') not in ('kcal', 'kJ') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyUnit","code":"required"}'));
  end if;
  if coalesce(p_template->>'energyValue', '') !~ v_decimal then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyValue","code":"required"}'));
  end if;
  foreach v_key in array array['proteinPerBasis', 'fatPerBasis', 'carbohydratePerBasis', 'defaultPortion'] loop
    if p_template->>v_key is not null and p_template->>v_key !~ v_decimal then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_key, 'code', 'invalid')));
    end if;
  end loop;
  if (p_template->>'defaultPortion')::numeric <= 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"defaultPortion","code":"positive"}'));
  end if;

  if p_template->>'templateId' is null then
    insert into public.food_trainer_templates (trainer_id, name, basis, energy_unit, energy_value, protein_per_basis,
      fat_per_basis, carbohydrate_per_basis, default_portion, created_operation_id)
    values (auth.uid(), v_name, p_template->>'basis', p_template->>'energyUnit',
      (p_template->>'energyValue')::numeric, (p_template->>'proteinPerBasis')::numeric,
      (p_template->>'fatPerBasis')::numeric, (p_template->>'carbohydratePerBasis')::numeric,
      (p_template->>'defaultPortion')::numeric, p_operation_id)
    returning * into cur;
  else
    if p_template->>'templateId' ~* v_uuid then v_id := (p_template->>'templateId')::uuid; end if;
    select * into cur from public.food_trainer_templates where id = v_id and trainer_id = auth.uid() for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision::text is distinct from p_template->>'baseRevision' then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.trainer_template_json(cur))));
    end if;
    update public.food_trainer_templates set name = v_name, basis = p_template->>'basis',
      energy_unit = p_template->>'energyUnit', energy_value = (p_template->>'energyValue')::numeric,
      protein_per_basis = (p_template->>'proteinPerBasis')::numeric,
      fat_per_basis = (p_template->>'fatPerBasis')::numeric,
      carbohydrate_per_basis = (p_template->>'carbohydratePerBasis')::numeric,
      default_portion = (p_template->>'defaultPortion')::numeric, updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.trainer_template_json(cur)));
end $$;

-- deleteTrainerTemplate. Its sends go with it; a copy a client saved is the client's and stays.
create function public.food_delete_trainer_template(p_operation_id uuid, p_template_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_delete_trainer_template',
    jsonb_build_object('templateId', p_template_id));
  if v_prior is not null then return v_prior; end if;
  delete from public.food_trainer_templates where id = p_template_id and trainer_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('templateId', p_template_id)));
end $$;

-- sendTrainerTemplate: to one client whose relationship with the caller is accepted. No grant is read or needed. A
-- client who is not the caller's answers as a template that is not (not_found). A second send changes nothing.
create function public.food_send_trainer_template(p_operation_id uuid, p_template_id uuid, p_client_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.consent_relationships;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_send_trainer_template',
    jsonb_build_object('templateId', p_template_id, 'clientId', p_client_id));
  if v_prior is not null then return v_prior; end if;
  perform 1 from public.food_trainer_templates where id = p_template_id and trainer_id = auth.uid() for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  select * into r from public.consent_relationships
   where client_id = p_client_id and trainer_id = auth.uid() and state = 'accepted' for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  insert into public.food_trainer_template_sends (template_id, relationship_id, client_id, trainer_id)
  values (p_template_id, r.id, r.client_id, r.trainer_id)
  on conflict do nothing;
  return private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('templateId', p_template_id, 'clientId', p_client_id)));
end $$;

-- unsendTrainerTemplate: the client no longer reads the template; a copy already saved stays.
create function public.food_unsend_trainer_template(p_operation_id uuid, p_template_id uuid, p_client_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_unsend_trainer_template',
    jsonb_build_object('templateId', p_template_id, 'clientId', p_client_id));
  if v_prior is not null then return v_prior; end if;
  delete from public.food_trainer_template_sends
   where template_id = p_template_id and client_id = p_client_id and trainer_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('templateId', p_template_id, 'clientId', p_client_id)));
end $$;

-- copyTrainerTemplate. p_input = { templateId, entryZone }. The client's current personal food with the same name and
-- values is answered, else one is created. The answer is the PersonalFood of C-FO-60.
create function public.food_copy_trainer_template(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_zone text; v_id uuid; t public.food_trainer_templates; f public.food_personal_foods;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_copy_trainer_template', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;
  v_zone := p_input->>'entryZone';
  if not private.valid_zone(v_zone) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  if coalesce(p_input->>'templateId', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    v_id := (p_input->>'templateId')::uuid;
  end if;
  select x.* into t from public.food_trainer_templates x
    join public.food_trainer_template_sends s on s.template_id = x.id and s.client_id = auth.uid()
    join public.consent_relationships r on r.id = s.relationship_id and r.state = 'accepted'
   where x.id = v_id
     for share of x, s;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;

  select p.* into f from public.food_personal_foods p
   where p.client_id = auth.uid() and p.deleted_at is null and p.name = t.name and p.basis = t.basis
     and p.energy_unit = t.energy_unit and p.energy_value = t.energy_value
     and p.protein_per_basis is not distinct from t.protein_per_basis
     and p.fat_per_basis is not distinct from t.fat_per_basis
     and p.carbohydrate_per_basis is not distinct from t.carbohydrate_per_basis
   order by p.created_at, p.id limit 1;
  if not found then
    insert into public.food_personal_foods (client_id, name, basis, energy_unit, energy_value, protein_per_basis,
      fat_per_basis, carbohydrate_per_basis, entry_zone, entry_date, created_operation_id)
    values (auth.uid(), t.name, t.basis, t.energy_unit, trim_scale(t.energy_value), t.protein_per_basis,
      t.fat_per_basis, t.carbohydrate_per_basis, v_zone, (now() at time zone v_zone)::date, p_operation_id)
    returning * into f;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.personal_food_json(f)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.food_save_trainer_template(uuid, jsonb) to authenticated;
grant execute on function public.food_delete_trainer_template(uuid, uuid) to authenticated;
grant execute on function public.food_send_trainer_template(uuid, uuid, uuid) to authenticated;
grant execute on function public.food_unsend_trainer_template(uuid, uuid, uuid) to authenticated;
grant execute on function public.food_copy_trainer_template(uuid, jsonb) to authenticated;
