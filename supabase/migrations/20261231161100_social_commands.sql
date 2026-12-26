-- social_commands (Task 404, Epic 177; ADR-009, ADR-010, ADR-012). The friend and group functions and the visibility
-- predicate. The actor is always auth.uid(); commands are idempotent through private.op_begin / op_finish. Something
-- the caller may not reach answers exactly as something that does not exist (not_found).
-- A person is found only by the friend code its owner hands over (no search, no lookup by email). A person joins a
-- group only after its owner invited them, and the owner can invite only an accepted friend.

-- Deny by default: true only for oneself, or across an accepted friendship where the subject chose to share the name.
create function private.social_can_see_name(p_viewer uuid, p_subject uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_viewer is not null and p_subject is not null and (p_viewer = p_subject or exists (
    select 1 from public.social_friendships mine
    join public.social_friendships theirs on theirs.friendship_id = mine.friendship_id
    where mine.account_id = p_viewer and theirs.account_id = p_subject
      and mine.state = 'accepted' and theirs.state = 'accepted' and theirs.visibility = 'name'));
$$;

create function public.social_get_friend_code(p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_code text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_get_friend_code', '{}'::jsonb);
  if v_prior is not null then return v_prior; end if;
  insert into public.social_friend_codes (account_id, code)
  values (auth.uid(), encode(extensions.gen_random_bytes(8), 'hex'))
  on conflict (account_id) do nothing;
  select code into v_code from public.social_friend_codes where account_id = auth.uid();
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('code', v_code)));
end $$;

create function public.social_request_friend(p_operation_id uuid, p_code text, p_share_name boolean)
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
  if exists (select 1 from public.social_friendships a
             join public.social_friendships b on b.friendship_id = a.friendship_id
             where a.account_id = auth.uid() and b.account_id = v_other) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"code","code":"already_linked"}'));
  end if;
  insert into public.social_friendships (friendship_id, account_id, requested, visibility) values
    (v_id, auth.uid(), true, case when p_share_name then 'name' else 'none' end),
    (v_id, v_other, false, 'none');
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('friendshipId', v_id)));
end $$;

create function public.social_accept_friend(p_operation_id uuid, p_friendship_id uuid, p_share_name boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_accept_friend',
    jsonb_build_object('friendship_id', p_friendship_id, 'share_name', p_share_name));
  if v_prior is not null then return v_prior; end if;

  -- Only the side that received the request can accept it.
  perform 1 from public.social_friendships
   where friendship_id = p_friendship_id and account_id = auth.uid() and not requested and state = 'pending'
   for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  update public.social_friendships set state = 'accepted',
    visibility = case when account_id <> auth.uid() then visibility
                      when p_share_name then 'name' else 'none' end
   where friendship_id = p_friendship_id;
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('friendshipId', p_friendship_id)));
end $$;

-- Cancels a sent request, declines a received one, or ends a friendship: both rows go.
create function public.social_remove_friend(p_operation_id uuid, p_friendship_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_other uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_remove_friend',
    jsonb_build_object('friendship_id', p_friendship_id));
  if v_prior is not null then return v_prior; end if;
  select theirs.account_id into v_other
    from public.social_friendships mine
    join public.social_friendships theirs
      on theirs.friendship_id = mine.friendship_id and theirs.account_id <> mine.account_id
   where mine.friendship_id = p_friendship_id and mine.account_id = auth.uid();
  delete from public.social_friendships where friendship_id = p_friendship_id and account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  -- Open group invitations between the two end with the link; a joined member stays until removed or gone.
  delete from public.social_group_members m using public.social_groups g
   where m.group_id = g.id and m.state = 'invited'
     and ((g.account_id = auth.uid() and m.account_id = v_other)
       or (g.account_id = v_other and m.account_id = auth.uid()));
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

create function public.social_set_friend_visibility(p_operation_id uuid, p_friendship_id uuid, p_visibility text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_set_friend_visibility',
    jsonb_build_object('friendship_id', p_friendship_id, 'visibility', p_visibility));
  if v_prior is not null then return v_prior; end if;
  if coalesce(p_visibility, '') not in ('none', 'name') then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"visibility","code":"unknown"}'));
  end if;
  update public.social_friendships set visibility = p_visibility
   where friendship_id = p_friendship_id and account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

create function public.social_create_group(p_operation_id uuid, p_name text)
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
  insert into public.social_groups (account_id, name) values (auth.uid(), v_name) returning id into v_id;
  insert into public.social_group_members (group_id, account_id, role, state)
  values (v_id, auth.uid(), 'owner', 'member');
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('groupId', v_id)));
end $$;

