-- strength_schedule_days, strength_schedule_overrides and their commands and read (Task 156, PT-217; PF-037 Training
-- schedule inputs and in-week overrides, F-108). Source: ADR-034 decisions 4 and 10 and its revision 2026-12-20 (the
-- schedule is owner-only; Task 155 closed by citation), the strength table pattern of Question 65 (one ADR per area,
-- later entries cite it), ADR-010 (idempotent commands), ADR-012 (errors are values). Forward-only and additive: two
-- tables, two commands, one read.
--
-- Owner-only (ADR-034 revision, BR-025): each select policy allows the owner and no one else and no `private.can_read`
-- call exists, so a trainer reads nothing, with or without a grant. A trainer move of an assigned workout is a later
-- entry with its own ADR and is not built here. Writes go only through the commands. No routine entity exists:
-- `planned_routine_id` is a bare uuid with no foreign key. No link to meals (the food to strength read edge of
-- decision 5 is a food-side read and adds nothing here).
--
-- A week starts on Monday (D-334); `weekday` is the ISO weekday, 1 = Monday to 7 = Sunday. The owning client column is
-- first in each key, so it serves the owner's reads (T-199). A week with no rows reads as empty lists: no default day
-- type is invented (AC 5).
--
-- Overrides: one row per client, date and action (`move`, `skip`, `retime`, `intensity`). The records name no payload
-- for an action (the target date of a move, the new time, the intensity level), so `detail` is a free JSON object that
-- the screen task fixes; this migration does not interpret it.

create table public.strength_schedule_days (
  client_id          uuid not null references public.identity_profiles (id) on delete cascade,
  weekday            smallint not null check (weekday between 1 and 7),
  day_type           text not null check (day_type in ('hard', 'easy', 'rest')),
  planned_routine_id uuid,
  revision           integer not null default 1 check (revision >= 1),
  updated_at         timestamptz not null default now(),
  last_operation_id  uuid not null,
  primary key (client_id, weekday)
);
alter table public.strength_schedule_days enable row level security;
grant select on public.strength_schedule_days to authenticated;
create policy strength_schedule_days_owner on public.strength_schedule_days
  for select to authenticated using (client_id = (select auth.uid()));

create table public.strength_schedule_overrides (
  client_id         uuid not null references public.identity_profiles (id) on delete cascade,
  override_date     date not null,
  action            text not null check (action in ('move', 'skip', 'retime', 'intensity')),
  detail            jsonb check (detail is null or jsonb_typeof(detail) = 'object'),
  revision          integer not null default 1 check (revision >= 1),
  updated_at        timestamptz not null default now(),
  last_operation_id uuid not null,
  primary key (client_id, override_date, action)
);
alter table public.strength_schedule_overrides enable row level security;
grant select on public.strength_schedule_overrides to authenticated;
create policy strength_schedule_overrides_owner on public.strength_schedule_overrides
  for select to authenticated using (client_id = (select auth.uid()));

create function private.strength_schedule_day_json(d public.strength_schedule_days) returns jsonb
language sql immutable set search_path = '' as
  $$ select jsonb_build_object('weekday', d.weekday, 'dayType', d.day_type,
       'plannedRoutineId', d.planned_routine_id, 'revision', d.revision) $$;

create function private.strength_schedule_override_json(o public.strength_schedule_overrides) returns jsonb
language sql immutable set search_path = '' as
  $$ select jsonb_build_object('date', o.override_date, 'action', o.action, 'detail', o.detail, 'revision', o.revision) $$;

