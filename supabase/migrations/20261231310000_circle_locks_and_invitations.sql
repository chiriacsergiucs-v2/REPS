-- circle_locks_and_invitations (audit SEC-B, SEC-C, SEC-D). Each function is its latest body, redefined whole, with only
-- the change named here; create or replace keeps the grants. Forward-only (QG-10).

-- SEC-B: consent_invite_member (20261231170000) stores a rebuilt permission list, `category` and `canWrite` only, so an
-- extra key a client sends is not kept. Each new invitation deletes the circle's expired, unaccepted ones.
create or replace function public.consent_invite_member(p_operation_id uuid, p_circle_id uuid, p_role text, p_permissions jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_role text; v_id uuid; v_code text; v_item jsonb; v_seen text[] := '{}';
  v_permissions jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_invite_member',
    jsonb_build_object('circle_id', p_circle_id, 'role', p_role, 'permissions', p_permissions));
  if v_prior is not null then return v_prior; end if;

  -- The circle row first, as consent_accept_circle_invitation locks it, so the delete below cannot deadlock with a join.
  perform 1 from public.consent_circles c join public.identity_dependent_profiles d on d.id = c.subject_profile_id
   where c.id = p_circle_id and d.account_id = auth.uid() for update of c;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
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
    v_permissions := v_permissions || jsonb_build_array(
      jsonb_build_object('category', v_item->'category', 'canWrite', v_item->'canWrite'));
  end loop;

  perform pg_advisory_xact_lock(hashtextextended('circle-limit:' || auth.uid()::text, 0));
  if (select count(*) from public.consent_circle_invitations
       where account_id = auth.uid() and accepted_at is null and expires_at > now()) >= 20 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"invitation","code":"too_many"}'));
  end if;
  delete from public.consent_circle_invitations
   where circle_id = p_circle_id and accepted_at is null and expires_at <= now();
  v_code := encode(extensions.gen_random_bytes(16), 'hex');
  insert into public.consent_circle_invitations (circle_id, account_id, role, permissions, code_hash, expires_at)
  values (p_circle_id, auth.uid(), v_role, v_permissions, extensions.digest(v_code, 'sha256'),
          now() + interval '7 days')
  returning id into v_id;
  perform private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('invitationId', v_id, 'secretsWithheld', true)));
  return private.ok(jsonb_build_object('invitationId', v_id, 'code', v_code));
end $$;

-- SEC-C: removing a member and leaving (20261231160100) lock the circle row first, as consent_delete_circle does, so
-- they wait for a circle delete, a join or an event instead of deadlocking.
create or replace function public.consent_remove_circle_member(p_operation_id uuid, p_circle_id uuid, p_member_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_remove_circle_member',
    jsonb_build_object('circle_id', p_circle_id, 'member_id', p_member_id));
  if v_prior is not null then return v_prior; end if;
  perform 1 from public.consent_circles c join public.identity_dependent_profiles d on d.id = c.subject_profile_id
   where c.id = p_circle_id and d.account_id = auth.uid() for update of c;
  delete from public.consent_circle_members m
   using public.consent_circles c, public.identity_dependent_profiles d
   where m.circle_id = p_circle_id and m.member_id = p_member_id and m.account_id <> auth.uid()
     and c.id = m.circle_id and d.id = c.subject_profile_id and d.account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

create or replace function public.consent_leave_circle(p_operation_id uuid, p_circle_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_leave_circle', jsonb_build_object('circle_id', p_circle_id));
  if v_prior is not null then return v_prior; end if;
  -- Only a member's call takes the lock; anyone else answers `not_found` below.
  perform 1 from public.consent_circles c
   where c.id = p_circle_id
     and exists (select 1 from public.consent_circle_members m
                  where m.circle_id = c.id and m.account_id = auth.uid())
     for update of c;
  if exists (select 1 from public.consent_circles c
               join public.identity_dependent_profiles d on d.id = c.subject_profile_id
              where c.id = p_circle_id and d.account_id = auth.uid()) then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"member","code":"guardian"}'));
  end if;
  delete from public.consent_circle_members where circle_id = p_circle_id and account_id = auth.uid();
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  return private.op_finish(p_operation_id, private.ok('{}'::jsonb));
end $$;

-- SEC-D: an account delete cascades to its operations and the access copy reads them by actor.
create index platform_operations_actor_id on public.platform_operations (actor_id);
