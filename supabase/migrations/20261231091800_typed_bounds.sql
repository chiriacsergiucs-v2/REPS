-- Typed upper bounds before the floor CHECKs of 20261231091700_user_size_bounds.sql (review finding, issue ledger
-- A7-12; owner answers to Question 840 and to the typed-field question). Each command answers
-- `invalid { field, code }` before any write, so the client shows the field, instead of a raw SQLSTATE 23514.
-- Bounds: free text 2,000 characters; energy 100,000 (label and computed energy, food_validate); tag arrays 50 items.
-- Each function is the latest body (copied from the file named in its comment below), with only the bound check
-- inserted. Same signature, security mode and search_path; create or replace keeps the grants. Forward-only (QG-10).

-- body of food_validate, as in 20261231091800_typed_bounds.sql
create or replace function private.food_validate(p_entry jsonb, p_route text, out o_error jsonb, out o_energy numeric)
language plpgsql immutable set search_path = '' as $$
declare
  v_v numeric; v_p numeric; v_basis text := p_entry->>'basis'; v_k text;
begin
  if char_length(btrim(coalesce(p_entry->>'foodName', ''))) > 2000 then
    o_error := private.err('invalid', '{"field":"foodName","code":"too_long"}'); return;
  end if;
  if (p_entry->>'labelEnergyValue')::numeric > 100000 then
    o_error := private.err('invalid', '{"field":"labelEnergyValue","code":"too_large"}'); return;
  end if;
  if char_length(btrim(coalesce(p_entry->>'foodName', ''))) > 2000 then
    o_error := private.err('invalid', '{"field":"foodName","code":"too_long"}'); return;
  end if;
  if (p_entry->>'labelEnergyValue')::numeric > 100000 then
    o_error := private.err('invalid', '{"field":"labelEnergyValue","code":"too_large"}'); return;
  end if;
  if char_length(btrim(coalesce(p_entry->>'foodName', ''))) > 2000 then
    o_error := private.err('invalid', '{"field":"foodName","code":"too_long"}'); return;
  end if;
  if (p_entry->>'labelEnergyValue')::numeric > 100000 then
    o_error := private.err('invalid', '{"field":"labelEnergyValue","code":"too_large"}'); return;
  end if;
  if coalesce(p_route, '') not in ('manual', 'energy_only', 'copy') then
    o_error := private.err('invalid', '{"field":"route","code":"required"}'); return;
  end if;
  if coalesce((p_entry->>'proteinPerBasis')::numeric, 0) < 0 or coalesce((p_entry->>'fatPerBasis')::numeric, 0) < 0
     or coalesce((p_entry->>'carbohydratePerBasis')::numeric, 0) < 0
     or (p_entry->>'proteinPerBasis')::numeric in ('NaN', 'Infinity')
     or (p_entry->>'fatPerBasis')::numeric in ('NaN', 'Infinity')
     or (p_entry->>'carbohydratePerBasis')::numeric in ('NaN', 'Infinity') then
    o_error := private.err('invalid', '{"field":"macros","code":"non_negative"}'); return;
  end if;
  -- F-094: each nutrient value is absent or a number of zero or more (AC-F094-03); a negative value names its field.
  foreach v_k in array array['fibrePerBasis', 'sugarsPerBasis', 'saltPerBasis', 'saturatedFatPerBasis',
      'cholesterolPerBasis', 'sodiumPerBasis'] loop
    if p_entry->>v_k is not null and p_entry->>v_k !~ '^[0-9]+(\.[0-9]+)?$' then
      o_error := private.err('invalid', jsonb_build_object('field', v_k, 'code', 'non_negative')); return;
    end if;
  end loop;
  v_v := (p_entry->>'labelEnergyValue')::numeric;
  if v_v is null or v_v < 0 or v_v in ('NaN', 'Infinity') then
    o_error := private.err('invalid', '{"field":"labelEnergyValue","code":"required_non_negative"}'); return;
  end if;
  if coalesce(p_entry->>'energyUnit', '') not in ('kcal', 'kJ') then                            -- BR-003
    o_error := private.err('invalid', '{"field":"energyUnit","code":"required"}'); return;
  end if;
  if p_route = 'energy_only' then                                                               -- BR-013, D-341
    if coalesce(v_basis, '') <> 'whole_portion'
       or coalesce((p_entry->>'wholePortionConfirmed')::boolean, false) is false then
      o_error := private.err('invalid', '{"field":"wholePortionConfirmed","code":"required"}'); return;
    end if;
    o_energy := v_v;
  else
    if coalesce(v_basis, '') not in ('per_100_g', 'per_100_ml', 'per_serving') then             -- BR-002, D-301
      o_error := private.err('invalid', '{"field":"basis","code":"required"}'); return;
    end if;
    v_p := (p_entry->>'portionQuantity')::numeric;
    if v_p is null or v_p <= 0 or v_p in ('NaN', 'Infinity') then
      o_error := private.err('invalid', '{"field":"portionQuantity","code":"positive"}'); return;
    end if;
    if p_entry ? 'portionMeasure' and p_entry->>'portionMeasure' is distinct from
       (case v_basis when 'per_100_g' then 'g' when 'per_100_ml' then 'mL' else 'serving' end) then  -- BR-004, TV-008
      o_error := private.err('invalid', '{"field":"portionQuantity","code":"measure_mismatch"}'); return;
    end if;
    if coalesce(p_entry->>'preparationState', 'not_stated') not in ('as_sold', 'prepared', 'not_stated') then
      o_error := private.err('invalid', '{"field":"preparationState","code":"required"}'); return;
    end if;
    if p_entry->>'preparationState' = 'as_sold' and p_entry->>'portionPreparationState' = 'prepared' then
      o_error := private.err('invalid', '{"field":"preparationState","code":"prepared_value_required"}'); return;  -- TV-006
    end if;
    o_energy := v_v * v_p * case v_basis when 'per_serving' then 1 else 0.01 end;                  -- BR-001
  end if;
  if o_energy > 100000 then
    o_error := private.err('invalid', '{"field":"energyValue","code":"too_large"}'); return;
  end if;
  if o_energy > 100000 then
    o_error := private.err('invalid', '{"field":"energyValue","code":"too_large"}'); return;
  end if;
  if o_energy > 100000 then
    o_error := private.err('invalid', '{"field":"energyValue","code":"too_large"}'); return;
  end if;
  if p_entry->>'journalDate' is null then                                                          -- BR-010
    o_error := private.err('invalid', '{"field":"journalDate","code":"required"}'); return;
  end if;
  perform (p_entry->>'journalDate')::date;                                                         -- 22007/22008 if not a date
