-- consent_circle_reads_and_limits (owner decisions 2026-12-26; audit SEC-1, SEC-3, SEC-5). A guardian's withdrawn
-- health consent closes the circle to reads and writes; a member no longer reads another member's account id; a feeding
-- event's time is bounded and a circle holds at most 20 members, with typed errors (never clamped, ADR-012). Replaced
-- functions are redefined whole. Forward-only (QG-10).

-- SEC-1: every circle read and write also needs the current health consent of the guardian of the subject, so after a
-- withdrawal nobody, the guardian included, reads or writes through the circle; a new consent opens it again.
-- Invoker rights and no `set` clause, so the planner inlines it into its definer callers; every name is qualified. No
-- API role may execute it: it answers about any pair. A permission row is a read grant; `can_write` adds the write.
create or replace function private.circle_allows(p_actor uuid, p_subject uuid, p_category text, p_write boolean)
returns boolean language sql stable as $$
  select exists (
    select 1
    from public.consent_circles c
    join public.identity_dependent_profiles d on d.id = c.subject_profile_id
    join public.consent_circle_permissions p on p.circle_id = c.id
    where c.subject_profile_id = p_subject and p.account_id = p_actor and p.category = p_category
      and (not p_write or p.can_write)
      and private.has_health_consent(d.account_id));
$$;
revoke execute on function private.circle_allows(uuid, uuid, text, boolean) from public, anon, authenticated;

create or replace function private.health_consent_subject(p_command text, p_input jsonb) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_client uuid; v_from date;
begin
  if p_command in ('coaching_add_comment', 'coaching_edit_comment') then
    return auth.uid();
  end if;
  -- Questionnaire answers and child feeding and nappy events are treated as health data (owner decision 2026-12-26).
  if p_command = 'coaching_answer_questionnaire' then
    return auth.uid();
  end if;
  if p_command = 'feeding_log_event' then
    -- The guardian's consent, answered only to a caller who holds the write permission. The permission is read here and
    -- not through `private.can_write`, which is false without that consent: the refusal would read as `not_found`.
    begin
      select d.account_id into v_client
        from public.consent_circles c
        join public.identity_dependent_profiles d on d.id = c.subject_profile_id
        join public.consent_circle_permissions p on p.circle_id = c.id
       where c.id = (p_input->>'circle_id')::uuid
         and p.account_id = auth.uid() and p.category = p_input->>'kind' and p.can_write;
    exception when others then
      return null;
    end;
    return v_client;   -- null when the caller may not write: the command answers itself
  end if;
  if not (p_command like 'food\_%' or p_command like 'strength\_%' or p_command like 'transfer\_%') then
    return null;
  end if;
  if p_command in ('food_delete_meal_plans', 'food_delete_grocery_list') then
    return null;
  end if;
  if p_command in ('food_set_entry_deleted', 'food_set_water_deleted', 'strength_set_session_deleted',
                   'strength_set_reminder_deleted', 'strength_set_activity_deleted',
                   'strength_remove_schedule_override', 'food_set_favourite')
     and (p_input->>'deleted')::boolean is true then
    return null;
  end if;
  if p_command = 'food_set_trainer_goal' then
    begin
      v_client := (p_input->>'clientId')::uuid;
      v_from := (p_input#>>'{input,effectiveFrom}')::date;
    exception when others then
      return null;   -- malformed input: the command's own validation answers
    end;
    if v_client is null or v_from is null or v_client = auth.uid()
       or not private.can_read(auth.uid(), v_client, 'nutrition', v_from) then
      return null;   -- not authorized: the command answers `denied` itself
    end if;
    return v_client;
  end if;
  return auth.uid();
end $$;
revoke execute on function private.health_consent_subject(text, jsonb) from public, anon, authenticated;

-- SEC-5: the circle's member limit.
create or replace function public.consent_accept_circle_invitation(p_operation_id uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_code text; v_circle uuid; i public.consent_circle_invitations;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_code := lower(btrim(coalesce(p_code, '')));
  v_prior := private.op_begin(p_operation_id, 'consent_accept_circle_invitation', jsonb_build_object('code', v_code));
  if v_prior is not null then return v_prior; end if;

  -- The circle row first, then the invitation: joins of one circle wait for each other before the members are counted,
  -- and a circle delete, which locks the circle and then cascades to its invitations, cannot deadlock with a join.
  select circle_id into v_circle from public.consent_circle_invitations
   where code_hash = extensions.digest(v_code, 'sha256');
  perform 1 from public.consent_circles where id = v_circle for update;
  select * into i from public.consent_circle_invitations
   where code_hash = extensions.digest(v_code, 'sha256') for update;
  if not found or i.accepted_at is not null then
    return private.op_finish(p_operation_id, private.err('invitation_invalid'));
  end if;
  if i.expires_at <= now() then return private.op_finish(p_operation_id, private.err('invitation_expired')); end if;
  -- At most 20 members, the guardian included (owner decision 2026-12-26). A person already in the circle answers
  -- `already_connected` below, also when the circle is full.
  if not exists (select 1 from public.consent_circle_members
                  where circle_id = i.circle_id and account_id = auth.uid())
     and (select count(*) from public.consent_circle_members where circle_id = i.circle_id) >= 20 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"circle","code":"too_many"}'));
  end if;
  insert into public.consent_circle_members (circle_id, account_id, role)
  values (i.circle_id, auth.uid(), i.role) on conflict do nothing;
  if not found then return private.op_finish(p_operation_id, private.err('already_connected')); end if;
  insert into public.consent_circle_permissions (circle_id, account_id, category, can_write)
  select i.circle_id, auth.uid(), x.category, x."canWrite"
    from jsonb_to_recordset(i.permissions) as x(category text, "canWrite" boolean);
  update public.consent_circle_invitations set accepted_at = now() where id = i.id;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('circleId', i.circle_id)));
