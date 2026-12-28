-- finite_dates (audit SEC-A). A `date` argument also accepts `infinity` and `-infinity`, so a non-standard client could
-- store them. These commands now answer the typed `invalid` with code `invalid` on the date's field, as
-- 20261231126800 does for journalDate. Each body is the latest one with only that check added: food_log_saved_meal
-- (20261231127000), food_repeat_entry (20261220000240), food_set_day_reviewed (20261231095800),
-- private.food_suggestion_check (20261222020200), coaching_answer_questionnaire (20261231170000),
-- coaching_skip_questionnaire (20261231104590) and coaching_set_week_tag (20261231124800). The tables they write refuse
-- such a date too. Forward-only (QG-10); create or replace keeps the grants.

create or replace function public.food_log_saved_meal(p_operation_id uuid, p_meal_id uuid, p_journal_date date,
  p_entry_zone text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; m public.food_saved_meals; l public.food_saved_meal_lines; v_ids uuid[] := '{}'; v_id uuid;
  v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_log_saved_meal', jsonb_build_object('mealId', p_meal_id,
    'journalDate', p_journal_date, 'entryZone', p_entry_zone));
  if v_prior is not null then return v_prior; end if;

  if p_journal_date is null then                                                                   -- BR-010
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;
  if not isfinite(p_journal_date) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"invalid"}'));
  end if;
  if not private.valid_zone(p_entry_zone) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"entryZone","code":"unknown_zone"}'));
  end if;
  select * into m from public.food_saved_meals where id = p_meal_id and client_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;

  for l in select * from public.food_saved_meal_lines where meal_id = m.id order by position loop
    insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
      preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
      carbohydrate_per_basis, fibre_per_basis, sugars_per_basis, salt_per_basis, saturated_fat_per_basis,
      cholesterol_per_basis, sodium_per_basis, whole_portion_confirmed, journal_date, entry_zone,
      created_operation_id, personal_food_id, recipe_id, catalog_product_id)
    values (auth.uid(), 'copy', l.food_name, l.label_energy_value, l.energy_unit, l.basis, l.preparation_state,
      l.portion_quantity, l.portion_measure, l.energy_value, l.protein_per_basis, l.fat_per_basis,
      l.carbohydrate_per_basis, l.fibre_per_basis, l.sugars_per_basis, l.salt_per_basis, l.saturated_fat_per_basis,
      l.cholesterol_per_basis, l.sodium_per_basis, false, p_journal_date, p_entry_zone,
      md5(p_operation_id::text || ':' || l.id::text)::uuid, l.personal_food_id, l.recipe_id,
      l.catalog_product_id)
    returning id into v_id;
    v_ids := array_append(v_ids, v_id);
    perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
      'client_id', auth.uid(), 'entry_id', v_id), '{"route":"copy"}'::jsonb);
  end loop;

  select private.ok(jsonb_build_object('entries',
           coalesce(jsonb_agg(private.food_entry_json(e) order by array_position(v_ids, e.id)), '[]'::jsonb)))
    into v_result from public.food_entries e where e.id = any (v_ids);
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_repeat_entry(p_operation_id uuid, p_source_id uuid, p_dates date[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; src public.food_entries; v_ids uuid[]; v_result jsonb; v_date date; v_id uuid; v_route text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_repeat_entry', jsonb_build_object('sourceId', p_source_id,
    'dates', (select coalesce(jsonb_agg(d order by d), '[]'::jsonb) from unnest(p_dates) as d)));
  if v_prior is not null then return v_prior; end if;

  if p_dates is null or cardinality(p_dates) = 0 or array_position(p_dates, null) is not null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dates","code":"required"}'));
  end if;
  if cardinality(p_dates) > 7 then                                                             -- BR-049, TV-040
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dates","code":"too_many","max":7}'));
  end if;
  if exists (select 1 from unnest(p_dates) as d where not isfinite(d)) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dates","code":"invalid"}'));
  end if;
  if (select count(distinct d) from unnest(p_dates) as d) <> cardinality(p_dates) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dates","code":"duplicate"}'));
  end if;

  select * into src from public.food_entries
   where id = p_source_id and client_id = auth.uid() and deleted_at is null;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  -- D-513: an energy-only source keeps its route and its stored values; a label source becomes a `copy`.
  v_route := case when src.route = 'energy_only' then 'energy_only' else 'copy' end;

  foreach v_date in array (select array_agg(d order by d) from unnest(p_dates) as d) loop
    insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
      preparation_state, portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis,
      carbohydrate_per_basis, fibre_per_basis, sugars_per_basis, salt_per_basis, saturated_fat_per_basis,
      cholesterol_per_basis, sodium_per_basis, whole_portion_confirmed, journal_date, entry_zone, copied_from,
      created_operation_id)
    values (auth.uid(), v_route, src.food_name, src.label_energy_value, src.energy_unit, src.basis,
      src.preparation_state, src.portion_quantity, src.portion_measure, src.energy_value, src.protein_per_basis,
      src.fat_per_basis, src.carbohydrate_per_basis, src.fibre_per_basis, src.sugars_per_basis, src.salt_per_basis,
      src.saturated_fat_per_basis, src.cholesterol_per_basis, src.sodium_per_basis,
      v_route = 'energy_only' and src.whole_portion_confirmed, v_date, src.entry_zone,
      src.id, md5(p_operation_id::text || ':' || v_date::text)::uuid)
    returning id into v_id;
    v_ids := array_append(v_ids, v_id);
    perform private.record_event('food_entry_created', jsonb_build_object('actor_id', auth.uid(),
      'client_id', auth.uid(), 'entry_id', v_id), jsonb_build_object('route', v_route));
  end loop;

  select private.ok(jsonb_build_object('entries',
           jsonb_agg(private.food_entry_json(e) order by e.journal_date)))
    into v_result from public.food_entries e where e.id = any (v_ids);
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_set_day_reviewed(p_operation_id uuid, p_journal_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_seen text; r public.food_day_reviews; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_day_reviewed',
    jsonb_build_object('journalDate', p_journal_date));
  if v_prior is not null then return v_prior; end if;

  if p_journal_date is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"required"}'));
  end if;
  if not isfinite(p_journal_date) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"journalDate","code":"invalid"}'));
  end if;

  select encode(sha256(convert_to(
           coalesce(string_agg(e.id::text || ':' || e.revision::text, ',' order by e.id), ''), 'UTF8')), 'hex')
    into v_seen
    from public.food_entries e
   where e.client_id = auth.uid() and e.journal_date = p_journal_date and e.deleted_at is null;

  insert into public.food_day_reviews (client_id, journal_date, fingerprint)
  values (auth.uid(), p_journal_date, v_seen)
  on conflict (client_id, journal_date)
  do update set reviewed_at = now(), revision_seen = null, fingerprint = excluded.fingerprint
  returning * into r;

  v_result := private.ok(jsonb_build_object('clientId', r.client_id, 'journalDate', r.journal_date,
    'reviewedAt', r.reviewed_at));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- The shared check of food_confirm_suggestion and food_skip_suggestion; both store its answer.