end $$;

-- body of strength_create_exercise, as in 20261231091800_typed_bounds.sql
create or replace function public.strength_create_exercise(p_operation_id uuid, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; e public.strength_exercises;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_create_exercise', jsonb_build_object('name', p_name));
  if v_prior is not null then return v_prior; end if;

  v_name := private.strength_trim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then                                                        -- F-007 E1
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  v_key := private.strength_name_key(v_name);
  select * into e from public.strength_exercises where client_id = auth.uid() and name_key = v_key;
  if found then
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'exercise', private.strength_exercise_json(e), 'created', false)));
  end if;
  insert into public.strength_exercises (client_id, name, name_key) values (auth.uid(), v_name, v_key)
  returning * into e;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'exercise', private.strength_exercise_json(e), 'created', true)));
end $$;

-- body of strength_rename_exercise, as in 20261231091800_typed_bounds.sql
create or replace function public.strength_rename_exercise(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
  p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; e public.strength_exercises; v_other uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_rename_exercise', jsonb_build_object(
    'exercise_id', p_exercise_id, 'base_revision', p_base_revision, 'name', p_name));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_name := private.strength_trim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  select * into e from public.strength_exercises where id = p_exercise_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if e.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', e.revision, 'current', private.strength_exercise_json(e))));
  end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  v_key := private.strength_name_key(v_name);
  select id into v_other from public.strength_exercises
   where client_id = auth.uid() and name_key = v_key and id <> e.id;
  if found then
    return private.op_finish(p_operation_id, private.err('invalid', jsonb_build_object(
      'field', 'name', 'code', 'name_taken', 'existingId', v_other)));
  end if;
  update public.strength_exercises set name = v_name, name_key = v_key, revision = revision + 1
   where id = e.id returning * into e;
  return private.op_finish(p_operation_id, private.ok(private.strength_exercise_json(e)));
