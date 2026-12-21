-- identity_notification_preferences, identity_get_notification_preferences and identity_save_notification_preference
-- (Task 108, PT-033; PF-092 Reminders, F-009 Notification delivery, F-040, F-072). Source: ADR-040 (Proposed: email and
-- in-app prompts, no web push, Question 57), Question 53 (one ADR per area; later entries cite it), ADR-025 (owner-only
-- own row type, no trainer path), ADR-013 (the time of day is stored with the person's IANA zone), ADR-010 (idempotent
-- commands), ADR-012 (errors are values). Owner decision 2026-12-20 (G3): the kinds include the trainer's coaching
-- digest (email channel only), which Task 300 reads. Forward-only and additive: one table, one read, one command.
--
-- One row per account and kind. `local_time` is a wall-clock time of day and `time_zone` the IANA zone it is read in, so
-- "08:00" stays 08:00 across a clock change. `weekdays` are ISO numbers 1 (Monday) to 7 (Sunday), non-empty, distinct.
-- Disabling keeps the row with `enabled` false. A stored opt-in is NOT proof of eligibility: a sender re-checks the
-- account, the preference and any consent when it builds its due list (ADR-040 point 5), and the journals work with no
-- row at all. Nothing is sent by this migration. The row is not journal data: it is absent from `private.can_read`, the
-- select policy allows the owner only, no client role holds an insert, update or delete grant, and the command is
-- outside the health-consent gate (`identity_*`).

create table public.identity_notification_preferences (
  account_id        uuid not null references public.identity_profiles (id) on delete cascade,
  kind              text not null check (kind in ('meal_reminder', 'coaching_digest')),
  local_time        time(0) not null,
  time_zone         text not null check (char_length(time_zone) between 1 and 64),
  weekdays          smallint[] not null
    check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  channel           text not null check (channel in ('email', 'in_app')),
  enabled           boolean not null,
  revision          integer not null default 1 check (revision >= 1),
  updated_at        timestamptz not null default now(),
  last_operation_id uuid not null,
  primary key (account_id, kind),
  check (kind <> 'coaching_digest' or channel = 'email')                      -- Question 57: the digest goes by email
);
alter table public.identity_notification_preferences enable row level security;
grant select on public.identity_notification_preferences to authenticated;
create policy identity_notification_preferences_owner on public.identity_notification_preferences
  for select to authenticated using (account_id = (select auth.uid()));

create function private.notification_preference_json(p public.identity_notification_preferences) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('kind', p.kind, 'localTime', to_char(p.local_time, 'HH24:MI'), 'timeZone', p.time_zone,
    'weekdays', to_jsonb(p.weekdays), 'channel', p.channel, 'enabled', p.enabled, 'revision', p.revision)
$$;

-- identity_get_notification_preferences: the caller's own rows (none when nothing was ever saved).
create function public.identity_get_notification_preferences()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  return private.ok(coalesce((
    select jsonb_agg(private.notification_preference_json(p) order by p.kind)
    from public.identity_notification_preferences p where p.account_id = auth.uid()), '[]'::jsonb));
end $$;

-- identity_save_notification_preference: the actor is the session account, never a parameter. Input: `kind`,
-- `baseRevision` (0 = no row yet), `localTime` ('HH:MM'), `timeZone` (IANA name), `weekdays` (ISO numbers), `channel`,
-- `enabled`. Every value is validated and refused as `invalid` with its field; nothing is clamped or repaired. A stale
-- base answers the current row and stores nothing. A repeat of an operation id returns the stored result.
create function public.identity_save_notification_preference(p_operation_id uuid, p_input jsonb)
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

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.identity_get_notification_preferences() to authenticated;
grant execute on function public.identity_save_notification_preference(uuid, jsonb) to authenticated;
