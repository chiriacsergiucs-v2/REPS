-- security_limits_and_deletes (owner decisions 2026-12-26; audit SEC-2 to SEC-7). Guardian deletes for circle events
-- and child profiles, the health-consent check on questionnaire answers and child events, length and count limits
-- with typed errors (never clamped, ADR-012), a new friend code, blocking, and the sender's shared name on a received
-- request. Replaced functions are redefined whole. Forward-only (QG-10).

-- A block is two rows, one per side, each naming only its own account, as a friendship is. `blocker` is true on the
-- side that blocked. Written only by the commands below: no client grant and no policy.
create table public.social_blocks (
  block_id   uuid not null,
  account_id uuid not null references public.identity_profiles (id) on delete cascade,
  blocker    boolean not null,
  created_at timestamptz not null default now(),
  primary key (block_id, account_id)
);
create index social_blocks_account on public.social_blocks (account_id);

-- When one side goes (its account is deleted), the other side goes too.
create function private.social_drop_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.social_blocks where block_id = old.block_id;
  return old;
end $$;
create trigger social_blocks_drop_pair after delete on public.social_blocks
  for each row execute function private.social_drop_block();
alter table public.social_blocks enable row level security;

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
    begin
      select d.account_id into v_client
        from public.consent_circles c join public.identity_dependent_profiles d on d.id = c.subject_profile_id
       where c.id = (p_input->>'circle_id')::uuid
         and private.can_write(auth.uid(), d.id, p_input->>'kind', null);
    exception when others then
      return null;
    end;
    return v_client;   -- the guardian's consent; null when the caller may not write: the command answers itself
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

create or replace function public.coaching_define_questionnaire(p_operation_id uuid, p_relationship_id uuid, p_questions text[],
  p_weekday integer, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_prior jsonb; r public.consent_relationships; q public.coaching_questionnaires; v_questions text[];
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_define_questionnaire', jsonb_build_object(
    'relationship_id', p_relationship_id, 'questions', p_questions, 'weekday', p_weekday,
    'base_revision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.trainer_id <> auth.uid()
     or not (private.can_read(auth.uid(), r.client_id, 'workouts', null)
             or private.can_read(auth.uid(), r.client_id, 'nutrition', null)) then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  if coalesce(array_ndims(p_questions), 0) <> 1
     or exists (select 1 from unnest(p_questions) as u(x) where char_length(btrim(coalesce(u.x, ''))) = 0) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"questions","code":"empty"}'));
  end if;
  if cardinality(p_questions) > 30 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"questions","code":"too_many"}'));
  end if;
  if exists (select 1 from unnest(p_questions) as u(x) where char_length(btrim(u.x)) > 500) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"questions","code":"too_long"}'));
  end if;
  if p_weekday is null or p_weekday not between 1 and 7 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekday","code":"out_of_range"}'));
  end if;
  select array_agg(btrim(u.x) order by u.n) into v_questions from unnest(p_questions) with ordinality as u(x, n);

  select * into q from public.coaching_questionnaires where relationship_id = r.id for update;
  if not found then
    if p_base_revision is not null then
      return private.op_finish(p_operation_id, private.err('denied'));
    end if;
    insert into public.coaching_questionnaires (relationship_id, client_id, trainer_id, questions, weekday,
      operation_id)
    values (r.id, r.client_id, r.trainer_id, v_questions, p_weekday, p_operation_id)
    on conflict (relationship_id) do nothing
    returning * into q;
    if found then
      return private.op_finish(p_operation_id, private.ok(private.coaching_questionnaire_json(q)));
    end if;
    select * into q from public.coaching_questionnaires where relationship_id = r.id for update;
  end if;
  if q.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', q.revision, 'current', private.coaching_questionnaire_json(q))));
  end if;
  update public.coaching_questionnaires
     set questions = v_questions, weekday = p_weekday, updated_at = now(), revision = revision + 1,
         operation_id = p_operation_id
   where relationship_id = r.id
  returning * into q;
  return private.op_finish(p_operation_id, private.ok(private.coaching_questionnaire_json(q)));
end $$;