end $$;

-- body of strength_create_location, as in 20261231091800_typed_bounds.sql
create or replace function public.strength_create_location(p_operation_id uuid, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_name text; v_key text; l public.strength_locations;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_create_location', jsonb_build_object('name', p_name));
  if v_prior is not null then return v_prior; end if;

  v_name := private.strength_trim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(v_name) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  v_key := private.strength_name_key(v_name);
  select * into l from public.strength_locations where client_id = auth.uid() and name_key = v_key;
  if found then
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
      'location', private.strength_location_json(l), 'created', false)));
  end if;
  insert into public.strength_locations (client_id, name, name_key) values (auth.uid(), v_name, v_key)
  returning * into l;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'location', private.strength_location_json(l), 'created', true)));
end $$;

-- body of strength_save_reminder, as in 20261231091800_typed_bounds.sql
create or replace function public.strength_save_reminder(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
  p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.strength_exercise_reminders; v_current integer; v_body text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_save_reminder', jsonb_build_object(
    'exercise_id', p_exercise_id, 'base_revision', p_base_revision, 'body', p_body));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_body := btrim(normalize(coalesce(p_body, ''), NFC));
  if v_body = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"required"}'));
  end if;
  if char_length(v_body) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}')); end if;
  if char_length(v_body) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}')); end if;
  if char_length(v_body) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}')); end if;
  if not exists (select 1 from public.strength_exercises where id = p_exercise_id and client_id = auth.uid()) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  select * into r from public.strength_exercise_reminders
   where client_id = auth.uid() and exercise_id = p_exercise_id for update;
  v_current := case when found then r.revision else 0 end;
  if v_current is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', v_current,
      'current', case when v_current = 0 then null else private.strength_reminder_json(r) end)));
  end if;
  insert into public.strength_exercise_reminders (client_id, exercise_id, body)
  values (auth.uid(), p_exercise_id, v_body)
  on conflict (client_id, exercise_id) do update
    set body = excluded.body, deleted_at = null, revision = public.strength_exercise_reminders.revision + 1,
        updated_at = now()
  returning * into r;
  return private.op_finish(p_operation_id, private.ok(private.strength_reminder_json(r)));
end $$;

-- body of strength_set_exercise_equipment, as in 20261231091800_typed_bounds.sql
create or replace function public.strength_set_exercise_equipment(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
  p_tags jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_tags text[]; e public.strength_exercises;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_exercise_equipment', jsonb_build_object(
    'exercise_id', p_exercise_id, 'base_revision', p_base_revision, 'tags', p_tags));
  if v_prior is not null then return v_prior; end if;
  if jsonb_typeof(p_tags) = 'array' and jsonb_array_length(p_tags) > 50 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tags","code":"too_many"}')); end if;
  if jsonb_typeof(p_tags) = 'array' and jsonb_array_length(p_tags) > 50 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tags","code":"too_many"}')); end if;
  if jsonb_typeof(p_tags) = 'array' and jsonb_array_length(p_tags) > 50 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tags","code":"too_many"}')); end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_tags := private.strength_equipment_tags(p_tags);
  if v_tags is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tags","code":"invalid"}'));
  end if;
  select * into e from public.strength_exercises where id = p_exercise_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if e.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', e.revision,
      'current', private.strength_exercise_json(e) || jsonb_build_object('equipmentNeeded', to_jsonb(e.equipment_needed)))));
  end if;
  update public.strength_exercises set equipment_needed = v_tags, revision = revision + 1
   where id = e.id returning * into e;
  return private.op_finish(p_operation_id, private.ok(
    private.strength_exercise_json(e) || jsonb_build_object('equipmentNeeded', to_jsonb(e.equipment_needed))));
