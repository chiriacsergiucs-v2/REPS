-- WP-053 (G-025, OPEN-305 answered by the owner on 2026-12-14, D-462): invitations expire 7 days after they are issued.
-- The create and reissue commands set `expires_at = now() + interval '7 days'` (a reissue starts a new period); the
-- pending view gains `expires_at` and `validity` ('valid' | 'expired', derived at read time, no timer: SM-1 row 5);
-- preview and accept answer `invitation_expired` for a pending invitation whose `expires_at` has passed, without
-- counting a failed attempt (the secret was right). An invitation with a null `expires_at` (issued before this
-- migration) never expires; no existing row is rewritten. An expired invitation stays pending, so the issuer can still
-- reissue or cancel it (AC-F020-06). Forward-only: the functions are replaced with their grants unchanged.

create or replace view public.consent_pending_invitations with (security_invoker = true) as
  select id, label, issued_at, reissue_count, revision, expires_at,
         case when expires_at is not null and expires_at <= now() then 'expired' else 'valid' end as validity
  from public.consent_invitations
  where status = 'pending';

create or replace function public.consent_create_invitation(p_operation_id uuid, p_label text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_label text; v_id uuid; v_token text; v_code text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_create_invitation', jsonb_build_object('label', p_label));
  if v_prior is not null then return v_prior; end if;

  v_label := nullif(btrim(normalize(coalesce(p_label, ''), NFC)), '');
  if v_label is null then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"label","code":"empty"}'));
  end if;
  select s.token, s.code into v_token, v_code from private.invitation_secrets() s;
  insert into public.consent_invitations (trainer_id, label, token_hash, code_hash, expires_at)
  values (auth.uid(), v_label, extensions.digest(v_token, 'sha256'), extensions.digest(v_code, 'sha256'),
          now() + interval '7 days')   -- D-462
  returning id into v_id;
  perform private.record_event('invitation_issued',
    jsonb_build_object('actor_id', auth.uid(), 'trainer_id', auth.uid(), 'invitation_id', v_id));
  perform private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('invitationId', v_id, 'secretsWithheld', true)));
  return private.ok(jsonb_build_object('invitationId', v_id, 'token', v_token, 'code', v_code));
end $$;

create or replace function public.consent_reissue_invitation(p_operation_id uuid, p_invitation_id uuid, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; inv public.consent_invitations; v_id uuid; v_token text; v_code text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_reissue_invitation',
    jsonb_build_object('invitation_id', p_invitation_id, 'base_revision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then                                                  -- D-431
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"baseRevision","code":"required"}'));
  end if;
  select * into inv from public.consent_invitations
   where id = p_invitation_id and trainer_id = auth.uid() for update;
  if not found then return private.op_finish(p_operation_id, private.err('not_found')); end if;
  if inv.status <> 'pending' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"status","code":"not_pending"}'));
  end if;
  if inv.revision is distinct from p_base_revision then
    return private.op_finish(p_operation_id, private.err('stale_revision', jsonb_build_object(
      'currentRevision', inv.revision, 'current', jsonb_build_object('status', inv.status))));
  end if;
  update public.consent_invitations set status = 'replaced', revision = revision + 1 where id = inv.id;
  select s.token, s.code into v_token, v_code from private.invitation_secrets() s;
  insert into public.consent_invitations (trainer_id, label, token_hash, code_hash, replaces_id, reissue_count,
    expires_at)
  values (auth.uid(), inv.label, extensions.digest(v_token, 'sha256'), extensions.digest(v_code, 'sha256'), inv.id,
          inv.reissue_count + 1, now() + interval '7 days')   -- D-462: a reissue starts a new period
  returning id into v_id;
  perform private.record_event('invitation_reissued',
    jsonb_build_object('actor_id', auth.uid(), 'trainer_id', auth.uid(), 'invitation_id', v_id));
  perform private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('invitationId', v_id, 'secretsWithheld', true)));
  return private.ok(jsonb_build_object('invitationId', v_id, 'token', v_token, 'code', v_code));
end $$;