end $$;

-- SEC-5: the event time bounds. A circle that the caller may not write answers as a missing one. The circle row is
-- locked, so two caregivers saving at once meet the double-entry check one after the other.
create or replace function public.feeding_log_event(p_operation_id uuid, p_circle_id uuid, p_kind text,
  p_occurred_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_subject uuid; v_role text; v_id uuid; v_window interval;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'feeding_log_event',
    jsonb_build_object('circle_id', p_circle_id, 'kind', p_kind, 'occurred_at', p_occurred_at));
  if v_prior is not null then return v_prior; end if;

  if coalesce(p_kind, '') not in ('feeding', 'nappy') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"kind","code":"invalid"}'));
  end if;
  if p_occurred_at is null or not isfinite(p_occurred_at) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"occurredAt","code":"required"}'));
  end if;
  -- At most 24 hours ahead and one year back (owner decision 2026-12-26).
  if p_occurred_at > now() + interval '24 hours' or p_occurred_at < now() - interval '1 year' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"occurredAt","code":"out_of_range"}'));
  end if;
  select subject_profile_id into v_subject from public.consent_circles where id = p_circle_id for update;
  if v_subject is null or not private.can_write(auth.uid(), v_subject, p_kind, null) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  select role into v_role from public.consent_circle_members
   where circle_id = p_circle_id and account_id = auth.uid();
  v_window := private.circle_double_entry_window();
  if v_window is not null and exists (
       select 1 from public.consent_circle_events e
        where e.subject_profile_id = v_subject and e.kind = p_kind
          and e.occurred_at > p_occurred_at - v_window and e.occurred_at < p_occurred_at + v_window) then
    return private.op_finish(p_operation_id, private.err('double_entry'));
  end if;
  insert into public.consent_circle_events (subject_profile_id, kind, occurred_at, actor_id, recorded_role)
  values (v_subject, p_kind, p_occurred_at, auth.uid(), v_role) returning id into v_id;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('eventId', v_id, 'revision', 1)));
end $$;

-- SEC-3: `actor_id` is another member's account id, so no client role selects it. The read policy uses only
-- `subject_profile_id` and `kind`. Clients read events through the function below, which answers `recordedByMe`.
revoke select on public.consent_circle_events from authenticated;
grant select (id, subject_profile_id, kind, occurred_at, recorded_role, revision, created_at)
  on public.consent_circle_events to authenticated;

-- Newest first, only the rows the caller may read. The limit's upper bound is the client's CIRCLE_EVENTS_MAX.
create function public.consent_circle_events_list(p_profile_id uuid, p_limit integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_events jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    return private.err('invalid', '{"field":"limit","code":"out_of_range"}');
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'occurredAt', r.occurred_at,
      'recordedRole', r.recorded_role, 'recordedByMe', coalesce(r.actor_id = auth.uid(), false))
      order by r.occurred_at desc, r.id), '[]'::jsonb) into v_events
    from (select * from public.consent_circle_events e
           where e.subject_profile_id = p_profile_id
             and private.can_read(auth.uid(), e.subject_profile_id, e.kind, null)
           order by e.occurred_at desc, e.id limit p_limit) r;
  return private.ok(jsonb_build_object('events', v_events));
end $$;

-- Exposed functions of this file (§4.8, D-438): last statements of the file.
grant execute on function public.consent_accept_circle_invitation(uuid, text) to authenticated;
grant execute on function public.feeding_log_event(uuid, uuid, text, timestamptz) to authenticated;
grant execute on function public.consent_circle_events_list(uuid, integer) to authenticated;
