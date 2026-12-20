-- identity_recall_state, identity_get_recall_state and identity_dismiss_recall (Task 222, PT-420; PF-052 Weekly summary
-- and recall, F-121). Source: owner decision G9 2026-12-20 (the dismissal date is server-side, owner-only state set by a
-- command with an operation id, like the dashboard layouts of ADR-033; no device-store field, so no ADR-010 change; no
-- "on trainer request"), Question 116 (the recall sheet is shown monthly), ADR-025 (owner-only own row type), ADR-010
-- (idempotent commands), ADR-012 (errors are values). Forward-only and additive: one table, one read, one command.
--
-- One row per account holds `recall_dismissed_until`: the sheet is not shown again before that civil date. Dismissing
-- on a date D sets it to D plus one month (Question 116), so the sheet appears no more often than monthly. The caller
-- sends its own civil date (`dismissedOn`, the account's local day, D-334); the server accepts a date within two days of
-- its own date and refuses any other as `invalid` (`out_of_range`), so a bad clock never stores a far date. A row is not
-- journal data and no trainer reads it: it is absent from `private.can_read`, the select policy allows the owner only,
-- and the command is outside the health-consent gate (`identity_*`). Writes go only through the command.

create table public.identity_recall_state (
  account_id             uuid primary key references public.identity_profiles (id) on delete cascade,
  recall_dismissed_until date not null,
  revision               integer not null default 1 check (revision >= 1),
  updated_at             timestamptz not null default now(),
  last_operation_id      uuid not null
);
alter table public.identity_recall_state enable row level security;
grant select on public.identity_recall_state to authenticated;
create policy identity_recall_state_owner on public.identity_recall_state
  for select to authenticated using (account_id = (select auth.uid()));

create function private.recall_state_json(s public.identity_recall_state) returns jsonb language sql immutable
set search_path = '' as $$
  select jsonb_build_object('recallDismissedUntil', s.recall_dismissed_until, 'revision', s.revision);
$$;

-- identity_get_recall_state: the caller's own state, or null when the sheet was never dismissed.
create function public.identity_get_recall_state()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  cur public.identity_recall_state;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  select * into cur from public.identity_recall_state where account_id = auth.uid();
  if not found then return private.ok('null'::jsonb); end if;
  return private.ok(private.recall_state_json(cur));
end $$;

-- identity_dismiss_recall: the actor is the session account, never a parameter. Input: `dismissedOn` (a civil date,
-- within two days of the server's date). The first dismissal creates revision 1; each later one with a new operation id
-- replaces the date and adds one revision; a repeat of an operation id returns the stored result and writes nothing.
create function public.identity_dismiss_recall(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_on date; cur public.identity_recall_state; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'identity_dismiss_recall', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if jsonb_typeof(p_input->'dismissedOn') is distinct from 'string'
     or (p_input->>'dismissedOn') !~ '^\d{4}-\d{2}-\d{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dismissedOn","code":"required"}'));
  end if;
  begin
    v_on := (p_input->>'dismissedOn')::date;
  exception when others then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dismissedOn","code":"invalid"}'));
  end;
  if v_on not between current_date - 2 and current_date + 2 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dismissedOn","code":"out_of_range"}'));
  end if;

  insert into public.identity_recall_state as s (account_id, recall_dismissed_until, last_operation_id)
  values (auth.uid(), (v_on + interval '1 month')::date, p_operation_id)
  on conflict (account_id) do update
    set recall_dismissed_until = excluded.recall_dismissed_until, revision = s.revision + 1, updated_at = now(),
        last_operation_id = excluded.last_operation_id
  returning * into cur;
  v_result := private.ok(private.recall_state_json(cur));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.identity_get_recall_state() to authenticated;
grant execute on function public.identity_dismiss_recall(uuid, jsonb) to authenticated;