create or replace function public.consent_preview_invitation(p_token text default null, p_code text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  inv public.consent_invitations; trainer public.identity_profiles;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if private.invitation_attempts_exceeded(auth.uid()) then return private.err('rate_limited'); end if;
  select * into inv from public.consent_invitations where id = private.invitation_id_for(p_token, p_code);
  if not found or inv.status <> 'pending' then
    perform private.record_invitation_attempt(auth.uid());
    return private.err('invitation_invalid');
  end if;
  if inv.expires_at is not null and inv.expires_at <= now() then return private.err('invitation_expired'); end if;   -- D-462
  if inv.trainer_id = auth.uid() then return private.err('own_invitation'); end if;     -- AC-F020-07
  select * into trainer from public.identity_profiles where id = inv.trainer_id;
  perform private.record_event('invitation_opened',
    jsonb_build_object('actor_id', auth.uid(), 'trainer_id', inv.trainer_id, 'invitation_id', inv.id));
  return private.ok(jsonb_build_object(
    'trainerDisplayName', trainer.display_name, 'trainerEmail', trainer.email,
    'alreadyConnected', exists (select 1 from public.consent_relationships r
                                where r.client_id = auth.uid() and r.trainer_id = inv.trainer_id
                                  and r.state = 'accepted')));
end $$;

create or replace function public.consent_accept_invitation(p_operation_id uuid, p_token text, p_code text,
  p_share_workouts boolean, p_share_nutrition boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; inv public.consent_invitations; v_rel uuid; v_w uuid; v_n uuid;
  v_w_state text; v_n_state text;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  -- The receipt keeps a hash of the input (op_begin), never the secret itself.
  v_prior := private.op_begin(p_operation_id, 'consent_accept_invitation', jsonb_build_object(
    'token', p_token, 'code', private.normalize_invitation_code(p_code),
    'share_workouts', p_share_workouts, 'share_nutrition', p_share_nutrition));
  if v_prior is not null then return v_prior; end if;

  if p_share_workouts is null or p_share_nutrition is null then          -- no default is assumed (BR-027)
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"share","code":"required"}'));
  end if;
  if private.invitation_attempts_exceeded(auth.uid()) then
    return private.op_finish(p_operation_id, private.err('rate_limited'));
  end if;
  select * into inv from public.consent_invitations
   where id = private.invitation_id_for(p_token, p_code) for update;
  if not found or inv.status <> 'pending' then
    perform private.record_invitation_attempt(auth.uid());
    return private.op_finish(p_operation_id, private.err('invitation_invalid'));
  end if;
  if inv.expires_at is not null and inv.expires_at <= now() then                          -- D-462: no attempt counted
    return private.op_finish(p_operation_id, private.err('invitation_expired'));
  end if;
  if inv.trainer_id = auth.uid() then
    return private.op_finish(p_operation_id, private.err('own_invitation'));            -- D-320, AC-F020-07
  end if;
  if exists (select 1 from public.consent_relationships r
             where r.client_id = auth.uid() and r.trainer_id = inv.trainer_id and r.state = 'accepted') then
    return private.op_finish(p_operation_id, private.err('already_connected'));         -- D-320, AC-F002-03
  end if;

  v_w_state := case when p_share_workouts then 'shared' else 'not_shared' end;
  v_n_state := case when p_share_nutrition then 'shared' else 'not_shared' end;
  insert into public.consent_relationships (client_id, trainer_id, invitation_id)
  values (auth.uid(), inv.trainer_id, inv.id) returning id into v_rel;
  insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state,
    changed_by, operation_id)
  values (v_rel, auth.uid(), inv.trainer_id, 'workouts', 1, v_w_state, auth.uid(), p_operation_id)
  returning id into v_w;
  insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state,
    changed_by, operation_id)
  values (v_rel, auth.uid(), inv.trainer_id, 'nutrition', 1, v_n_state, auth.uid(), p_operation_id)
  returning id into v_n;
  update public.consent_invitations
     set status = 'accepted', accepted_by = auth.uid(), accepted_at = now(), relationship_id = v_rel,
         revision = revision + 1
   where id = inv.id;

  perform private.record_event('invitation_accepted', jsonb_build_object('actor_id', auth.uid(),
    'client_id', auth.uid(), 'trainer_id', inv.trainer_id, 'relationship_id', v_rel, 'invitation_id', inv.id));
  perform private.record_event('grant_changed', jsonb_build_object('actor_id', auth.uid(), 'client_id', auth.uid(),
    'trainer_id', inv.trainer_id, 'relationship_id', v_rel, 'grant_version_id', v_w),
    jsonb_build_object('category', 'workouts', 'state', v_w_state));
  perform private.record_event('grant_changed', jsonb_build_object('actor_id', auth.uid(), 'client_id', auth.uid(),
    'trainer_id', inv.trainer_id, 'relationship_id', v_rel, 'grant_version_id', v_n),
    jsonb_build_object('category', 'nutrition', 'state', v_n_state));
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object(
    'relationshipId', v_rel, 'workouts', v_w_state, 'nutrition', v_n_state)));
end $$;