end $$;

-- body of strength_set_location_equipment, as in 20261231091800_typed_bounds.sql
create or replace function public.strength_set_location_equipment(p_operation_id uuid, p_location_id uuid, p_base_revision integer,
  p_tags jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_tags text[]; l public.strength_locations;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_location_equipment', jsonb_build_object(
    'location_id', p_location_id, 'base_revision', p_base_revision, 'tags', p_tags));
  if v_prior is not null then return v_prior; end if;
  if jsonb_typeof(p_tags) = 'array' and jsonb_array_length(p_tags) > 50 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tags","code":"too_many"}')); end if;
  if jsonb_typeof(p_tags) = 'array' and jsonb_array_length(p_tags) > 50 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tags","code":"too_many"}')); end if;
  if jsonb_typeof(p_tags) = 'array' and jsonb_array_length(p_tags) > 50 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tags","code":"too_many"}')); end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_tags := private.strength_equipment_tags(p_tags);
  if v_tags is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tags","code":"invalid"}'));
  end if;
  select * into l from public.strength_locations where id = p_location_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if l.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', l.revision,
      'current', private.strength_location_json(l) || jsonb_build_object('equipmentTags', to_jsonb(l.equipment_tags)))));
  end if;
  update public.strength_locations set equipment_tags = v_tags, revision = revision + 1
   where id = l.id returning * into l;
  return private.op_finish(p_operation_id, private.ok(
    private.strength_location_json(l) || jsonb_build_object('equipmentTags', to_jsonb(l.equipment_tags))));
end $$;

-- body of consent_create_invitation, as in 20261231091800_typed_bounds.sql
create or replace function public.consent_create_invitation(p_operation_id uuid, p_label text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_label text; v_id uuid; v_token text; v_code text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_create_invitation', jsonb_build_object('label', p_label));
  if v_prior is not null then return v_prior; end if;
  if char_length(btrim(coalesce(p_label, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"label","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_label, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"label","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_label, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"label","code":"too_long"}')); end if;

  v_label := nullif(btrim(normalize(coalesce(p_label, ''), NFC)), '');
  if v_label is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"label","code":"empty"}'));
  end if;
  select s.token, s.code into v_token, v_code from private.invitation_secrets() s;
  insert into public.consent_invitations (trainer_id, label, token_hash, code_hash, expires_at)
  values (auth.uid(), v_label, extensions.digest(v_token, 'sha256'), extensions.digest(v_code, 'sha256'),
          now() + interval '7 days')   -- D-462
  returning id into v_id;
  perform private.record_event('invitation_issued',
    jsonb_build_object('actor_id', auth.uid(), 'trainer_id', auth.uid(), 'invitation_id', v_id));
  perform private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('invitationId', v_id, 'secretsWithheld', true)));
  return private.ok(jsonb_build_object('invitationId', v_id, 'token', v_token, 'code', v_code));
end $$;

