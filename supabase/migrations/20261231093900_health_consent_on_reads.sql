-- Health consent on journal reads (Task 906; ADR-044, owner decision 2026-12-22; F-003, QG-13). Without a current
-- health consent the database gives the signed-in account none of its own food, strength and import data: the domains
-- ADR-028 gates for writes. Trainer reads do not change. Data export (`transfer_export_*`, `private.export_account`),
-- account deletion and the identity, consent and coaching reads stay as they are.

-- Each owner branch now also needs a current consent row of the caller (the caller's own rows of
-- identity_health_consents are readable under its owner policy). The security invoker views and functions follow.
-- `strength_sets` and the exercise read through a readable set follow `strength_sessions`.
-- A new food_*, strength_* or transfer_* table with journal data needs the same condition in its owner policy.
do $$
declare t text;
begin
  foreach t in array array[
    'food_catalog_issue_photos', 'food_catalog_issue_reports', 'food_entry_details', 'food_fasts',
    'food_meal_labels', 'food_meal_slots', 'food_meal_targets', 'food_nutrient_targets', 'food_personal_servings',
    'food_plan_settings', 'food_recipe_ingredients', 'food_recipes', 'food_routine_items', 'food_saved_meal_lines',
    'food_saved_meals', 'food_settings', 'food_suggestion_states', 'food_water_entries', 'food_weekly_budgets',
    'strength_activity_entries', 'strength_equipment', 'strength_exercise_reminders', 'strength_exercises',
    'strength_locations', 'strength_rest_timers', 'strength_schedule_days', 'strength_schedule_overrides',
    'transfer_activity_source_preferences', 'transfer_import_batches', 'transfer_import_rows',
    'transfer_imported_activities'
  ] loop
    execute format('alter policy %I on public.%I using (client_id = (select auth.uid()) and (select exists ('
      'select 1 from public.identity_health_consents h '
      'where h.account_id = (select auth.uid()) and h.withdrawn_at is null)))', t || '_owner', t);
  end loop;
end $$;

-- Policies with a trainer branch. That branch now names another account, because `private.can_read` answers true for
-- the owner's own rows; what a trainer reads does not change.
alter policy food_entries_owner_or_granted on public.food_entries using (
  (client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
                     where h.account_id = (select auth.uid()) and h.withdrawn_at is null)))
  or (client_id <> (select auth.uid()) and deleted_at is null
    and private.can_read((select auth.uid()), client_id, 'nutrition', journal_date)));
alter policy food_personal_foods_owner_or_granted on public.food_personal_foods using (
  (client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
                     where h.account_id = (select auth.uid()) and h.withdrawn_at is null)))
  or (client_id <> (select auth.uid()) and deleted_at is null
    and private.can_read((select auth.uid()), client_id, 'nutrition', entry_date)));
alter policy food_day_reviews_owner_or_granted on public.food_day_reviews using (
  (client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
                     where h.account_id = (select auth.uid()) and h.withdrawn_at is null)))
  or (client_id <> (select auth.uid())
    and private.can_read((select auth.uid()), client_id, 'nutrition', journal_date)));
alter policy food_goals_owner_or_granted on public.food_goals using (
  (client_id = (select auth.uid()) and set_by = client_id
    and (select exists (select 1 from public.identity_health_consents h
                     where h.account_id = (select auth.uid()) and h.withdrawn_at is null)))
  or (client_id <> (select auth.uid())
    and private.can_read((select auth.uid()), client_id, 'nutrition', effective_from)));
alter policy strength_sessions_owner on public.strength_sessions using (
  client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
                     where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));
alter policy strength_sessions_granted on public.strength_sessions using (
  client_id <> (select auth.uid()) and deleted_at is null
  and private.can_read((select auth.uid()), client_id, 'workouts', session_date));

-- The security definer reads pass row-level security, so each checks the consent itself and answers as an account with
-- no rows.
create or replace function public.food_get_goals()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.goal_json(g) order by g.effective_from desc, g.created_at desc), '[]'::jsonb)
  from public.food_goals g
  where g.client_id = auth.uid() and private.has_health_consent(auth.uid())
    and (g.set_by = g.client_id
      or exists (
        select 1
        from public.consent_relationships r
        cross join lateral (
          select c.state from public.consent_grant_versions c
          where c.relationship_id = r.id and c.category = 'nutrition'
          order by c.version desc limit 1) cur
        where r.client_id = g.client_id and r.trainer_id = g.set_by and r.state = 'accepted'
          and cur.state = 'shared'));
