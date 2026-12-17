-- strength_reminders (WP-048; F-056). Source: docs/flow-04/data-model.md §4.5 (strength_exercise_reminders, reminder
-- commands), D-335, BR-032. One private cue per client per exercise; readable only by its owner, also when workouts are
-- shared (AC-F056-02): the policy is owner-only and no trainer read is planned for it. Editing a cue changes no set
-- (AC-F056-03). Remove is a soft delete with Undo (D-342); saving over a removed cue makes it active again.

create table public.strength_exercise_reminders (
  client_id    uuid not null,
  exercise_id  uuid not null,
  body         text not null check (char_length(btrim(body)) >= 1),                 -- upper bound OPEN-401
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  revision     integer not null default 1 check (revision >= 1),
  primary key (client_id, exercise_id),                                             -- one cue per exercise (D-335)
  foreign key (exercise_id, client_id) references public.strength_exercises (id, client_id) on delete cascade
);
alter table public.strength_exercise_reminders enable row level security;
grant select on public.strength_exercise_reminders to authenticated;
create policy strength_exercise_reminders_owner on public.strength_exercise_reminders for select to authenticated
  using (client_id = (select auth.uid()));                                          -- BR-032, AC-F056-02

create function private.strength_reminder_json(r public.strength_exercise_reminders) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('exerciseId', r.exercise_id, 'body', r.body, 'revision', r.revision,
    'deletedAt', r.deleted_at)
$$;

-- C-ST-21 saveExerciseReminder: base revision 0 = no row yet; text non-empty after trimming (F-056 E1).
create function public.strength_save_reminder(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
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

-- C-ST-22 removeExerciseReminder / undoRemoveExerciseReminder: soft delete or restore with Undo (D-342).
create function public.strength_set_reminder_deleted(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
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
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', r.revision, 'current', private.strength_reminder_json(r))));
  end if;
  update public.strength_exercise_reminders
     set deleted_at = case when p_deleted then now() end, revision = revision + 1, updated_at = now()
   where client_id = r.client_id and exercise_id = r.exercise_id
  returning * into r;
  return private.op_finish(p_operation_id, private.ok(private.strength_reminder_json(r)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_save_reminder(uuid, uuid, integer, text) to authenticated;
grant execute on function public.strength_set_reminder_deleted(uuid, uuid, integer, boolean) to authenticated;
