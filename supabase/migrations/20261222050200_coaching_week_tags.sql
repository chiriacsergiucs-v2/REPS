-- coaching_week_tags (Task 341; PT-638, PF-131). Source: the trainer-owned table pattern of
-- 20261211000300_coaching_preparation_notes.sql, PA-005 and PA-018 (questions 53, 65: one ADR per area, later entries
-- cite it), the consent predicate private.can_read (ADR-009, BR-023).
--
-- A trainer marks one week of one client with one tag. In: the table, a set and a clear command. Out: no automatic tag,
-- no read for the client, no screen. A week starts on Monday (D-334). The tag text has no list and no upper bound in
-- the register or an answered question, so only the empty check exists (never clamped, ADR-012); the bound and any
-- fixed list are questions for the owner.
--
-- Authorization is decided here, in SQL: the actor is the trainer of an accepted relationship AND the client currently
-- shares workouts or nutrition with that trainer (private.can_read, evaluated per request, no cache). A revoked
-- relationship or a withdrawn grant stops the read and the write at the next request. An unknown relationship, another
-- trainer's relationship and a denied one answer the same `denied` (T-187).

create table public.coaching_week_tags (
  relationship_id  uuid not null,
  client_id        uuid not null,
  trainer_id       uuid not null,
  week_start       date not null check (date_trunc('week', week_start)::date = week_start),
  tag              text not null check (char_length(btrim(tag)) >= 1),
  set_by           uuid not null references public.identity_profiles (id) on delete cascade,
  set_at           timestamptz not null default now(),
  operation_id     uuid not null,
  primary key (relationship_id, week_start),
  check (set_by = trainer_id),
  foreign key (relationship_id, client_id, trainer_id)
    references public.consent_relationships (id, client_id, trainer_id) on delete cascade
);
create index coaching_week_tags_trainer_tag on public.coaching_week_tags (trainer_id, tag);

alter table public.coaching_week_tags enable row level security;
grant select on public.coaching_week_tags to authenticated;
create policy coaching_week_tags_trainer on public.coaching_week_tags for select to authenticated
  using (trainer_id = (select auth.uid())
         and exists (select 1 from public.consent_relationships r
                     where r.id = coaching_week_tags.relationship_id and r.state = 'accepted')
         and (private.can_read((select auth.uid()), client_id, 'workouts', null)
              or private.can_read((select auth.uid()), client_id, 'nutrition', null)));

create function private.coaching_week_tag_json(t public.coaching_week_tags) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('relationshipId', t.relationship_id, 'weekStart', t.week_start, 'tag', t.tag,
    'setAt', t.set_at);
$$;

-- Set (replaces the tag of that week). One row per week and relationship; a retry with the same operation id answers
-- the first result and stores nothing more.
create function public.coaching_set_week_tag(p_operation_id uuid, p_relationship_id uuid, p_week_start date,
  p_tag text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.consent_relationships; t public.coaching_week_tags;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_set_week_tag', jsonb_build_object(
    'relationship_id', p_relationship_id, 'week_start', p_week_start, 'tag', p_tag));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.trainer_id <> auth.uid()
     or not (private.can_read(auth.uid(), r.client_id, 'workouts', null)
             or private.can_read(auth.uid(), r.client_id, 'nutrition', null)) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  if p_week_start is null or date_trunc('week', p_week_start)::date <> p_week_start then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"not_a_monday"}'));
  end if;
  if char_length(btrim(coalesce(p_tag, ''))) = 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"tag","code":"empty"}'));
  end if;
  insert into public.coaching_week_tags (relationship_id, client_id, trainer_id, week_start, tag, set_by, operation_id)
  values (r.id, r.client_id, r.trainer_id, p_week_start, btrim(p_tag), auth.uid(), p_operation_id)
  on conflict (relationship_id, week_start)
  do update set tag = excluded.tag, set_by = excluded.set_by, set_at = now(), operation_id = excluded.operation_id
  returning * into t;
  return private.op_finish(p_operation_id, private.ok(private.coaching_week_tag_json(t)));
end $$;

-- Clear the tag of a week. Clearing a week with no tag is a no-op that answers ok.
create function public.coaching_clear_week_tag(p_operation_id uuid, p_relationship_id uuid, p_week_start date)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.consent_relationships;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_clear_week_tag', jsonb_build_object(
    'relationship_id', p_relationship_id, 'week_start', p_week_start));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.trainer_id <> auth.uid()
     or not (private.can_read(auth.uid(), r.client_id, 'workouts', null)
             or private.can_read(auth.uid(), r.client_id, 'nutrition', null)) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  if p_week_start is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"required"}'));
  end if;
  delete from public.coaching_week_tags where relationship_id = r.id and week_start = p_week_start;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'relationshipId', r.id, 'weekStart', p_week_start)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.coaching_set_week_tag(uuid, uuid, date, text) to authenticated;
grant execute on function public.coaching_clear_week_tag(uuid, uuid, date) to authenticated;
