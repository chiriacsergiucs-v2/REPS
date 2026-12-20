-- identity_weekly_checkins, identity_get_weekly_checkin and identity_set_weekly_checkin (Task 224, PT-422 re-scoped;
-- PF-052 Weekly summary and recall, F-121). Source: owner decision G8 2026-12-20 (owner-only, the trainer read is
-- dropped), Questions 53, 58, 65 and 67 (owner-only class, no trainer path; ADR-025 own row type), ADR-010 (idempotent
-- commands), ADR-012 (errors are values), BR-019 (a revision guards a stale write), D-334 (a week starts on Monday).
-- Forward-only and additive: one table, one read, one command.
--
-- One row per account and week holds the athlete's own written check-in (`body`). It is not journal data and no trainer
-- reads it, with or without a grant: the table is absent from `private.can_read`, the select policy allows the owner
-- only, there is no trainer policy, and no count, total or average over it exists. Writes go only through the command
-- (no insert, update or delete grant). The command is outside the health-consent gate (`identity_*`).
-- `body` is a non-blank text. The 4000-character upper bound is a storage guard, not a product rule: a longer text is
-- refused as `invalid` (`too_long`), never cut (ADR-012). The product limit, if any, is a question on Task 224.

create table public.identity_weekly_checkins (
  account_id        uuid not null references public.identity_profiles (id) on delete cascade,
  week_start        date not null check (extract(isodow from week_start) = 1),
  body              text not null check (btrim(body) <> '' and char_length(body) <= 4000),
  revision          integer not null default 1 check (revision >= 1),
  updated_at        timestamptz not null default now(),
  primary key (account_id, week_start)                           -- leads with the owning column
);
alter table public.identity_weekly_checkins enable row level security;
grant select on public.identity_weekly_checkins to authenticated;
create policy identity_weekly_checkins_owner on public.identity_weekly_checkins
  for select to authenticated using (account_id = (select auth.uid()));

create function private.weekly_checkin_json(c public.identity_weekly_checkins) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('weekStart', c.week_start, 'body', c.body, 'revision', c.revision, 'updatedAt', c.updated_at);
$$;

-- identity_get_weekly_checkin: the caller's own check-in for one week (a Monday), or null when none was written.
create function public.identity_get_weekly_checkin(p_week_start date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  cur public.identity_weekly_checkins;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_week_start is null then return private.err('invalid', '{"field":"weekStart","code":"required"}'); end if;
  if extract(isodow from p_week_start) <> 1 then
    return private.err('invalid', '{"field":"weekStart","code":"not_monday"}');
  end if;
  select * into cur from public.identity_weekly_checkins where account_id = auth.uid() and week_start = p_week_start;
  if not found then return private.ok('null'::jsonb); end if;
  return private.ok(private.weekly_checkin_json(cur));
end $$;

-- identity_set_weekly_checkin: the actor is the session account, never a parameter. Input: `weekStart` (a Monday),
-- `body` (a non-blank text) and `baseRevision` (null creates the first row for the week). When a row exists and the base
-- is null or differs, the answer is `stale_revision` with the current row and nothing is stored; a base given while no
-- row exists is `invalid` (`no_row`). Two first saves at once: the primary key keeps one row and the later one answers
-- `stale_revision`. A repeat of an operation id returns the stored result and writes nothing.
create function public.identity_set_weekly_checkin(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_week date; v_body text; v_base integer; cur public.identity_weekly_checkins;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'identity_set_weekly_checkin', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if jsonb_typeof(p_input->'weekStart') is distinct from 'string'
     or (p_input->>'weekStart') !~ '^\d{4}-\d{2}-\d{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"required"}'));
  end if;
  begin
    v_week := (p_input->>'weekStart')::date;
  exception when others then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"invalid"}'));
  end;
  if extract(isodow from v_week) <> 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"not_monday"}'));
  end if;

  if jsonb_typeof(p_input->'body') is distinct from 'string' or btrim(p_input->>'body') = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"required"}'));
  end if;
  v_body := p_input->>'body';
  if char_length(v_body) > 4000 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"body","code":"too_long"}'));
  end if;

  if p_input ? 'baseRevision' and jsonb_typeof(p_input->'baseRevision') <> 'null' then
    if jsonb_typeof(p_input->'baseRevision') <> 'number' or (p_input->>'baseRevision') !~ '^\d+$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"invalid"}'));
    end if;
    v_base := (p_input->>'baseRevision')::integer;
  end if;

  select * into cur from public.identity_weekly_checkins
   where account_id = auth.uid() and week_start = v_week for update;
  if not found then
    if v_base is not null then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"no_row"}'));
    end if;
    insert into public.identity_weekly_checkins (account_id, week_start, body)
    values (auth.uid(), v_week, v_body)
    on conflict (account_id, week_start) do nothing
    returning * into cur;
    if not found then
      select * into cur from public.identity_weekly_checkins where account_id = auth.uid() and week_start = v_week;
      return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
        'currentRevision', cur.revision, 'current', private.weekly_checkin_json(cur))));
    end if;
    return private.op_finish(p_operation_id, private.ok(private.weekly_checkin_json(cur)));
  end if;

  if v_base is null or cur.revision <> v_base then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', cur.revision, 'current', private.weekly_checkin_json(cur))));
  end if;
  update public.identity_weekly_checkins set body = v_body, revision = cur.revision + 1, updated_at = now()
   where account_id = cur.account_id and week_start = cur.week_start
  returning * into cur;
  return private.op_finish(p_operation_id, private.ok(private.weekly_checkin_json(cur)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.identity_get_weekly_checkin(date) to authenticated;
grant execute on function public.identity_set_weekly_checkin(uuid, jsonb) to authenticated;
