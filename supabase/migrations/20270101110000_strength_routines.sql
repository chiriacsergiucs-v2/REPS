-- strength_routines (setup wizard task W2; F-010 Personal routines; ADR-042 option A, accepted by the owner
-- 2027-01-01; Task 767). One routine entity: `client_id` is whose routine it is, `set_by` who wrote it, and an
-- athlete's own routine has both equal; the wire names them `ownerId` and `authorId`. The column names are those of
-- the identity-column rule of private.export_account. A routine stays with its athlete when its author's account is
-- deleted (`set_by` becomes null). There is no trainer write path yet. An owner's save of a routine they did not write
-- stores a personal copy with `source_routine_id` and leaves the original unchanged (Question 129). Owner-only: no
-- trainer policy and no can_read call. Reads need a current health consent (ADR-044); the save is behind the consent
-- gate by its strength_ prefix, the deletes stay open (ADR-028). Writes only through the commands, each with an
-- operation receipt (ADR-006). Forward-only and additive (QG-10).

create table public.strength_routines (
  id                uuid primary key default gen_random_uuid(),
  client_id         uuid not null references public.identity_profiles (id) on delete cascade,
  set_by            uuid references public.identity_profiles (id) on delete set null,
  source_routine_id uuid references public.strength_routines (id) on delete set null,
  name              text not null check (char_length(btrim(name)) between 1 and 2000),
  weekday           smallint check (weekday between 1 and 7),                       -- Monday = 1; null = no day
  revision          integer not null default 1 check (revision >= 1),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  unique (id, client_id)
);
create index strength_routines_owner_live on public.strength_routines (client_id, weekday) where deleted_at is null;

create index strength_routines_client on public.strength_routines (client_id);
create index strength_routines_set_by on public.strength_routines (set_by);
create index strength_routines_source on public.strength_routines (source_routine_id);

create table public.strength_routine_lines (
  routine_id    uuid not null,
  client_id     uuid not null,
  position      integer not null check (position >= 1),
  exercise_id   uuid not null,
  target_sets   integer not null check (target_sets between 1 and 100),
  reps_low      integer not null check (reps_low between 1 and 1000),
  reps_high     integer not null check (reps_high between 1 and 1000),
  hold          boolean not null default false,              -- a hold: the range is seconds, not repetitions
  rest_seconds  integer check (rest_seconds between 1 and 86400),                   -- null = none set
  primary key (routine_id, position),
  foreign key (routine_id, client_id) references public.strength_routines (id, client_id) on delete cascade,
  foreign key (exercise_id, client_id) references public.strength_exercises (id, client_id) on delete cascade,
  check (reps_low <= reps_high)
);
create index strength_routine_lines_exercise on public.strength_routine_lines (exercise_id, client_id);

create index strength_routine_lines_client on public.strength_routine_lines (client_id);

alter table public.strength_routines enable row level security;
alter table public.strength_routine_lines enable row level security;
grant select on public.strength_routines, public.strength_routine_lines to authenticated;
create policy strength_routines_owner on public.strength_routines for select to authenticated
  using (client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));
create policy strength_routine_lines_owner on public.strength_routine_lines for select to authenticated
  using (client_id = (select auth.uid()) and (select exists (select 1 from public.identity_health_consents h
    where h.account_id = (select auth.uid()) and h.withdrawn_at is null)));

-- The delete is erasure: it stays open after a consent withdrawal. The live definition is edited, not copied, so a
-- change made by an earlier migration is kept.
do $$
declare
  v_oid oid := 'private.health_consent_subject(text, jsonb)'::regprocedure;
  v_old text := pg_catalog.pg_get_functiondef(v_oid);
  v_new text := replace(v_old, '''food_delete_meal_plans'',', '''food_delete_meal_plans'', ''strength_delete_routine'', ''strength_delete_all_routines'',');
begin
  if v_new = v_old then raise exception 'health_consent_subject: delete list not found'; end if;
  execute v_new;
end $$;

-- One routine on the wire (camelCase), its lines in order with the exercise name.
create function private.strength_routine_json(r public.strength_routines) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'ownerId', r.client_id, 'authorId', r.set_by,
    'sourceRoutineId', r.source_routine_id, 'name', r.name, 'weekday', r.weekday, 'revision', r.revision,
    'lines', coalesce((select jsonb_agg(jsonb_build_object('exerciseId', l.exercise_id, 'exerciseName', e.name,
        'targetSets', l.target_sets, 'repsLow', l.reps_low, 'repsHigh', l.reps_high, 'restSeconds', l.rest_seconds, 'hold', l.hold)
        order by l.position)
      from public.strength_routine_lines l
      join public.strength_exercises e on e.id = l.exercise_id
     where l.routine_id = r.id), '[]'::jsonb));
