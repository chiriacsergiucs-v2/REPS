-- social_pair_lock (audit A2-2). Removing and accepting a friend take the pair lock social_block_friend takes, before
-- any row of the link: two friends removing each other, or a removal crossing an accept or a block, deadlocked on the
-- two rows. Redefined whole from 20261231161100_social_commands.sql. Forward-only (QG-10).

create or replace function public.social_accept_friend(p_operation_id uuid, p_friendship_id uuid, p_share_name boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_other uuid;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'social_accept_friend',
    jsonb_build_object('friendship_id', p_friendship_id, 'share_name', p_share_name));
  if v_prior is not null then return v_prior; end if;

  -- The other side is read without a row lock: the pair lock comes before any row of the link.
  select theirs.account_id into v_other
    from public.social_friendships mine
    join public.social_friendships theirs
      on theirs.friendship_id = mine.friendship_id and theirs.account_id <> mine.account_id
   where mine.friendship_id = p_friendship_id and mine.account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  perform pg_advisory_xact_lock(hashtextextended(
    'social:' || least(auth.uid(), v_other)::text || greatest(auth.uid(), v_other)::text, 0));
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

create or replace function public.social_remove_friend(p_operation_id uuid, p_friendship_id uuid)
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
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  perform pg_advisory_xact_lock(hashtextextended(
    'social:' || least(auth.uid(), v_other)::text || greatest(auth.uid(), v_other)::text, 0));
  -- Read again under the lock: a block or removal that ran while this one waited has ended the link.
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

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.social_accept_friend(uuid, uuid, boolean), public.social_remove_friend(uuid, uuid)
  to authenticated;