-- body of coaching_edit_note, as in 20261231091800_typed_bounds.sql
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
  if char_length(btrim(coalesce(p_body, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}')); end if;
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

-- body of coaching_publish_note, as in 20261231091800_typed_bounds.sql
create or replace function public.coaching_publish_note(p_operation_id uuid, p_session_id uuid, p_reviewed_revision integer,
  p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; s public.strength_sessions; r public.consent_relationships; v_grant uuid; v_state text; v_id uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_publish_note', jsonb_build_object(
    'session_id', p_session_id, 'reviewed_revision', p_reviewed_revision, 'body', p_body));
  if v_prior is not null then return v_prior; end if;                              -- AC-F022-05
  if char_length(btrim(coalesce(p_body, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_body, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_body, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}')); end if;

  if char_length(btrim(coalesce(p_body, ''))) = 0 then                            -- BR-028, T-107
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"empty"}'));
  end if;
  if p_reviewed_revision is null then                                              -- FLOW 09 RV2-009
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"reviewedRevision","code":"required"}'));
  end if;
  select * into s from public.strength_sessions where id = p_session_id and deleted_at is null for share;
  -- Lock order (D-432): the relationship row is locked `for share` before the check, so a concurrent
  -- consent_change_grant (which locks it `for update`) either committed before this statement or waits until this
  -- transaction ends. The current workouts grant is read once, under that lock, for the decision and the record.
  select * into r from public.consent_relationships
   where client_id = s.client_id and trainer_id = auth.uid() and state = 'accepted' for share;
  select grant_version_id, state into v_grant, v_state from public.consent_current_grants
   where relationship_id = r.id and category = 'workouts';
  -- The decision is taken now, at the publication request (BR-023, AC-F022-03). A draft is never on the server, so a
  -- note can target confirmed sessions only (T-106).
  if s.id is null or r.id is null or v_state is distinct from 'shared'
     or not private.can_read(auth.uid(), s.client_id, 'workouts', s.session_date) then
    perform private.record_event('note_publication_denied', jsonb_build_object('actor_id', auth.uid(),
      'trainer_id', auth.uid(), 'client_id', s.client_id, 'session_id', p_session_id));
    return private.op_finish(p_operation_id, private.err('denied'));               -- nothing stored (AC-F022-02)
  end if;
  if p_reviewed_revision < 1 or p_reviewed_revision > s.revision then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"reviewedRevision","code":"out_of_range"}'));
  end if;
  insert into public.coaching_session_notes (session_id, client_id, trainer_id, relationship_id, grant_version_id,
    body, reviewed_revision, publish_operation_id)
  values (s.id, s.client_id, auth.uid(), r.id, v_grant, btrim(p_body), p_reviewed_revision, p_operation_id)
  returning id into v_id;
  perform private.record_event('note_published', jsonb_build_object('actor_id', auth.uid(), 'trainer_id', auth.uid(),
    'client_id', s.client_id, 'session_id', s.id, 'note_id', v_id, 'relationship_id', r.id,
    'grant_version_id', v_grant), '{"sharing_state":"shared"}');                   -- ids only (BR-044)
  return private.op_finish(p_operation_id, private.ok(private.coaching_note_json(v_id)));
end $$;

-- body of identity_update_display_name, as in 20261231091800_typed_bounds.sql
create or replace function public.identity_update_display_name(p_operation_id uuid, p_display_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; p public.identity_profiles;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then
    return private.err('invalid', '{"field":"operationId","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'identity_update_display_name',
    jsonb_build_object('display_name', p_display_name));
  if v_prior is not null then return v_prior; end if;
  if char_length(btrim(coalesce(p_display_name, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"displayName","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_display_name, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"displayName","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_display_name, ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"displayName","code":"too_long"}')); end if;

  -- D-423: null or blank clears it; stored NFC-normalized and trimmed (data-model.md §2 Text).
  v_name := nullif(btrim(normalize(coalesce(p_display_name, ''), NFC)), '');
  update public.identity_profiles set display_name = v_name where id = auth.uid() returning * into p;
  if not found then
    return private.op_finish(p_operation_id, private.err('unauthenticated'));
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'id', p.id, 'email', p.email, 'displayName', p.display_name, 'createdAt', p.created_at)));
end $$;