$$;

-- A whole JSON number within the range. A fraction, a text or a value outside it is refused, never rounded (ADR-012).
create function private.strength_routine_int_ok(p jsonb, p_min integer, p_max integer) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'number'
    then (p #>> '{}')::numeric = trunc((p #>> '{}')::numeric) and (p #>> '{}')::numeric between p_min and p_max
    else false end;
$$;

-- p_routine: {name, weekday|null, lines: [{exerciseId, targetSets, repsLow, repsHigh, restSeconds|null, hold?}]}; the
-- array order is the position. With `hold` true, repsLow and repsHigh are seconds. p_routine_id null creates (no base revision); otherwise the whole routine is replaced under
-- its base revision.
create function public.strength_save_routine(p_operation_id uuid, p_routine_id uuid, p_base_revision integer,
  p_routine jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_line jsonb; v_field text; v_weekday smallint; v_source uuid;
  r public.strength_routines; v_copy boolean := false;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_save_routine', jsonb_build_object(
    'routine_id', p_routine_id, 'base_revision', p_base_revision, 'routine', p_routine));
  if v_prior is not null then return v_prior; end if;

  if p_routine_id is not null then
    if p_base_revision is null then                                                   -- D-431
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
    end if;
    select * into r from public.strength_routines
     where id = p_routine_id and client_id = auth.uid() and deleted_at is null for update;
    if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
    if r.revision is distinct from p_base_revision then
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', r.revision, 'current', private.strength_routine_json(r))));
    end if;
    v_copy := r.set_by is distinct from auth.uid();                                              -- Question 129
  end if;

  if jsonb_typeof(p_routine) is distinct from 'object' or jsonb_typeof(p_routine->'name') is distinct from 'string' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  v_name := btrim(normalize(p_routine->>'name', NFC));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 2000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}'));
  end if;
  if coalesce(jsonb_typeof(p_routine->'weekday'), 'null') <> 'null' then
    if not private.strength_routine_int_ok(p_routine->'weekday', 1, 7) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekday","code":"out_of_range"}'));
    end if;
    v_weekday := (p_routine->>'weekday')::numeric::smallint;
  end if;
  if jsonb_typeof(p_routine->'lines') is distinct from 'array' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"lines","code":"required"}'));
  end if;
  if jsonb_array_length(p_routine->'lines') not between 1 and 100 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"lines","code":"out_of_range"}'));
  end if;
  for v_line in select value from jsonb_array_elements(p_routine->'lines') loop
    if not exists (select 1 from public.strength_exercises e
                    where e.client_id = auth.uid() and e.id::text = v_line->>'exerciseId') then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"exerciseId","code":"unknown"}'));
    end if;
    v_field := case
      when not private.strength_routine_int_ok(v_line->'targetSets', 1, 100) then 'targetSets'
      when not private.strength_routine_int_ok(v_line->'repsLow', 1, 1000) then 'repsLow'
      when not private.strength_routine_int_ok(v_line->'repsHigh', 1, 1000) then 'repsHigh'
      when coalesce(jsonb_typeof(v_line->'restSeconds'), 'null') <> 'null'
        and not private.strength_routine_int_ok(v_line->'restSeconds', 1, 86400) then 'restSeconds'
      when coalesce(jsonb_typeof(v_line->'hold'), 'boolean') <> 'boolean' then 'hold'
    end;
    if v_field is null and (v_line->>'repsLow')::numeric > (v_line->>'repsHigh')::numeric then
      v_field := 'repsHigh';
    end if;
    if v_field is not null then
      return private.op_finish(p_operation_id,
        private.err('invalid', jsonb_build_object('field', v_field, 'code', 'out_of_range')));
    end if;
  end loop;

  if p_routine_id is null or v_copy then
    v_source := case when v_copy then r.id end;
    insert into public.strength_routines (client_id, set_by, source_routine_id, name, weekday)
    values (auth.uid(), auth.uid(), v_source, v_name, v_weekday)
    returning * into r;
  else
    update public.strength_routines
       set name = v_name, weekday = v_weekday, revision = revision + 1, updated_at = now()
     where id = r.id
    returning * into r;
    delete from public.strength_routine_lines where routine_id = r.id;
  end if;
  insert into public.strength_routine_lines (routine_id, client_id, position, exercise_id, target_sets, reps_low,
    reps_high, rest_seconds, hold)
  select r.id, auth.uid(), l.n, (l.value->>'exerciseId')::uuid, (l.value->>'targetSets')::numeric::integer,
         (l.value->>'repsLow')::numeric::integer, (l.value->>'repsHigh')::numeric::integer,
         (l.value->>'restSeconds')::numeric::integer, coalesce((l.value->>'hold')::boolean, false)
    from jsonb_array_elements(p_routine->'lines') with ordinality l(value, n);
  return private.op_finish(p_operation_id, private.ok(private.strength_routine_json(r)));
