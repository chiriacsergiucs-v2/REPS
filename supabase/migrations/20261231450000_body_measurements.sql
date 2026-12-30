-- body_measurement_entries (Task 355; ADR-059, owner decisions 2026-12-30). Owner-only: no trainer policy and no
-- can_read call (ADR-025). Reads go through row-level security and need current health consent (ADR-044); writes go
-- only through the two commands below, each with an operation receipt, gated by ADR-028. Forward-only (QG-10).

create table public.body_measurement_entries (
  id                   uuid primary key default gen_random_uuid(),
  client_id            uuid not null references public.identity_profiles (id) on delete cascade,
  kind                 text not null check (kind in ('waist', 'hips', 'chest', 'upper_arm', 'thigh', 'neck', 'body_fat')),
  value                numeric not null check (value > 0 and value < 'infinity'::numeric),
  unit                 text not null,
  journal_date         date not null check (isfinite(journal_date)),
  entry_zone           text not null,
  recorded_at          timestamptz not null default now(),
  deleted_at           timestamptz,
  revision             integer not null default 1 check (revision >= 1),
  created_operation_id uuid not null unique,
  check (unit = case when kind = 'body_fat' then '%' else 'cm' end),
  check (kind <> 'body_fat' or value <= 100)
);
alter table public.body_measurement_entries enable row level security;
create index body_measurement_entries_client on public.body_measurement_entries (client_id, kind, journal_date desc);
grant select on public.body_measurement_entries to authenticated;
create policy body_measurement_entries_owner on public.body_measurement_entries
  for select to authenticated using (client_id = (select auth.uid()) and (select exists (
    select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- The Measurement value of the contracts (camelCase); the decimal crosses the wire as text.
create function private.body_measurement_json(m public.body_measurement_entries) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'clientId', m.client_id, 'kind', m.kind, 'value', trim_scale(m.value)::text,
    'unit', m.unit, 'journalDate', m.journal_date, 'entryZone', m.entry_zone, 'deletedAt', m.deleted_at,
    'revision', m.revision);
$$;

-- C-BO-01 saveMeasurement: a null p_entry_id adds; otherwise the owner's live row at p_base_revision is replaced.
-- Every refusal is typed; no value is rounded or clamped (ADR-012).
create function public.body_save_measurement(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_entry jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.body_measurement_entries; v_value numeric; v_kind text := p_entry->>'kind';
  v_unit text := p_entry->>'unit';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_entry_id is not null and p_base_revision is null then
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'body_save_measurement', jsonb_build_object('entryId', p_entry_id,
    'baseRevision', p_base_revision, 'entry', p_entry));
  if v_prior is not null then return v_prior; end if;

  if v_kind is null or v_kind not in ('waist', 'hips', 'chest', 'upper_arm', 'thigh', 'neck', 'body_fat') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"kind","code":"unknown"}'));
  end if;
  if v_unit is distinct from (case when v_kind = 'body_fat' then '%' else 'cm' end) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"unit","code":"mismatch"}'));
  end if;
  if coalesce(p_entry->>'value', '') !~ '^[0-9]{1,20}(\.[0-9]{1,20})?$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"value","code":"positive"}'));
  end if;
  v_value := (p_entry->>'value')::numeric;
  if v_value <= 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"value","code":"positive"}'));
  end if;
  if v_kind = 'body_fat' and v_value > 100 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"value","code":"too_large"}'));
  end if;
  if p_entry->>'journalDate' is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;
  if (p_entry->>'journalDate') !~ '^\d{4}-\d{2}-\d{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"invalid"}'));
  end if;
  perform (p_entry->>'journalDate')::date;                                                         -- 22007/22008 if not a date
  if not private.valid_zone(p_entry->>'entryZone') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;

  if p_entry_id is null then
    insert into public.body_measurement_entries
      (client_id, kind, value, unit, journal_date, entry_zone, created_operation_id)
    values (auth.uid(), v_kind, v_value, v_unit, (p_entry->>'journalDate')::date, p_entry->>'entryZone',
      p_operation_id)
    returning * into cur;
  else
    select * into cur from public.body_measurement_entries
     where id = p_entry_id and client_id = auth.uid() and deleted_at is null for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision <> p_base_revision then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.body_measurement_json(cur))));
    end if;
    update public.body_measurement_entries set
      kind = v_kind, value = v_value, unit = v_unit, journal_date = (p_entry->>'journalDate')::date,
      entry_zone = p_entry->>'entryZone', revision = cur.revision + 1
    where id = cur.id
    returning * into cur;
  end if;
  return private.op_finish(p_operation_id, private.ok(private.body_measurement_json(cur)));
