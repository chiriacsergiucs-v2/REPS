-- coaching_client_seen, coaching_mark_client_seen, coaching_digest_list and private.coaching_digest_for (Task 300,
-- PT-552; PF-129 Daily coaching activity digest, F-072). Source: owner decision 2026-12-20 (G3: a "new item" is a
-- client-authored row in a currently granted category created since the trainer last opened that client, tracked by a
-- per-(trainer, client) `last_seen_at` marker; counts only, no journal text, QG-05), Task 108 (the `coaching_digest`
-- preference kind, email channel, Question 57), Question 67 (owner-only class: no trainer path to the preference), ADR-009
-- (`private.can_read` is the one access predicate, evaluated per request, BR-024), ADR-040 (Proposed: sending is a later
-- task). Forward-only and additive: one table, one command, two reads, three indexes. Nothing is sent.
--
-- Shape of the list. For each accepted relationship of the trainer, the function counts the client's rows created after
-- the trainer's marker (before the first marker: after the relationship was accepted; OPEN: the owner may set another
-- baseline) in each category the client currently shares: nutrition counts `food_entries` not deleted, workouts counts
-- `strength_sessions` not deleted. A category not shared counts nothing, a revoked client has no accepted grant and
-- disappears. The output holds the client id and two counts, never a name, a food, a note or any journal content; only
-- clients with at least one new item are listed. The access check (`private.can_read`) runs inside the function every
-- time it builds and every time the trainer marks a client seen, so no stored copy of consent is trusted.

create table public.coaching_client_seen (
  trainer_id        uuid not null references public.identity_profiles (id) on delete cascade,
  client_id         uuid not null references public.identity_profiles (id) on delete cascade,
  last_seen_at      timestamptz not null,
  updated_at        timestamptz not null default now(),
  last_operation_id uuid not null,
  primary key (trainer_id, client_id),
  check (trainer_id <> client_id)
);
create index coaching_client_seen_client on public.coaching_client_seen (client_id);      -- T-199: the owning columns
alter table public.coaching_client_seen enable row level security;
grant select on public.coaching_client_seen to authenticated;
create policy coaching_client_seen_trainer on public.coaching_client_seen
  for select to authenticated using (trainer_id = (select auth.uid()));

-- The "since" scans of the digest (T-199): a client's rows by creation instant.
create index food_entries_client_recorded on public.food_entries (client_id, recorded_at) where deleted_at is null;
create index strength_sessions_client_confirmed on public.strength_sessions (client_id, confirmed_at)
  where deleted_at is null;

-- The list for one trainer. `p_trainer` is the trainer the list is for: an API caller can only ask about itself (the
-- predicate answers false for any other actor, ADR-009 / D-460); the sender of a later task runs without an API subject
-- and passes each trainer whose `coaching_digest` preference is on. Not granted to any client role.
create function private.coaching_digest_for(p_trainer uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'clientId', x.client_id, 'newNutritionEntries', x.nutrition, 'newWorkoutSessions', x.workouts)
    order by x.client_id), '[]'::jsonb)
  from (
    select r.client_id,
      case when private.can_read(p_trainer, r.client_id, 'nutrition', null) then (
        select count(*)::integer from public.food_entries e
        where e.client_id = r.client_id and e.deleted_at is null and e.recorded_at > b.since) else 0 end as nutrition,
      case when private.can_read(p_trainer, r.client_id, 'workouts', null) then (
        select count(*)::integer from public.strength_sessions s
        where s.client_id = r.client_id and s.deleted_at is null and s.confirmed_at > b.since) else 0 end as workouts
    from public.consent_relationships r
    left join public.coaching_client_seen m on m.trainer_id = r.trainer_id and m.client_id = r.client_id
    cross join lateral (select coalesce(m.last_seen_at, r.accepted_at) as since) b
    where r.trainer_id = p_trainer and r.state = 'accepted') x
  where x.nutrition + x.workouts > 0
$$;
revoke execute on function private.coaching_digest_for(uuid) from public, anon, authenticated;

-- coaching_digest_list: the signed-in trainer's own list (the access check is re-run on every call).
create function public.coaching_digest_list()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  return private.ok(private.coaching_digest_for(auth.uid()));
end $$;

-- coaching_mark_client_seen: the trainer opened the client; the marker moves to now. The actor is the session account.
-- Input: `clientId`. A client the trainer may read in no category (no accepted relationship, nothing shared) is
-- `not_found`, exactly as an absent one (D-424), and nothing is stored. A repeat of an operation id stores once.
create function public.coaching_mark_client_seen(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_client uuid; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_mark_client_seen', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if jsonb_typeof(p_input->'clientId') is distinct from 'string'
     or (p_input->>'clientId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"clientId","code":"required"}'));
  end if;
  v_client := (p_input->>'clientId')::uuid;
  if not exists (select 1 from public.consent_relationships r
                 where r.trainer_id = auth.uid() and r.client_id = v_client and r.state = 'accepted')
     or not (private.can_read(auth.uid(), v_client, 'nutrition', null)
             or private.can_read(auth.uid(), v_client, 'workouts', null)) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;

  insert into public.coaching_client_seen as m (trainer_id, client_id, last_seen_at, last_operation_id)
  values (auth.uid(), v_client, now(), p_operation_id)
  on conflict (trainer_id, client_id) do update
    set last_seen_at = excluded.last_seen_at, updated_at = now(), last_operation_id = excluded.last_operation_id;
  v_result := private.ok(jsonb_build_object('clientId', v_client));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.coaching_digest_list() to authenticated;
grant execute on function public.coaching_mark_client_seen(uuid, jsonb) to authenticated;
