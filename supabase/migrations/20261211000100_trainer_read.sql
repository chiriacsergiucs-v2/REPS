-- trainer_read (WP-059, WP-036; F-090, F-003, F-021). Source: docs/flow-04/data-model.md §4.3-§4.5 and §4.8
-- (C-CO-10 canRead, C-ST-12, C-ST-13, C-FO-08), BR-023, BR-024, BR-025, BR-048, D-353, D-424, D-433.
-- The trainer branch of the session policy that strength_sessions left to this package (its header), the exercise
-- names a trainer reads through a readable set (D-433), and the invoker reads of the trainer views: row-level security
-- decides every row, so a denied read and a missing id both answer empty (D-424, T-187). No aggregate is served to a
-- trainer (BR-025): the reads list sessions and entries only.

-- C-CO-10 on sessions: a live session of a client whose current workouts grant is shared to the caller (BR-023),
-- evaluated at each request (BR-024). Sets follow the session policy (strength_sets_via_session).
create policy strength_sessions_granted on public.strength_sessions for select to authenticated
  using (deleted_at is null and private.can_read((select auth.uid()), client_id, 'workouts', session_date));

-- D-433: an exercise name is visible to a trainer only through a set the trainer can read now.
create policy strength_exercises_via_readable_set on public.strength_exercises for select to authenticated
  using (exists (select 1 from public.strength_sets t where t.exercise_id = strength_exercises.id));

-- The owner's exercise list. With the policy above the table also holds the names of readable clients' exercises, so
-- the owner's picker reads this view (C-ST-01: own exercises only).
create view public.strength_my_exercises with (security_invoker = true) as
  select id, name, revision from public.strength_exercises where client_id = (select auth.uid());
grant select on public.strength_my_exercises to authenticated;

-- C-ST-12 listSessions for a trainer (`clientId`): the client's live sessions the caller may read, newest first
-- (D-350), with their sets and exercise names; empty when nothing is readable. Same shape as strength_list_sessions.
create function public.strength_list_client_sessions(p_client_id uuid, p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.session_date desc, x.confirmed_at desc), '[]'::jsonb)
  from (
    select s.session_date, s.confirmed_at,
      jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
        'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
        'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
            'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text,
            'loadUnit', t.load_unit, 'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison)
            order by t.position)
          from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
          where t.session_id = s.id), '[]'::jsonb)) as j
    from public.strength_sessions s
    where s.client_id = p_client_id and s.deleted_at is null
      and (p_from is null or s.session_date >= p_from) and (p_to is null or s.session_date <= p_to)
  ) x;
$$;

-- C-ST-13 getSession for a trainer: null when absent, deleted or not readable (D-424: indistinguishable, T-187).
-- Reminders, rest timers and equipment are never part of it (AC-F048-03, AC-F056-02).
create function public.strength_get_client_session(p_session_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'clientId', s.client_id, 'sessionDate', s.session_date, 'source', s.source,
    'confirmedAt', s.confirmed_at, 'revision', s.revision, 'deletedAt', s.deleted_at,
    'sets', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'exerciseId', t.exercise_id,
        'exerciseName', e.name, 'position', t.position, 'loadValue', t.load_value::text, 'loadUnit', t.load_unit,
        'reps', t.reps, 'excludedFromComparison', t.excluded_from_comparison) order by t.position)
      from public.strength_sets t join public.strength_exercises e on e.id = t.exercise_id
      where t.session_id = s.id), '[]'::jsonb))
  from public.strength_sessions s
  where s.id = p_session_id and s.deleted_at is null;
$$;

-- C-FO-08 getClientFoodDay: the live entries of one journal date of a client, oldest first, each with its own values
-- and unit; no total, count or average (BR-025, AC-F090-07). food_entries_owner_or_granted decides the rows
-- (canRead(nutrition, journal_date)); empty when not readable.
create function public.food_get_client_day(p_client_id uuid, p_date date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id, 'clientId', e.client_id, 'route', e.route, 'foodName', e.food_name,
      'labelEnergyValue', trim_scale(e.label_energy_value)::text, 'energyUnit', e.energy_unit, 'basis', e.basis,
      'preparationState', e.preparation_state, 'portionQuantity', trim_scale(e.portion_quantity)::text,
      'portionMeasure', e.portion_measure, 'energyValue', trim_scale(e.energy_value)::text,
      'proteinPerBasis', trim_scale(e.protein_per_basis)::text, 'fatPerBasis', trim_scale(e.fat_per_basis)::text,
      'carbohydratePerBasis', trim_scale(e.carbohydrate_per_basis)::text, 'journalDate', e.journal_date,
      'entryZone', e.entry_zone, 'copiedFrom', e.copied_from, 'replacedBy', e.replaced_by,
      'recordedAt', e.recorded_at, 'updatedAt', e.updated_at, 'deletedAt', e.deleted_at, 'revision', e.revision)
    order by e.recorded_at, e.id), '[]'::jsonb)
  from public.food_entries e
  where e.client_id = p_client_id and e.journal_date = p_date and e.deleted_at is null;
$$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.strength_list_client_sessions(uuid, date, date) to authenticated;
grant execute on function public.strength_get_client_session(uuid) to authenticated;
grant execute on function public.food_get_client_day(uuid, date) to authenticated;