create or replace function public.coaching_answer_questionnaire(p_operation_id uuid, p_relationship_id uuid, p_due_date date,
  p_answers text[], p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; r public.consent_relationships; q public.coaching_questionnaires;
  a public.coaching_questionnaire_answers; v_answers text[];
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'coaching_answer_questionnaire', jsonb_build_object(
    'relationship_id', p_relationship_id, 'due_date', p_due_date, 'answers', p_answers,
    'base_revision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  select * into r from public.consent_relationships
   where id = p_relationship_id and state = 'accepted' for share;
  if not found or r.client_id <> auth.uid() then
    return private.op_finish(p_operation_id, private.err('denied'));
  end if;
  select * into q from public.coaching_questionnaires where relationship_id = r.id for share;
  if not found then return private.op_finish(p_operation_id, private.err('denied')); end if;
  if q.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', q.revision, 'current', private.coaching_questionnaire_json(q))));
  end if;
  -- One day ahead of the server date covers a client whose local date is already the next one.
  if p_due_date is null or extract(isodow from p_due_date) <> q.weekday or p_due_date > current_date + 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"dueDate","code":"not_due"}'));
  end if;
  if coalesce(array_ndims(p_answers), 0) <> 1 or cardinality(p_answers) <> cardinality(q.questions) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"answers","code":"count_mismatch"}'));
  end if;
  if exists (select 1 from unnest(p_answers) as u(x) where char_length(btrim(u.x)) > 2000) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"answers","code":"too_long"}'));
  end if;
  select array_agg(nullif(btrim(u.x), '') order by u.n) into v_answers
    from unnest(p_answers) with ordinality as u(x, n);

  insert into public.coaching_questionnaire_answers (relationship_id, client_id, due_date, questions, answers,
    answered_at, operation_id)
  values (r.id, r.client_id, p_due_date, q.questions, v_answers,
    case when cardinality(array_remove(v_answers, null)) > 0 then now() end, p_operation_id)
  on conflict (relationship_id, due_date)
  do update set questions = excluded.questions, answers = excluded.answers, answered_at = excluded.answered_at,
    skipped_at = null, operation_id = excluded.operation_id
  returning * into a;
  return private.op_finish(p_operation_id, private.ok(private.coaching_questionnaire_answer_json(a)));
end $$;

create or replace function public.consent_create_circle(p_operation_id uuid, p_role text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_role text; v_profile uuid; v_circle uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_create_circle', jsonb_build_object('role', p_role));
  if v_prior is not null then return v_prior; end if;

  v_role := btrim(normalize(coalesce(p_role, ''), NFC));
  if char_length(v_role) not between 1 and 64 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"role","code":"invalid"}'));
  end if;
  perform pg_advisory_xact_lock(hashtextextended('circle-limit:' || auth.uid()::text, 0));
  if (select count(*) from public.identity_dependent_profiles where account_id = auth.uid()) >= 5 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"circle","code":"too_many"}'));
  end if;
  insert into public.identity_dependent_profiles (account_id) values (auth.uid()) returning id into v_profile;
  insert into public.consent_circles (subject_profile_id) values (v_profile) returning id into v_circle;
  insert into public.consent_circle_members (circle_id, account_id, role) values (v_circle, auth.uid(), v_role);
  insert into public.consent_circle_permissions (circle_id, account_id, category, can_write)
  values (v_circle, auth.uid(), 'feeding', true), (v_circle, auth.uid(), 'nappy', true);
  return private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('circleId', v_circle, 'profileId', v_profile)));
end $$;

create or replace function public.consent_invite_member(p_operation_id uuid, p_circle_id uuid, p_role text, p_permissions jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_role text; v_id uuid; v_code text; v_item jsonb; v_seen text[] := '{}';
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_invite_member',
    jsonb_build_object('circle_id', p_circle_id, 'role', p_role, 'permissions', p_permissions));
  if v_prior is not null then return v_prior; end if;

  if not exists (select 1 from public.consent_circles c
                   join public.identity_dependent_profiles d on d.id = c.subject_profile_id
                  where c.id = p_circle_id and d.account_id = auth.uid()) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  v_role := btrim(normalize(coalesce(p_role, ''), NFC));
  if char_length(v_role) not between 1 and 64 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"role","code":"invalid"}'));
  end if;
  if jsonb_typeof(p_permissions) is distinct from 'array' or jsonb_array_length(p_permissions) not between 1 and 2 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"permissions","code":"invalid"}'));
  end if;
  for v_item in select value from jsonb_array_elements(p_permissions) loop
    if jsonb_typeof(v_item) is distinct from 'object'
       or coalesce(v_item->>'category', '') not in ('feeding', 'nappy')
       or jsonb_typeof(v_item->'canWrite') is distinct from 'boolean'
       or (v_item->>'category') = any (v_seen) then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"permissions","code":"invalid"}'));
    end if;
    v_seen := v_seen || (v_item->>'category');
  end loop;

  perform pg_advisory_xact_lock(hashtextextended('circle-limit:' || auth.uid()::text, 0));
  if (select count(*) from public.consent_circle_invitations
       where account_id = auth.uid() and accepted_at is null and expires_at > now()) >= 20 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"invitation","code":"too_many"}'));
  end if;
  v_code := encode(extensions.gen_random_bytes(16), 'hex');
  insert into public.consent_circle_invitations (circle_id, account_id, role, permissions, code_hash, expires_at)
  values (p_circle_id, auth.uid(), v_role, p_permissions, extensions.digest(v_code, 'sha256'),
          now() + interval '7 days')
  returning id into v_id;
  perform private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('invitationId', v_id, 'secretsWithheld', true)));
  return private.ok(jsonb_build_object('invitationId', v_id, 'code', v_code));