$$;

create or replace function public.food_week_progress(p_week_start date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_budget jsonb; v_subtotals jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_week_start is null then return private.err('invalid', '{"field":"weekStart","code":"required"}'); end if;
  if extract(isodow from p_week_start) <> 1 then
    return private.err('invalid', '{"field":"weekStart","code":"not_monday"}');
  end if;
  select jsonb_build_object('energyKcal', trim_scale(b.energy_kcal)::text, 'effectiveFrom', b.effective_from,
      'revision', b.revision)
    into v_budget from public.food_weekly_budgets b
   where b.client_id = auth.uid() and b.week_start = p_week_start and private.has_health_consent(auth.uid());
  select coalesce(jsonb_agg(jsonb_build_object('energyUnit', s.energy_unit, 'total', trim_scale(s.total)::text,
      'entryCount', s.entry_count) order by s.energy_unit), '[]'::jsonb)
    into v_subtotals
    from (select e.energy_unit, sum(e.energy_value) as total, count(*) as entry_count
            from public.food_entries e
           where e.client_id = auth.uid() and e.deleted_at is null and private.has_health_consent(auth.uid())
             and e.journal_date between p_week_start and p_week_start + 6
           group by e.energy_unit) s;
  return private.ok(jsonb_build_object('weekStart', p_week_start, 'budget', v_budget, 'subtotals', v_subtotals));
end $$;

create or replace function public.strength_get_week_schedule(p_week_start date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_days jsonb; v_overrides jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_week_start is null then return private.err('invalid', '{"field":"weekStart","code":"required"}'); end if;
  if extract(isodow from p_week_start) <> 1 then
    return private.err('invalid', '{"field":"weekStart","code":"not_monday"}');
  end if;
  select coalesce(jsonb_agg(private.strength_schedule_day_json(d) order by d.weekday), '[]'::jsonb)
    into v_days from public.strength_schedule_days d
   where d.client_id = auth.uid() and private.has_health_consent(auth.uid());
  select coalesce(jsonb_agg(private.strength_schedule_override_json(o) order by o.override_date, o.action), '[]'::jsonb)
    into v_overrides from public.strength_schedule_overrides o
   where o.client_id = auth.uid() and private.has_health_consent(auth.uid())
     and o.override_date between p_week_start and p_week_start + 6;
  return private.ok(jsonb_build_object('weekStart', p_week_start, 'days', v_days, 'overrides', v_overrides));
end $$;

create or replace function public.food_client_entry_times(p_client_id uuid, p_date date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(e.id, d.eaten_at), '{}'::jsonb)
    from public.food_entries e
    join public.food_entry_details d on d.entry_id = e.id
   where e.client_id = p_client_id and e.journal_date = p_date and e.deleted_at is null and d.eaten_at is not null
     and (e.client_id <> (select auth.uid()) or private.has_health_consent(auth.uid()))
     and private.can_read((select auth.uid()), e.client_id, 'nutrition', e.journal_date);
$$;

-- A delete stays open without consent (Art. 17), so its `stale_revision` answer names the current revision only: the
-- record itself is a read and is left out without a current consent. The bodies are otherwise the ones they replace.

create or replace function public.food_set_entry_deleted(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_entries; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then                                                                  -- D-431
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_entry_deleted', jsonb_build_object('entryId', p_entry_id,
    'baseRevision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;

  select * into cur from public.food_entries where id = p_entry_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.replaced_by is not null then                                                              -- BR-013
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"route","code":"replaced"}'));
  end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', cur.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.food_entry_json(cur)) else '{}'::jsonb end));
  end if;
  update public.food_entries set
    deleted_at = case when p_deleted then now() end,
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(private.food_entry_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.food_set_water_deleted(p_operation_id uuid, p_entry_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; cur public.food_water_entries; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  if p_base_revision is null then
    return private.err('invalid', '{"field":"baseRevision","code":"required"}');
  end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_water_deleted', jsonb_build_object('entryId', p_entry_id,
    'baseRevision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;

  select * into cur from public.food_water_entries where id = p_entry_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if cur.revision <> p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', cur.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.water_json(cur)) else '{}'::jsonb end));
  end if;
  update public.food_water_entries set
    deleted_at = case when p_deleted then now() end,
    revision = cur.revision + 1
  where id = cur.id
  returning * into cur;
  v_result := private.ok(private.water_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

create or replace function public.strength_set_session_deleted(p_operation_id uuid, p_session_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; s public.strength_sessions;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_session_deleted', jsonb_build_object(
    'session_id', p_session_id, 'base_revision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;
  select * into s from public.strength_sessions where id = p_session_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if s.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', s.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.strength_session_json(s.id)) else '{}'::jsonb end));
  end if;
  update public.strength_sessions
     set deleted_at = case when p_deleted then now() end, revision = revision + 1, updated_at = now()
   where id = s.id;
  return private.op_finish(p_operation_id, private.ok(private.strength_session_json(s.id)));
end $$;

create or replace function public.strength_set_reminder_deleted(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
  p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.strength_exercise_reminders;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_reminder_deleted', jsonb_build_object(
    'exercise_id', p_exercise_id, 'base_revision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;
  select * into r from public.strength_exercise_reminders
   where client_id = auth.uid() and exercise_id = p_exercise_id for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if r.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', r.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.strength_reminder_json(r)) else '{}'::jsonb end));
  end if;
  update public.strength_exercise_reminders
     set deleted_at = case when p_deleted then now() end, revision = revision + 1, updated_at = now()
   where client_id = r.client_id and exercise_id = r.exercise_id
  returning * into r;
  return private.op_finish(p_operation_id, private.ok(private.strength_reminder_json(r)));
end $$;

create or replace function public.strength_set_activity_deleted(p_operation_id uuid, p_activity_id uuid,
  p_base_revision integer, p_deleted boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; a public.strength_activity_entries;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_activity_deleted', jsonb_build_object(
    'activity_id', p_activity_id, 'base_revision', p_base_revision, 'deleted', p_deleted));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if p_deleted is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"deleted","code":"required"}'));
  end if;
  select * into a from public.strength_activity_entries
   where id = p_activity_id and client_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if a.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', a.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.strength_activity_json(a)) else '{}'::jsonb end));
  end if;
  update public.strength_activity_entries
     set deleted_at = case when p_deleted then now() end, revision = revision + 1, updated_at = now()
   where id = a.id
  returning * into a;
  return private.op_finish(p_operation_id, private.ok(private.strength_activity_json(a)));
end $$;

create or replace function public.strength_remove_schedule_override(p_operation_id uuid, p_base_revision integer, p_override jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_date date; v_action text; o public.strength_schedule_overrides;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  -- `deleted: true` marks the call as a delete for the consent exemption above.
  v_prior := private.op_begin(p_operation_id, 'strength_remove_schedule_override', jsonb_build_object(
    'base_revision', p_base_revision, 'override', p_override, 'deleted', true));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if jsonb_typeof(p_override) is distinct from 'object' or jsonb_typeof(p_override->'date') is distinct from 'string'
     or (p_override->>'date') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"date","code":"required"}'));
  end if;
  begin
    v_date := (p_override->>'date')::date;
  exception when others then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"date","code":"invalid"}'));
  end;
  if jsonb_typeof(p_override->'action') is distinct from 'string' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"action","code":"required"}'));
  end if;
  v_action := p_override->>'action';
  if v_action not in ('move', 'skip', 'retime', 'intensity') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"action","code":"invalid"}'));
  end if;

  -- The lock of strength_set_schedule_override, so a set and a removal of one row run one after the other.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('strength_set_schedule_override:' || auth.uid()::text, 0));
  select * into o from public.strength_schedule_overrides
   where client_id = auth.uid() and override_date = v_date and action = v_action for update;
  if not found then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  if o.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision',
      jsonb_build_object('currentRevision', o.revision) || case when private.has_health_consent(auth.uid())
        then jsonb_build_object('current', private.strength_schedule_override_json(o)) else '{}'::jsonb end));
  end if;
  delete from public.strength_schedule_overrides
   where client_id = auth.uid() and override_date = v_date and action = v_action;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('date', v_date, 'action', v_action)));
end $$;


-- The report photos (same guard as 20261222060200: plain Postgres has no storage schema).
do $storage$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'storage schema not present: policy food_catalog_issue_photos_owner_select not changed';
    return;
  end if;
  execute $p$
    alter policy food_catalog_issue_photos_owner_select on storage.objects
      using (bucket_id = 'food-catalog-issue-photos'
             and (storage.foldername(name))[1] = (select auth.uid())::text
             and (select exists (select 1 from public.identity_health_consents h
                                 where h.account_id = (select auth.uid()) and h.withdrawn_at is null)))
  $p$;
end
$storage$;
