-- strength_rest_timer (WP-046; F-048). Source: docs/flow-04/data-model.md §4.5 (strength_rest_timers,
-- strength_set_rest_timer), D-328..D-330, BR-033. A per-exercise planned setting, off until the client enables it and
-- enters a duration: no default duration and no step size (D-328). Never observed rest, never readable by a trainer
-- (AC-F048-03): the policy is owner-only and no trainer read is planned for it.

create table public.strength_rest_timers (
  client_id        uuid not null,
  exercise_id      uuid not null,
  enabled          boolean not null default false,
  duration_seconds integer check (duration_seconds > 0),                             -- no default (D-328)
  revision         integer not null default 1 check (revision >= 1),
  updated_at       timestamptz not null default now(),
  primary key (client_id, exercise_id),
  foreign key (exercise_id, client_id) references public.strength_exercises (id, client_id) on delete cascade,
  check (not enabled or duration_seconds is not null)
);
alter table public.strength_rest_timers enable row level security;
grant select on public.strength_rest_timers to authenticated;
create policy strength_rest_timers_owner on public.strength_rest_timers for select to authenticated
  using (client_id = (select auth.uid()));                                          -- AC-F048-03

-- C-ST-15 setRestTimer: base revision 0 = no row yet (data-model.md §2); enabled requires a duration > 0 (F-048 E1).
create function public.strength_set_rest_timer(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
  p_enabled boolean, p_duration_seconds integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.strength_rest_timers; v_current integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_rest_timer', jsonb_build_object('exercise_id',
    p_exercise_id, 'base_revision', p_base_revision, 'enabled', p_enabled, 'duration_seconds', p_duration_seconds));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if p_enabled is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"enabled","code":"required"}'));
  end if;
  if (p_enabled and p_duration_seconds is null) or p_duration_seconds <= 0 then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"durationSeconds","code":"not_positive"}'));
  end if;
  if not exists (select 1 from public.strength_exercises where id = p_exercise_id and client_id = auth.uid()) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  select * into r from public.strength_rest_timers
   where client_id = auth.uid() and exercise_id = p_exercise_id for update;
  v_current := case when found then r.revision else 0 end;
  if v_current is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', v_current, 'current', case when v_current = 0 then null else jsonb_build_object(
        'exerciseId', r.exercise_id, 'enabled', r.enabled, 'durationSeconds', r.duration_seconds,
        'revision', r.revision) end)));
  end if;
  insert into public.strength_rest_timers (client_id, exercise_id, enabled, duration_seconds)
  values (auth.uid(), p_exercise_id, p_enabled, p_duration_seconds)
  on conflict (client_id, exercise_id) do update
    set enabled = excluded.enabled, duration_seconds = excluded.duration_seconds,
        revision = public.strength_rest_timers.revision + 1, updated_at = now()
  returning * into r;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('exerciseId', r.exercise_id,
    'enabled', r.enabled, 'durationSeconds', r.duration_seconds, 'revision', r.revision)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_set_rest_timer(uuid, uuid, integer, boolean, integer) to authenticated;