-- strength_save_schedule_day: the actor is the session account, never a parameter. Input p_day: `weekday` (integer 1 to
-- 7), `dayType` (`hard`, `easy` or `rest`) and an optional `plannedRoutineId` (uuid or null). The base revision is that
-- of the row of the weekday (0 = no row yet); a different current revision is `stale_revision` and nothing is written.
create function public.strength_save_schedule_day(p_operation_id uuid, p_base_revision integer, p_day jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_wd integer; v_type text; v_routine uuid; d public.strength_schedule_days; v_current integer;
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_save_schedule_day', jsonb_build_object(
    'base_revision', p_base_revision, 'day', p_day));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  if jsonb_typeof(p_day) is distinct from 'object' or jsonb_typeof(p_day->'weekday') is distinct from 'number' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekday","code":"required"}'));
  end if;
  if (p_day->>'weekday')::numeric <> trunc((p_day->>'weekday')::numeric)
     or (p_day->>'weekday')::numeric not between 1 and 7 then
    return private.op_finish(p_operation_id,
      private.err('invalid', '{"field":"weekday","code":"out_of_range","min":1,"max":7}'));
  end if;
  v_wd := (p_day->>'weekday')::numeric::integer;
  if jsonb_typeof(p_day->'dayType') is distinct from 'string' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dayType","code":"required"}'));
  end if;
  v_type := p_day->>'dayType';
  if v_type not in ('hard', 'easy', 'rest') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dayType","code":"invalid"}'));
  end if;
  if p_day ? 'plannedRoutineId' and jsonb_typeof(p_day->'plannedRoutineId') <> 'null' then
    if jsonb_typeof(p_day->'plannedRoutineId') <> 'string' or (p_day->>'plannedRoutineId') !~ v_uuid then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"plannedRoutineId","code":"invalid"}'));
    end if;
    v_routine := (p_day->>'plannedRoutineId')::uuid;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('strength_save_schedule_day:' || auth.uid()::text, 0));
  select * into d from public.strength_schedule_days where client_id = auth.uid() and weekday = v_wd for update;
  v_current := case when found then d.revision else 0 end;
  if v_current is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', v_current,
      'current', case when v_current = 0 then null else private.strength_schedule_day_json(d) end)));
  end if;
  if v_current > 0 then
    update public.strength_schedule_days
       set day_type = v_type, planned_routine_id = v_routine, revision = revision + 1, updated_at = now(),
           last_operation_id = p_operation_id
     where client_id = auth.uid() and weekday = v_wd
    returning * into d;
  else
    insert into public.strength_schedule_days (client_id, weekday, day_type, planned_routine_id, last_operation_id)
    values (auth.uid(), v_wd, v_type, v_routine, p_operation_id)
    returning * into d;
  end if;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('day', private.strength_schedule_day_json(d))));
end $$;

-- strength_set_schedule_override: input p_override: `date` (ISO date), `action` (`move`, `skip`, `retime` or
-- `intensity`) and an optional `detail` (a JSON object or null). The base revision is that of the row of the date and
-- action (0 = none yet); a different current revision is `stale_revision`.
create function public.strength_set_schedule_override(p_operation_id uuid, p_base_revision integer, p_override jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_date date; v_action text; v_detail jsonb; o public.strength_schedule_overrides; v_current integer;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'strength_set_schedule_override', jsonb_build_object(
    'base_revision', p_base_revision, 'override', p_override));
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
  if p_override ? 'detail' and jsonb_typeof(p_override->'detail') <> 'null' then
    if jsonb_typeof(p_override->'detail') <> 'object' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"detail","code":"invalid"}'));
    end if;
    v_detail := p_override->'detail';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('strength_set_schedule_override:' || auth.uid()::text, 0));
  select * into o from public.strength_schedule_overrides
   where client_id = auth.uid() and override_date = v_date and action = v_action for update;
  v_current := case when found then o.revision else 0 end;
  if v_current is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', v_current,
      'current', case when v_current = 0 then null else private.strength_schedule_override_json(o) end)));
  end if;
  if v_current > 0 then
    update public.strength_schedule_overrides
       set detail = v_detail, revision = revision + 1, updated_at = now(), last_operation_id = p_operation_id
     where client_id = auth.uid() and override_date = v_date and action = v_action
    returning * into o;
  else
    insert into public.strength_schedule_overrides (client_id, override_date, action, detail, last_operation_id)
    values (auth.uid(), v_date, v_action, v_detail, p_operation_id)
    returning * into o;
  end if;
  return private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('override', private.strength_schedule_override_json(o))));
end $$;

-- strength_get_week_schedule: the caller's own schedule days and the overrides dated inside the week starting on
-- `p_week_start` (a Monday, else a typed `invalid`). A week with no rows answers two empty lists, never a default.
create function public.strength_get_week_schedule(p_week_start date)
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
    into v_days from public.strength_schedule_days d where d.client_id = auth.uid();
  select coalesce(jsonb_agg(private.strength_schedule_override_json(o) order by o.override_date, o.action), '[]'::jsonb)
    into v_overrides from public.strength_schedule_overrides o
   where o.client_id = auth.uid() and o.override_date between p_week_start and p_week_start + 6;
  return private.ok(jsonb_build_object('weekStart', p_week_start, 'days', v_days, 'overrides', v_overrides));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_save_schedule_day(uuid, integer, jsonb) to authenticated;
grant execute on function public.strength_set_schedule_override(uuid, integer, jsonb) to authenticated;
grant execute on function public.strength_get_week_schedule(date) to authenticated;
