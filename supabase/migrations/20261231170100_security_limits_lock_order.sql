-- security_limits_lock_order (review of 20261231170000, applied, so fixed forward, QG-10). The block check of a friend
-- request runs under the pair lock, a second block re-reads the link under it, and a circle delete locks the circle
-- row first, as feeding_log_event does. Redefined whole; grants stay.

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

create or replace function public.social_block_friend(p_operation_id uuid, p_friendship_id uuid)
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

create or replace function public.consent_delete_circle(p_operation_id uuid, p_circle_id uuid)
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