-- body of food_save_personal_food, as in 20261231091800_typed_bounds.sql
create or replace function public.food_save_personal_food(p_operation_id uuid, p_food jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_basis text; v_unit text; v_k text; v_energy numeric; v_date date; v_code text;
  v_problem text; cur public.food_personal_foods; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_personal_food', coalesce(p_food, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;
  if char_length(btrim(coalesce(p_food->>'name', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_food->>'name', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_food->>'name', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}')); end if;

  v_name := btrim(coalesce(p_food->>'name', ''));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  v_basis := p_food->>'basis';
  if coalesce(v_basis, '') not in ('per_100_g', 'per_100_ml') then                              -- BR-002, D-301
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"required"}'));
  end if;
  v_unit := p_food->>'energyUnit';
  if coalesce(v_unit, '') not in ('kcal', 'kJ') then                                            -- BR-003
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyUnit","code":"required"}'));
  end if;
  if coalesce(p_food->>'energyValue', '') !~ '^[0-9]+(\.[0-9]+)?$' then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"energyValue","code":"required_non_negative"}'));
  end if;
  v_energy := (p_food->>'energyValue')::numeric;
  foreach v_k in array array['proteinPerBasis', 'fatPerBasis', 'carbohydratePerBasis'] loop
    if p_food->>v_k is not null and p_food->>v_k !~ '^[0-9]+(\.[0-9]+)?$' then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_k, 'code', 'non_negative')));
    end if;
  end loop;
  v_code := p_food->>'code';
  if v_code is not null then
    v_problem := private.gtin_problem(v_code);
    if v_problem is not null then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', 'code', 'code', v_problem)));
    end if;
  end if;

  if p_food ? 'foodId' then
    if coalesce(p_food->>'foodId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodId","code":"invalid"}'));
    end if;
    if p_food->>'baseRevision' is null or p_food->>'baseRevision' !~ '^\d{1,9}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
    end if;
    select * into cur from public.food_personal_foods
     where id = (p_food->>'foodId')::uuid and client_id = auth.uid() and deleted_at is null for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision <> (p_food->>'baseRevision')::integer then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.personal_food_json(cur))));
    end if;
    if v_code is not null and exists (select 1 from public.food_personal_foods
        where client_id = auth.uid() and code = v_code and deleted_at is null and id <> cur.id) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"code","code":"duplicate"}'));
    end if;
    update public.food_personal_foods set name = v_name, basis = v_basis, energy_unit = v_unit,
      energy_value = trim_scale(v_energy), protein_per_basis = (p_food->>'proteinPerBasis')::numeric,
      fat_per_basis = (p_food->>'fatPerBasis')::numeric,
      carbohydrate_per_basis = (p_food->>'carbohydratePerBasis')::numeric, code = v_code,
      updated_at = now(), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    if not private.valid_zone(p_food->>'entryZone') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
    end if;
    if v_code is not null and exists (select 1 from public.food_personal_foods
        where client_id = auth.uid() and code = v_code and deleted_at is null) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"code","code":"duplicate"}'));
    end if;
    v_date := (now() at time zone (p_food->>'entryZone'))::date;                               -- ADR-035 decision 5
    insert into public.food_personal_foods (client_id, name, basis, energy_unit, energy_value, protein_per_basis,
      fat_per_basis, carbohydrate_per_basis, code, entry_zone, entry_date, created_operation_id)
    values (auth.uid(), v_name, v_basis, v_unit, trim_scale(v_energy), (p_food->>'proteinPerBasis')::numeric,
      (p_food->>'fatPerBasis')::numeric, (p_food->>'carbohydratePerBasis')::numeric, v_code, p_food->>'entryZone',
      v_date, p_operation_id)
    returning * into cur;
  end if;

  v_result := private.ok(private.personal_food_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- body of food_save_routine_item, as in 20261231091800_typed_bounds.sql
create or replace function public.food_save_routine_item(p_operation_id uuid, p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_check record; v_days smallint[]; v_basis text; cur public.food_routine_items; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_routine_item', coalesce(p_item, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;
  if char_length(btrim(coalesce(p_item->>'foodName', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodName","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_item->>'foodName', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodName","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_item->>'foodName', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"foodName","code":"too_long"}')); end if;

  v_basis := p_item->>'basis';
  if v_basis is null or v_basis not in ('per_100_g', 'per_100_ml', 'per_serving') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"basis","code":"required"}'));
  end if;
  select * into v_check from private.food_validate(p_item || '{"journalDate":"2000-01-01"}'::jsonb, 'manual');
  if v_check.o_error is not null then return private.op_finish(p_operation_id, v_check.o_error); end if;

  if jsonb_typeof(p_item->'weekdays') is distinct from 'array' or jsonb_array_length(p_item->'weekdays') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekdays","code":"required"}'));
  end if;
  select array_agg(distinct d::smallint order by d::smallint) into v_days
    from jsonb_array_elements_text(p_item->'weekdays') as d where d ~ '^[1-7]$';
  if v_days is null or cardinality(v_days) <> jsonb_array_length(p_item->'weekdays') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekdays","code":"invalid"}'));
  end if;
  if p_item->>'active' is not null and jsonb_typeof(p_item->'active') is distinct from 'boolean' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"active","code":"invalid"}'));
  end if;

  if p_item ? 'itemId' then
    if coalesce(p_item->>'itemId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"itemId","code":"invalid"}'));
    end if;
    if p_item->>'baseRevision' is null or p_item->>'baseRevision' !~ '^\d{1,9}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
    end if;
    select * into cur from public.food_routine_items
     where id = (p_item->>'itemId')::uuid and client_id = auth.uid() for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if cur.revision <> (p_item->>'baseRevision')::integer then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision)));
    end if;
    update public.food_routine_items set
      food_name = nullif(btrim(p_item->>'foodName'), ''),
      label_energy_value = trim_scale((p_item->>'labelEnergyValue')::numeric), energy_unit = p_item->>'energyUnit',
      basis = v_basis, preparation_state = coalesce(p_item->>'preparationState', 'not_stated'),
      portion_quantity = trim_scale((p_item->>'portionQuantity')::numeric),
      protein_per_basis = (p_item->>'proteinPerBasis')::numeric, fat_per_basis = (p_item->>'fatPerBasis')::numeric,
      carbohydrate_per_basis = (p_item->>'carbohydratePerBasis')::numeric, weekdays = v_days,
      active = coalesce((p_item->>'active')::boolean, true), revision = cur.revision + 1
     where id = cur.id returning * into cur;
  else
    insert into public.food_routine_items (client_id, food_name, label_energy_value, energy_unit, basis,
      preparation_state, portion_quantity, protein_per_basis, fat_per_basis, carbohydrate_per_basis, weekdays, active,
      created_operation_id)
    values (auth.uid(), nullif(btrim(p_item->>'foodName'), ''), trim_scale((p_item->>'labelEnergyValue')::numeric),
      p_item->>'energyUnit', v_basis, coalesce(p_item->>'preparationState', 'not_stated'),
      trim_scale((p_item->>'portionQuantity')::numeric), (p_item->>'proteinPerBasis')::numeric,
      (p_item->>'fatPerBasis')::numeric, (p_item->>'carbohydratePerBasis')::numeric, v_days,
      coalesce((p_item->>'active')::boolean, true),
      p_operation_id)
    returning * into cur;
  end if;

  v_result := private.ok(jsonb_build_object('id', cur.id, 'foodName', cur.food_name,
    'labelEnergyValue', trim_scale(cur.label_energy_value)::text, 'energyUnit', cur.energy_unit, 'basis', cur.basis,
    'preparationState', cur.preparation_state, 'portionQuantity', trim_scale(cur.portion_quantity)::text,
    'weekdays', to_jsonb(cur.weekdays), 'active', cur.active, 'revision', cur.revision));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- body of food_report_catalog_issue, as in 20261231091800_typed_bounds.sql