create function public.social_invite_to_group(p_operation_id uuid, p_group_id uuid, p_friendship_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_friend uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_invite_to_group',
    jsonb_build_object('group_id', p_group_id, 'friendship_id', p_friendship_id));
  if v_prior is not null then return v_prior; end if;

  perform 1 from public.social_groups where id = p_group_id and account_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  select theirs.account_id into v_friend
    from public.social_friendships mine
    join public.social_friendships theirs
      on theirs.friendship_id = mine.friendship_id and theirs.account_id <> mine.account_id
   where mine.friendship_id = p_friendship_id and mine.account_id = auth.uid() and mine.state = 'accepted'
     for share of mine;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  insert into public.social_group_members (group_id, account_id, role, state)
  values (p_group_id, v_friend, 'member', 'invited')
  on conflict (group_id, account_id) do nothing;
  if not found then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"friend","code":"already_member"}'));
  end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

create function public.social_join_group(p_operation_id uuid, p_group_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_join_group', jsonb_build_object('group_id', p_group_id));
  if v_prior is not null then return v_prior; end if;
  update public.social_group_members set state = 'member'
   where group_id = p_group_id and account_id = auth.uid() and state = 'invited';
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

-- Leaves a group or declines its invitation; access ends with the row. The owner leaving deletes the group.
create function public.social_leave_group(p_operation_id uuid, p_group_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_role text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_leave_group', jsonb_build_object('group_id', p_group_id));
  if v_prior is not null then return v_prior; end if;
  delete from public.social_group_members where group_id = p_group_id and account_id = auth.uid()
  returning role into v_role;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if v_role = 'owner' then delete from public.social_groups where id = p_group_id; end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

-- The owner removes a member or cancels an invitation; the owner's own row is not removable.
create function public.social_remove_group_member(p_operation_id uuid, p_group_id uuid, p_member_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_remove_group_member',
    jsonb_build_object('group_id', p_group_id, 'member_id', p_member_id));
  if v_prior is not null then return v_prior; end if;
  delete from public.social_group_members m using public.social_groups g
   where g.id = p_group_id and g.account_id = auth.uid() and m.group_id = g.id and m.member_id = p_member_id
     and m.role <> 'owner';
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

-- The caller's own links and groups; a friend's name only where the predicate allows it. No account id leaves.
create function public.social_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_friends jsonb; v_groups jsonb; v_code text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  select code into v_code from public.social_friend_codes where account_id = auth.uid();
  select coalesce(jsonb_agg(jsonb_build_object(
      'friendshipId', mine.friendship_id, 'state', mine.state, 'requestedByMe', mine.requested,
      'visibility', mine.visibility,
      'name', case when private.social_can_see_name(auth.uid(), theirs.account_id) then p.display_name end)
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
  return private.ok(jsonb_build_object('code', v_code, 'friends', v_friends, 'groups', v_groups));
end $$;

-- One group with its members, for a member only; anything else is not_found.
create function public.social_get_group(p_group_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_name text; v_role text; v_members jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  select g.name, m.role into v_name, v_role
    from public.social_group_members m join public.social_groups g on g.id = m.group_id
   where m.group_id = p_group_id and m.account_id = auth.uid() and m.state = 'member';
  if not found then return private.err('not_found'); end if;
  select jsonb_agg(jsonb_build_object(
      'role', m.role, 'state', m.state, 'isMe', m.account_id = auth.uid(),
      'memberId', case when v_role = 'owner' then m.member_id end,
      'name', case when private.social_can_see_name(auth.uid(), m.account_id) then p.display_name end)
      order by m.created_at, m.account_id) into v_members
    from public.social_group_members m join public.identity_profiles p on p.id = m.account_id
   where m.group_id = p_group_id and (m.state = 'member' or v_role = 'owner');
  return private.ok(jsonb_build_object('groupId', p_group_id, 'name', v_name, 'role', v_role, 'members', v_members));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.social_get_friend_code(uuid), public.social_request_friend(uuid, text, boolean),
  public.social_accept_friend(uuid, uuid, boolean), public.social_remove_friend(uuid, uuid),
  public.social_set_friend_visibility(uuid, uuid, text), public.social_create_group(uuid, text),
  public.social_invite_to_group(uuid, uuid, uuid), public.social_join_group(uuid, uuid),
  public.social_leave_group(uuid, uuid), public.social_remove_group_member(uuid, uuid, uuid), public.social_overview(), public.social_get_group(uuid) to authenticated;
