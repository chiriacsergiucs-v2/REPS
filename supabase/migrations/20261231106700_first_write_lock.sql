-- Audit P1-68: two concurrent first writes (base revision 0) both found no row, so `for update` locked nothing and the
-- second silently overwrote the first. Each command now takes a transaction advisory lock on the row's key before it reads
-- the revision, so the second one sees the committed row and answers `stale_revision`. Each body is the latest one with
-- only the lock added: strength_set_rest_timer (20261210000240), strength_save_reminder (20261231091800),
-- identity_save_notification_preference (20261231092000). Forward-only (QG-10); create or replace keeps the grants.

create or replace function public.strength_set_rest_timer(p_operation_id uuid, p_exercise_id uuid, p_base_revision integer,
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
  perform pg_advisory_xact_lock(hashtextextended('strength_rest_timer:' || auth.uid()::text || ':' || p_exercise_id::text, 0));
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
  if not exists (select 1 from public.strength_exercises where id = p_exercise_id and client_id = auth.uid()) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  perform pg_advisory_xact_lock(hashtextextended('strength_reminder:' || auth.uid()::text || ':' || p_exercise_id::text, 0));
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

create or replace function public.identity_save_notification_preference(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_kind text; v_base integer; v_time time; v_zone text; v_days smallint[]; v_channel text;
  v_enabled boolean; cur public.identity_notification_preferences; v_current integer; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'identity_save_notification_preference', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  v_kind := p_input->>'kind';
  if jsonb_typeof(p_input->'kind') is distinct from 'string' or v_kind not in ('meal_reminder', 'coaching_digest') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"kind","code":"invalid"}'));
  end if;
  if jsonb_typeof(p_input->'baseRevision') is distinct from 'number'
     or (p_input->>'baseRevision') !~ '^\d{1,9}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  v_base := (p_input->>'baseRevision')::integer;

  if jsonb_typeof(p_input->'localTime') is distinct from 'string'
     or (p_input->>'localTime') !~ '^([01]\d|2[0-3]):[0-5]\d$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"localTime","code":"invalid"}'));
  end if;
  v_time := (p_input->>'localTime')::time;

  if jsonb_typeof(p_input->'timeZone') is distinct from 'string' or not private.valid_zone(p_input->>'timeZone') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"timeZone","code":"invalid"}'));
  end if;
  v_zone := p_input->>'timeZone';

  if jsonb_typeof(p_input->'weekdays') is distinct from 'array' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekdays","code":"invalid"}'));
  end if;
  if jsonb_array_length(p_input->'weekdays') not between 1 and 7
     or exists (select 1 from jsonb_array_elements(p_input->'weekdays') d
                where jsonb_typeof(d) is distinct from 'number' or (d #>> '{}') !~ '^[1-7]$') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekdays","code":"invalid"}'));
  end if;
  select array_agg(distinct (d #>> '{}')::smallint order by (d #>> '{}')::smallint) into v_days
    from jsonb_array_elements(p_input->'weekdays') d;
  if cardinality(v_days) <> jsonb_array_length(p_input->'weekdays') then   -- a repeated day is refused, not merged
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekdays","code":"duplicate"}'));
  end if;

  v_channel := p_input->>'channel';
  if jsonb_typeof(p_input->'channel') is distinct from 'string' or v_channel not in ('email', 'in_app') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"channel","code":"invalid"}'));
  end if;
  if v_kind = 'coaching_digest' and v_channel <> 'email' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"channel","code":"digest_email_only"}'));
  end if;

  if jsonb_typeof(p_input->'enabled') is distinct from 'boolean' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"enabled","code":"required"}'));
  end if;
  v_enabled := (p_input->>'enabled')::boolean;

  perform pg_advisory_xact_lock(hashtextextended('identity_notification_preference:' || auth.uid()::text || ':' || v_kind, 0));
  select * into cur from public.identity_notification_preferences where account_id = auth.uid() and kind = v_kind
    for update;
  v_current := case when found then cur.revision else 0 end;
  if v_current is distinct from v_base then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', v_current,
      'current', case when v_current = 0 then null else private.notification_preference_json(cur) end)));
  end if;

  insert into public.identity_notification_preferences as p
    (account_id, kind, local_time, time_zone, weekdays, channel, enabled, last_operation_id)
  values (auth.uid(), v_kind, v_time, v_zone, v_days, v_channel, v_enabled, p_operation_id)
  on conflict (account_id, kind) do update
    set local_time = excluded.local_time, time_zone = excluded.time_zone, weekdays = excluded.weekdays,
        channel = excluded.channel, enabled = excluded.enabled, revision = p.revision + 1, updated_at = now(),
        last_operation_id = excluded.last_operation_id
  returning * into cur;
  v_result := private.ok(private.notification_preference_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;