end $$;

create or replace function public.social_request_friend(p_operation_id uuid, p_code text, p_share_name boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_code text; v_other uuid; v_id uuid := gen_random_uuid();
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_request_friend',
    jsonb_build_object('code', p_code, 'share_name', p_share_name));
  if v_prior is not null then return v_prior; end if;

  v_code := lower(btrim(coalesce(p_code, '')));
  if v_code = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"code","code":"required"}'));
  end if;
  select account_id into v_other from public.social_friend_codes where code = v_code;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if v_other = auth.uid() then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"code","code":"own_code"}'));
  end if;
  -- One link per pair: two requests crossing each other wait here.
  perform pg_advisory_xact_lock(hashtextextended(
    'social:' || least(auth.uid(), v_other)::text || greatest(auth.uid(), v_other)::text, 0));
  -- A block in either direction answers as an unknown code, so it is not revealed.
  if exists (select 1 from public.social_blocks k
              join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
              where k.account_id = auth.uid() and o.account_id = v_other) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  if exists (select 1 from public.social_friendships a
             join public.social_friendships b on b.friendship_id = a.friendship_id
             where a.account_id = auth.uid() and b.account_id = v_other) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"code","code":"already_linked"}'));
  end if;
  perform pg_advisory_xact_lock(hashtextextended('social-limit:' || auth.uid()::text, 0));
  if (select count(*) from public.social_friendships
       where account_id = auth.uid() and requested and state = 'pending') >= 50 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"friend","code":"too_many"}'));
  end if;
  insert into public.social_friendships (friendship_id, account_id, requested, visibility) values
    (v_id, auth.uid(), true, case when p_share_name then 'name' else 'none' end),
    (v_id, v_other, false, 'none');
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('friendshipId', v_id)));
end $$;

create or replace function public.social_create_group(p_operation_id uuid, p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_name text; v_id uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_create_group', jsonb_build_object('name', p_name));
  if v_prior is not null then return v_prior; end if;
  v_name := btrim(normalize(coalesce(p_name, ''), NFC));
  if v_name = '' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"required"}'));
  end if;
  if char_length(v_name) > 64 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"name","code":"too_long"}'));
  end if;
  perform pg_advisory_xact_lock(hashtextextended('social-limit:' || auth.uid()::text, 0));
  if (select count(*) from public.social_groups where account_id = auth.uid()) >= 20 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"group","code":"too_many"}'));
  end if;
  insert into public.social_groups (account_id, name) values (auth.uid(), v_name) returning id into v_id;
  insert into public.social_group_members (group_id, account_id, role, state)
  values (v_id, auth.uid(), 'owner', 'member');
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('groupId', v_id)));
end $$;

