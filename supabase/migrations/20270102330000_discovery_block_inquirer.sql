-- discovery_block_inquirer (Task 1046; F-078). The trainer of an inquiry blocks its sender without a friendship: after
-- a decline the same account could send inquiries without limit. The block is the social one (two `social_blocks`
-- rows), with the effects of social_block_friend (latest in 20261231170100) on friendships and groups, and it is
-- undone by social_unblock. A coaching relationship between the two, and its grants, are not touched: consent ends it,
-- not a block. An inquiry names no account: a trainer who is a friend of the sender, or has them in a group, can tell
-- who it was from the link that ends; keeping the link would leave a blocked friend, so this is accepted. No inquiry
-- or invitation changes either: while the block stands, discovery_send_inquiry, accept, decline, accept_invitation,
-- the bound invitation and discovery_my_inquiries already refuse or hide the pair. Forward-only (QG-10).

-- blockInquirer: the inquiry's trainer only, in any status; anyone else is answered `not_found`, and so is a trainer the
-- inquirer has blocked, as discovery_decline_inquiry answers. Blocking a person already blocked changes nothing. The
-- pair lock comes before any row, as in the social commands. A send that crosses the block may still store an inquiry:
-- the trainer neither sees nor can accept it, like one sent before the block.
create function public.discovery_block_inquirer(p_operation_id uuid, p_inquiry_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_other uuid; v_block uuid := gen_random_uuid();
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'discovery_block_inquirer',
    jsonb_build_object('inquiryId', p_inquiry_id));
  if v_prior is not null then return v_prior; end if;
  select account_id into v_other from public.discovery_inquiries where id = p_inquiry_id and trainer_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  perform pg_advisory_xact_lock(hashtextextended(
    'social:' || least(auth.uid(), v_other)::text || greatest(auth.uid(), v_other)::text, 0));
  -- Read again under the lock: the inquirer's account may have gone, or a block may have run, while this one waited.
  perform 1 from public.discovery_inquiries where id = p_inquiry_id and trainer_id = auth.uid() for share;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if exists (select 1 from public.social_blocks k
              join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
              where k.account_id = auth.uid() and k.blocker and o.account_id = v_other) then
    return private.op_finish(p_operation_id, private.ok(jsonb_build_object('inquiryId', p_inquiry_id)));
  end if;
  if exists (select 1 from public.social_blocks k
              join public.social_blocks o on o.block_id = k.block_id and o.account_id <> k.account_id
              where k.account_id = auth.uid() and o.account_id = v_other) then
    return private.op_finish(p_operation_id, private.err('not_found'));
  end if;
  insert into public.social_blocks (block_id, account_id, blocker)
  values (v_block, auth.uid(), true), (v_block, v_other, false);
  -- The other side of a link goes with this one (social_friendships_drop_pair).
  delete from public.social_friendships mine using public.social_friendships theirs
   where theirs.friendship_id = mine.friendship_id and mine.account_id = auth.uid() and theirs.account_id = v_other;
  -- The blocked person leaves the caller's groups; open invitations from them to the caller end too.
  delete from public.social_group_members m using public.social_groups g
   where m.group_id = g.id
     and ((g.account_id = auth.uid() and m.account_id = v_other)
       or (g.account_id = v_other and m.account_id = auth.uid() and m.state = 'invited'));
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('inquiryId', p_inquiry_id)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.discovery_block_inquirer(uuid, uuid) to authenticated;