create or replace function private.food_suggestion_check(p_item public.food_routine_items, p_date date) returns jsonb
language plpgsql stable set search_path = '' as $$
begin
  if p_date is null then return private.err('invalid', '{"field":"date","code":"required"}'); end if;
  if not isfinite(p_date) then return private.err('invalid', '{"field":"date","code":"invalid"}'); end if;
  if p_item.id is null or p_item.client_id is distinct from auth.uid() then return private.err('not_found'); end if;
  if not p_item.active or not (extract(isodow from p_date)::smallint = any (p_item.weekdays)) then
    return private.err('invalid', '{"field":"date","code":"not_due"}');
  end if;
  return null;
end $$;

create or replace function public.coaching_answer_questionnaire(p_operation_id uuid, p_relationship_id uuid, p_due_date date,
  p_answers text[], p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; r public.consent_relationships; q public.coaching_questionnaires;
  a public.coaching_questionnaire_answers; v_answers text[];
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_answer_questionnaire', jsonb_build_object(
    'relationship_id', p_relationship_id, 'due_date', p_due_date, 'answers', p_answers,
    'base_revision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.client_id <> auth.uid() then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  select * into q from public.coaching_questionnaires where relationship_id = r.id for share;
  if not found then return private.op_finish(p_operation_id, private.err('denied')); end if;
  if q.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', q.revision, 'current', private.coaching_questionnaire_json(q))));
  end if;
  if not isfinite(p_due_date) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dueDate","code":"invalid"}'));
  end if;
  -- One day ahead of the server date covers a client whose local date is already the next one.
  if p_due_date is null or extract(isodow from p_due_date) <> q.weekday or p_due_date > current_date + 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dueDate","code":"not_due"}'));
  end if;
  if coalesce(array_ndims(p_answers), 0) <> 1 or cardinality(p_answers) <> cardinality(q.questions) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"answers","code":"count_mismatch"}'));
  end if;
  if exists (select 1 from unnest(p_answers) as u(x) where char_length(btrim(u.x)) > 2000) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"answers","code":"too_long"}'));
  end if;
  select array_agg(nullif(btrim(u.x), '') order by u.n) into v_answers
    from unnest(p_answers) with ordinality as u(x, n);

  insert into public.coaching_questionnaire_answers (relationship_id, client_id, due_date, questions, answers,
    answered_at, operation_id)
  values (r.id, r.client_id, p_due_date, q.questions, v_answers,
    case when cardinality(array_remove(v_answers, null)) > 0 then now() end, p_operation_id)
  on conflict (relationship_id, due_date)
  do update set questions = excluded.questions, answers = excluded.answers, answered_at = excluded.answered_at,
    skipped_at = null, operation_id = excluded.operation_id
  returning * into a;
  return private.op_finish(p_operation_id, private.ok(private.coaching_questionnaire_answer_json(a)));