create or replace function public.food_report_catalog_issue(p_operation_id uuid, p_report jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_desc text; v_paths jsonb; v_path text; v_pos integer := 0; v_report public.food_catalog_issue_reports;
  v_photos jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_report_catalog_issue', coalesce(p_report, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;
  if char_length(btrim(coalesce(p_report->>'description', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"description","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_report->>'description', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"description","code":"too_long"}')); end if;
  if char_length(btrim(coalesce(p_report->>'description', ''))) > 2000 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"description","code":"too_long"}')); end if;

  if p_report is null or jsonb_typeof(p_report) is distinct from 'object' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"report","code":"required"}'));
  end if;
  if p_report ? 'description' and jsonb_typeof(p_report->'description') not in ('string', 'null') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"description","code":"wrong_type"}'));
  end if;
  v_desc := nullif(btrim(coalesce(p_report->>'description', '')), '');
  v_paths := coalesce(nullif(p_report->'photoPaths', 'null'::jsonb), '[]'::jsonb);
  if jsonb_typeof(v_paths) is distinct from 'array' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"photoPaths","code":"wrong_type"}'));
  end if;
  if v_desc is null and jsonb_array_length(v_paths) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"description","code":"required"}'));
  end if;

  for v_path in select value #>> '{}' from jsonb_array_elements(v_paths) loop
    v_pos := v_pos + 1;
    if v_path is null or btrim(v_path) = '' or left(v_path, length(auth.uid()::text) + 1) <> auth.uid()::text || '/'
       or length(v_path) = length(auth.uid()::text) + 1 or v_path like '%..%' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'photoPaths', 'code', 'invalid_path', 'position', v_pos)));
    end if;
  end loop;

  insert into public.food_catalog_issue_reports (client_id, description)
  values (auth.uid(), v_desc) returning * into v_report;

  v_pos := 0;
  for v_path in select value #>> '{}' from jsonb_array_elements(v_paths) loop
    v_pos := v_pos + 1;
    insert into public.food_catalog_issue_photos (report_id, client_id, storage_path, position)
    values (v_report.id, auth.uid(), v_path, v_pos);
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('position', p.position, 'storagePath', p.storage_path)
                            order by p.position), '[]'::jsonb)
    into v_photos from public.food_catalog_issue_photos p where p.report_id = v_report.id;

  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'reportId', v_report.id, 'description', v_report.description, 'photos', v_photos,
    'createdAt', v_report.created_at)));