end $$;

-- C-BO-02 setMeasurementDeleted: a soft delete, restored with p_deleted = false. The delete stays open without consent
-- (Art. 17); the record itself is a read and is then left out of the answer.
create function public.body_set_measurement_deleted(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.body_measurement_entries;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'body_set_measurement_deleted', jsonb_build_object('entryId',
    p_entry_id, 'baseRevision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;

  select * into cur from public.body_measurement_entries where id = p_entry_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', cur.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.body_measurement_json(cur)) else '{}'::jsonb end));
  end if;
  update public.body_measurement_entries set
    deleted_at = case when p_deleted then now() end,
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(case when private.has_health_consent(auth.uid())
    then private.body_measurement_json(cur)
    else jsonb_build_object('id', cur.id, 'deletedAt', cur.deleted_at, 'revision', cur.revision) end));
end $$;

-- ADR-028: the body_ commands need the caller's current health consent; a delete does not. The function is the latest
-- definition (20261231210000, extended in place by no later file) with only the body_ lines added.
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
  if p_command in ('food_delete_meal_plans', 'food_delete_grocery_list') then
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

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.body_save_measurement(uuid, uuid, integer, jsonb) to authenticated;
grant execute on function public.body_set_measurement_deleted(uuid, uuid, integer, boolean) to authenticated;

-- The person's own journal export (ADR-044) also holds the body measurements.
create or replace function public.transfer_export_journal()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
  v_where text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  for r in
    select c.relname as rel,
           bool_or(a.attname = 'deleted_at') as soft_delete,
           string_agg(format('%L, t.%I::text', a.attname, a.attname), ', ' order by a.attnum)
             filter (where a.atttypid = 'pg_catalog.numeric'::pg_catalog.regtype) as decimals
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname ~ '^(food|strength|transfer|health|body)_'
     group by c.relname
    having bool_or(a.attname = 'client_id')
     order by c.relname
  loop
    v_where := 't.client_id = $1';
    if r.rel = 'food_personal_foods' then
      v_where := v_where || ' and (t.deleted_at is null or exists (select 1 from public.food_recipe_ingredients i '
        || 'where i.food_id = t.id and i.client_id = $1) or exists (select 1 from public.food_meal_plan_items p '
        || 'where p.food_id = t.id and p.client_id = $1))';
    elsif r.soft_delete then
      v_where := v_where || ' and t.deleted_at is null';
    end if;
    if r.rel = 'strength_sets' then
      v_where := v_where || ' and exists (select 1 from public.strength_sessions s '
        || 'where s.id = t.session_id and s.deleted_at is null)';
    elsif r.rel = 'transfer_import_rows' then
      v_where := v_where || ' and not exists (select 1 from public.strength_sessions s '
        || 'where s.id = t.session_id and s.deleted_at is not null)';
    elsif r.rel = 'food_personal_servings' then
      v_where := v_where || ' and exists (select 1 from public.food_personal_foods f where f.id = t.food_id '
        || 'and (f.deleted_at is null or exists (select 1 from public.food_recipe_ingredients i '
        || 'where i.food_id = f.id and i.client_id = $1) or exists (select 1 from public.food_meal_plan_items p '
        || 'where p.food_id = f.id and p.client_id = $1)))';
    elsif r.rel = 'food_entry_details' then
      v_where := v_where || ' and exists (select 1 from public.food_entries e '
        || 'where e.id = t.entry_id and e.deleted_at is null)';
    elsif r.rel = 'food_goals' then
      v_where := v_where || ' and (t.set_by = t.client_id or private.grant_shared(t.client_id, t.set_by, ''nutrition''))';
    end if;
    execute format(
      'select coalesce(jsonb_agg(x.doc), ''[]''::jsonb) from '
      || '(select (to_jsonb(t) || jsonb_build_object(%s)) - ''{client_id,created_operation_id,last_operation_id,'
      || 'operation_id,name_key,fingerprint,file_fingerprint,storage_path}''::text[] as doc from public.%I t where %s) x',
      coalesce(r.decimals, ''), r.rel, v_where)
      into v_rows using auth.uid();
    v_tables := v_tables || jsonb_build_object(r.rel, v_rows);
  end loop;
  return private.ok(jsonb_build_object('tables', v_tables));
end $$;