end $$;

create or replace function public.coaching_skip_questionnaire(p_operation_id uuid, p_relationship_id uuid, p_due_date date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; r public.consent_relationships; q public.coaching_questionnaires;
  a public.coaching_questionnaire_answers;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_skip_questionnaire', jsonb_build_object(
    'relationship_id', p_relationship_id, 'due_date', p_due_date));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.client_id <> auth.uid() then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  select * into q from public.coaching_questionnaires where relationship_id = r.id for share;
  if not found then return private.op_finish(p_operation_id, private.err('denied')); end if;
  if not isfinite(p_due_date) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dueDate","code":"invalid"}'));
  end if;
  if p_due_date is null or extract(isodow from p_due_date) <> q.weekday or p_due_date > current_date + 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dueDate","code":"not_due"}'));
  end if;

  insert into public.coaching_questionnaire_answers as t (relationship_id, client_id, due_date, questions, skipped_at,
    operation_id)
  values (r.id, r.client_id, p_due_date, q.questions, now(), p_operation_id)
  on conflict (relationship_id, due_date)
  do update set questions = excluded.questions, answers = null, skipped_at = excluded.skipped_at,
    operation_id = excluded.operation_id
    where t.answered_at is null
  returning * into a;
  if not found then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dueDate","code":"already_answered"}'));
  end if;
  return private.op_finish(p_operation_id, private.ok(private.coaching_questionnaire_answer_json(a)));
end $$;

create or replace function public.coaching_set_week_tag(p_operation_id uuid, p_relationship_id uuid, p_week_start date,
  p_tag text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.consent_relationships; t public.coaching_week_tags;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_set_week_tag', jsonb_build_object(
    'relationship_id', p_relationship_id, 'week_start', p_week_start, 'tag', p_tag));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.trainer_id <> auth.uid()
     or not (private.can_read(auth.uid(), r.client_id, 'workouts', null)
             or private.can_read(auth.uid(), r.client_id, 'nutrition', null)) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  if not isfinite(p_week_start) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"invalid"}'));
  end if;
  if p_week_start is null or date_trunc('week', p_week_start)::date <> p_week_start then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"not_a_monday"}'));
  end if;
  if char_length(btrim(coalesce(p_tag, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tag","code":"empty"}'));
  end if;
  if char_length(btrim(coalesce(p_tag, ''))) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tag","code":"too_long"}'));
  end if;
  insert into public.coaching_week_tags (relationship_id, client_id, trainer_id, week_start, tag, set_by, operation_id)
  values (r.id, r.client_id, r.trainer_id, p_week_start, btrim(p_tag), auth.uid(), p_operation_id)
  on conflict (relationship_id, week_start)
  do update set tag = excluded.tag, set_by = excluded.set_by, set_at = now(), operation_id = excluded.operation_id
  returning * into t;
  return private.op_finish(p_operation_id, private.ok(private.coaching_week_tag_json(t)));
end $$;

-- The stored dates. `not valid` checks every new or changed row and lets the migration pass over an old bad row; the
-- constraint is validated only where the table has none, else it stays `not valid`.
do $$
declare v_table text; v_column text; v_bad boolean;
begin
  for v_table, v_column in values
    ('food_entries', 'journal_date'), ('food_day_reviews', 'journal_date'),
    ('food_suggestion_states', 'suggestion_date'), ('coaching_questionnaire_answers', 'due_date'),
    ('coaching_week_tags', 'week_start')
  loop
    execute format('alter table public.%I add constraint %I check (isfinite(%I)) not valid',
      v_table, v_table || '_' || v_column || '_finite', v_column);
    execute format('select exists (select 1 from public.%I where not isfinite(%I))', v_table, v_column) into v_bad;
    if v_bad then
      raise warning '%.% holds a non-finite date: its constraint stays not valid', v_table, v_column;
    else
      execute format('alter table public.%I validate constraint %I',
        v_table, v_table || '_' || v_column || '_finite');
    end if;
  end loop;
end $$;