create or replace function public.social_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_friends jsonb; v_groups jsonb; v_code text; v_blocked jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  select code into v_code from public.social_friend_codes where account_id = auth.uid();
  select coalesce(jsonb_agg(jsonb_build_object(
      'friendshipId', mine.friendship_id, 'state', mine.state, 'requestedByMe', mine.requested,
      'visibility', mine.visibility,
      -- A received request shows its sender's name when the sender chose to share it (owner decision 2026-12-26).
      'name', case when private.social_can_see_name(auth.uid(), theirs.account_id)
                     or (mine.state = 'pending' and not mine.requested and theirs.visibility = 'name')
                   then p.display_name end)
      order by mine.created_at, mine.friendship_id), '[]'::jsonb) into v_friends
    from public.social_friendships mine
    join public.social_friendships theirs
      on theirs.friendship_id = mine.friendship_id and theirs.account_id <> mine.account_id
    join public.identity_profiles p on p.id = theirs.account_id
   where mine.account_id = auth.uid();
  select coalesce(jsonb_agg(jsonb_build_object('groupId', g.id, 'name', g.name, 'role', m.role, 'state', m.state)
      order by g.created_at, g.id), '[]'::jsonb) into v_groups
    from public.social_group_members m join public.social_groups g on g.id = m.group_id
   where m.account_id = auth.uid();
  select coalesce(jsonb_agg(jsonb_build_object('blockId', k.block_id, 'createdAt', k.created_at)
      order by k.created_at, k.block_id), '[]'::jsonb) into v_blocked
    from public.social_blocks k where k.account_id = auth.uid() and k.blocker;
  return private.ok(jsonb_build_object('code', v_code, 'friends', v_friends, 'groups', v_groups,
    'blocked', v_blocked));
end $$;

create function public.consent_delete_event(p_operation_id uuid, p_event_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_delete_event', jsonb_build_object('event_id', p_event_id));
  if v_prior is not null then return v_prior; end if;
  delete from public.consent_circle_events e using public.identity_dependent_profiles d
   where e.id = p_event_id and d.id = e.subject_profile_id and d.account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

create function public.consent_delete_circle(p_operation_id uuid, p_circle_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_delete_circle', jsonb_build_object('circle_id', p_circle_id));
  if v_prior is not null then return v_prior; end if;
  -- The child profile goes, and with it the circle, its members, permissions, invitations and events.
  -- The circle row first, as feeding_log_event locks it, so the two wait for each other instead of deadlocking.
  perform 1 from public.consent_circles c join public.identity_dependent_profiles d on d.id = c.subject_profile_id
   where c.id = p_circle_id and d.account_id = auth.uid() for update of c;
  delete from public.identity_dependent_profiles d using public.consent_circles c
   where c.id = p_circle_id and d.id = c.subject_profile_id and d.account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

create function public.social_rotate_friend_code(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_code text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_rotate_friend_code', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;
  insert into public.social_friend_codes (account_id, code)
  values (auth.uid(), encode(extensions.gen_random_bytes(8), 'hex'))
  on conflict (account_id) do update set code = excluded.code, created_at = now()
  returning code into v_code;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('code', v_code)));
end $$;

create function public.social_block_friend(p_operation_id uuid, p_friendship_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_other uuid; v_block uuid := gen_random_uuid();
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_block_friend', jsonb_build_object('friendship_id', p_friendship_id));
  if v_prior is not null then return v_prior; end if;
  select theirs.account_id into v_other
    from public.social_friendships mine
    join public.social_friendships theirs
      on theirs.friendship_id = mine.friendship_id and theirs.account_id <> mine.account_id
   where mine.friendship_id = p_friendship_id and mine.account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  perform pg_advisory_xact_lock(hashtextextended(
    'social:' || least(auth.uid(), v_other)::text || greatest(auth.uid(), v_other)::text, 0));
  -- Read again under the lock: a block or removal that ran while this one waited has ended the link.
  select theirs.account_id into v_other
    from public.social_friendships mine
    join public.social_friendships theirs
      on theirs.friendship_id = mine.friendship_id and theirs.account_id <> mine.account_id
   where mine.friendship_id = p_friendship_id and mine.account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  insert into public.social_blocks (block_id, account_id, blocker)
  values (v_block, auth.uid(), true), (v_block, v_other, false);
  delete from public.social_friendships where friendship_id = p_friendship_id and account_id = auth.uid();
  -- The blocked person leaves the caller's groups; open invitations from them to the caller end too.
  delete from public.social_group_members m using public.social_groups g
   where m.group_id = g.id
     and ((g.account_id = auth.uid() and m.account_id = v_other)
       or (g.account_id = v_other and m.account_id = auth.uid() and m.state = 'invited'));
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

create function public.social_unblock(p_operation_id uuid, p_block_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_unblock', jsonb_build_object('block_id', p_block_id));
  if v_prior is not null then return v_prior; end if;
  delete from public.social_blocks where block_id = p_block_id and account_id = auth.uid() and blocker;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.consent_delete_event(uuid, uuid), public.consent_delete_circle(uuid, uuid),
  public.social_rotate_friend_code(uuid), public.social_block_friend(uuid, uuid), public.social_unblock(uuid, uuid)
  to authenticated;