end $$;

-- body of food_save_meal_labels, as in 20261230010100_food_meal_labels.sql
create or replace function public.food_save_meal_labels(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_label jsonb; v_text text; v_idx integer := 0; v_texts text[] := '{}'; v_base integer;
  v_cur integer; v_next integer; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_save_meal_labels', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;
  if jsonb_typeof(p_input->'labels') = 'array' and jsonb_array_length(p_input->'labels') > 50 then return private.op_finish(p_operation_id, private.err('invalid', '{"field":"labels","code":"too_many"}')); end if;

  if jsonb_typeof(p_input->'labels') is distinct from 'array' or jsonb_array_length(p_input->'labels') = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"labels","code":"required"}'));
  end if;
  if jsonb_typeof(p_input->'baseRevision') is distinct from 'number'
     or (p_input->>'baseRevision') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_base := (p_input->>'baseRevision')::integer;

  for v_label in select value from jsonb_array_elements(p_input->'labels') loop
    v_idx := v_idx + 1;
    if jsonb_typeof(v_label) is distinct from 'string' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'labels', 'code', 'required', 'index', v_idx)));
    end if;
    v_text := btrim(v_label #>> '{}');
    if v_text = '' then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'labels', 'code', 'required', 'index', v_idx)));
    end if;
    if char_length(v_text) > 40 then
      return private.op_finish(p_operation_id, private.err('invalid',
        jsonb_build_object('field', 'labels', 'code', 'too_long', 'max', 40, 'index', v_idx)));
    end if;
    v_texts := v_texts || v_text;
  end loop;

  -- One save of a client's set at a time: held until this transaction ends, so two saves never both pass the check.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('food_save_meal_labels:' || auth.uid()::text, 0));
  select coalesce(max(l.revision), 0) into v_cur from public.food_meal_labels l where l.client_id = auth.uid();
  if v_cur <> v_base then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', v_cur,
      'current', (select coalesce(jsonb_agg(l.label order by l.position), '[]'::jsonb)
                    from public.food_meal_labels l where l.client_id = auth.uid()))));
  end if;

  v_next := v_cur + 1;
  delete from public.food_meal_labels where client_id = auth.uid();
  insert into public.food_meal_labels (client_id, position, label, revision, last_operation_id)
  select auth.uid(), t.ord::integer, t.label, v_next, p_operation_id
    from unnest(v_texts) with ordinality as t(label, ord);

  v_result := private.ok(jsonb_build_object('labels', to_jsonb(v_texts), 'revision', v_next));
  return private.op_finish(p_operation_id, v_result);
end $$;