end $$;

-- Soft delete under a base revision, as the other strength records. Only the id and revision are answered, so that it
-- needs no health consent.
create function public.strength_delete_routine(p_operation_id uuid, p_routine_id uuid, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.strength_routines;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_delete_routine', jsonb_build_object(
    'routine_id', p_routine_id, 'base_revision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into r from public.strength_routines
   where id = p_routine_id and client_id = auth.uid() and deleted_at is null for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if r.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', r.revision)));
  end if;
  update public.strength_routines set deleted_at = now(), revision = revision + 1, updated_at = now()
   where id = r.id
  returning * into r;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('id', r.id, 'revision', r.revision)));
end $$;

-- Every routine of the caller, for good, soft-deleted ones included; also without consent. The values held in the
-- caller's earlier routine receipts are erased too: they keep their operation id, so a late retry answers `not_found`.
create function public.strength_delete_all_routines(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; v_removed integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_delete_all_routines', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;
  delete from public.strength_routines where client_id = auth.uid();
  get diagnostics v_removed = row_count;
  update public.platform_operations set result = private.err('not_found')
   where actor_id = auth.uid() and command in ('strength_save_routine', 'strength_delete_routine');
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('removed', v_removed)));
end $$;

-- The caller's live routines, by day (no day last). Invoker: row-level security decides. The value is built inline:
-- API roles cannot execute private functions (D-436).
create function public.strength_list_routines()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'ownerId', r.client_id, 'authorId', r.set_by,
      'sourceRoutineId', r.source_routine_id, 'name', r.name, 'weekday', r.weekday, 'revision', r.revision,
      'lines', coalesce((select jsonb_agg(jsonb_build_object('exerciseId', l.exercise_id, 'exerciseName', e.name,
          'targetSets', l.target_sets, 'repsLow', l.reps_low, 'repsHigh', l.reps_high, 'restSeconds', l.rest_seconds, 'hold', l.hold)
          order by l.position)
        from public.strength_routine_lines l
        join public.strength_exercises e on e.id = l.exercise_id
       where l.routine_id = r.id), '[]'::jsonb))
    order by r.weekday nulls last, r.created_at, r.id), '[]'::jsonb)
  from public.strength_routines r
  where r.client_id = (select auth.uid()) and r.deleted_at is null;
$$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.strength_save_routine(uuid, uuid, integer, jsonb) to authenticated;
grant execute on function public.strength_delete_routine(uuid, uuid, integer) to authenticated;
grant execute on function public.strength_delete_all_routines(uuid) to authenticated;
grant execute on function public.strength_list_routines() to authenticated;
