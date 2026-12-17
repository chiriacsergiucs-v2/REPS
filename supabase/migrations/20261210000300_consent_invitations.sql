-- consent_invitations (WP-050, WP-058, WP-051, WP-052; F-020, F-002, F-021, F-067, F-013). Source:
-- docs/flow-04/data-model.md §4.3 (D-318, D-319, D-320, D-321, D-410, D-431, D-441; BR-026, BR-027, BR-043).
-- The invitation table, the foreign keys between invitations and relationships that consent_core left for this package,
-- the counterpart, connection, current-grant and pending views, and the invitation commands.
-- Not here: expiry (OPEN-305, WP-053: `expires_at` stays null, no command reads it, no valid/expired label);
-- a per-IP attempt limit (OPEN-402 part still open); a salted code hash (G-006 open: D-410 SHA-256 kept as written).

create table public.consent_invitations (
  id              uuid primary key default gen_random_uuid(),
  trainer_id      uuid not null references public.identity_profiles (id) on delete cascade,
  label           text not null check (char_length(btrim(label)) >= 1),          -- upper bound OPEN-401
  token_hash      bytea not null unique,                                          -- sha256 of the link token (D-410)
  code_hash       bytea not null unique,                                          -- sha256 of the normalized code (D-410)
  status          text not null default 'pending'
                    check (status in ('pending', 'accepted', 'cancelled', 'replaced')),
  expires_at      timestamptz,                                                    -- OPEN-305: no default, never written
  replaces_id     uuid references public.consent_invitations (id),
  reissue_count   integer not null default 0 check (reissue_count >= 0),
  accepted_by     uuid references public.identity_profiles (id) on delete set null,   -- nulled by account deletion
  relationship_id uuid,                                                           -- foreign key below (set null)
  issued_at       timestamptz not null default now(),
  accepted_at     timestamptz,
  cancelled_at    timestamptz,
  revision        integer not null default 1 check (revision >= 1),
  check ((status = 'accepted') = (accepted_at is not null)),
  check (accepted_by is null or accepted_by <> trainer_id)                        -- D-320
);
create index consent_invitations_trainer_pending on public.consent_invitations (trainer_id) where status = 'pending';

-- The two keys consent_core left to this package (its header): relationship -> invitation, invitation -> relationship.
alter table public.consent_relationships
  add constraint consent_relationships_invitation_id_fkey
  foreign key (invitation_id) references public.consent_invitations (id);
alter table public.consent_invitations
  add constraint consent_invitations_relationship_id_fkey
  foreign key (relationship_id) references public.consent_relationships (id) on delete set null;

-- D-441: failed previews or acceptances by one signed-in account are capped at 100 per hour. One row per failed
-- attempt (an unknown, used, cancelled or replaced secret); ids and time only, never the secret. No client policy.
create table public.consent_invitation_attempts (
  id           bigint generated always as identity primary key,
  actor_id     uuid not null references public.identity_profiles (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index consent_invitation_attempts_actor_time on public.consent_invitation_attempts (actor_id, attempted_at);

alter table public.consent_invitations         enable row level security;
alter table public.consent_invitation_attempts enable row level security;   -- no policy: never readable by clients

grant select (id, trainer_id, label, status, expires_at, replaces_id, reissue_count, accepted_by,
              relationship_id, issued_at, accepted_at, cancelled_at, revision)
  on public.consent_invitations to authenticated;                                  -- hashes are never readable
create policy consent_invitations_issuer_reads on public.consent_invitations
  for select to authenticated using (trainer_id = (select auth.uid()));          -- BR-043

-- Counterpart names (D-430): consent decides who is a counterpart, so consent serves the names. Runs with its owner's
-- rights and filters on the caller explicitly.
create view public.consent_counterpart_profiles with (security_barrier = true) as
  select p.id, p.display_name, p.email
  from public.identity_profiles p
  where p.id = auth.uid() or exists (
      select 1 from public.consent_relationships r
      where r.state = 'accepted'
        and ((r.client_id = auth.uid() and r.trainer_id = p.id)
          or (r.trainer_id = auth.uid() and r.client_id = p.id)));

create view public.consent_current_grants with (security_invoker = true) as
  select distinct on (relationship_id, category)
         relationship_id, client_id, trainer_id, category, version, state, changed_at, id as grant_version_id
  from public.consent_grant_versions
  order by relationship_id, category, version desc;

-- C-CO-07 / C-CO-12. `client_label` is the issuer's private label (D-318): the invitation row is readable by its issuer
-- only, so the client side reads null.
create view public.consent_my_connections with (security_invoker = true) as
  select r.id as relationship_id, r.client_id, r.trainer_id, r.accepted_at,
         case when r.client_id = auth.uid() then 'client' else 'trainer' end as my_position,
         cp.display_name as client_display_name, cp.email as client_email,
         tp.display_name as trainer_display_name, tp.email as trainer_email,
         i.label as client_label,
         w.state as workouts_state, w.version as workouts_version,
         n.state as nutrition_state, n.version as nutrition_version
  from public.consent_relationships r
  join public.consent_counterpart_profiles cp on cp.id = r.client_id
  join public.consent_counterpart_profiles tp on tp.id = r.trainer_id
  join public.consent_current_grants w on w.relationship_id = r.id and w.category = 'workouts'
  join public.consent_current_grants n on n.relationship_id = r.id and n.category = 'nutrition'
  left join public.consent_invitations i on i.id = r.invitation_id
  where r.state = 'accepted';

-- C-CO-06 (BR-043): the issuer's pending invitations; the table policy keeps them to the issuer. No validity column
-- until OPEN-305 (WP-053 adds it). `revision` is the base of reissue and cancel (D-431).
create view public.consent_pending_invitations with (security_invoker = true) as
  select id, label, issued_at, reissue_count, revision
  from public.consent_invitations
  where status = 'pending';

grant select on public.consent_counterpart_profiles, public.consent_current_grants, public.consent_my_connections,
  public.consent_pending_invitations to authenticated;

-- Secrets (D-410, D-441): a 32-byte token in base64url and a 10-character Crockford base32 code from 50 random bits.
create function private.invitation_secrets(out token text, out code text)
language plpgsql volatile set search_path = '' as $$
declare
  v_alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  v_bits bit(56) := ('x' || encode(extensions.gen_random_bytes(7), 'hex'))::bit(56);
begin
  token := rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
  code := '';
  for i in 0..9 loop
    code := code || substr(v_alphabet, substring(v_bits from i * 5 + 1 for 5)::int + 1, 1);
  end loop;
end $$;

-- C-CO-11 normalization, repeated on the server: spaces and dashes ignored, upper case, I and L read as 1, O as 0.
create function private.normalize_invitation_code(p_code text) returns text
language sql immutable set search_path = '' as $$
  select translate(upper(regexp_replace(coalesce(p_code, ''), '[[:space:]-]', '', 'g')), 'ILO', '110');
$$;

create function private.invitation_attempts_exceeded(p_actor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= 100 from public.consent_invitation_attempts
  where actor_id = p_actor and attempted_at > now() - interval '1 hour';               -- D-441
$$;

create function private.record_invitation_attempt(p_actor uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.consent_invitation_attempts (actor_id) values (p_actor);
$$;

-- The invitation a secret names: by the token when one is given, otherwise by the normalized code; null when none.
create function private.invitation_id_for(p_token text, p_code text) returns uuid
language sql stable security definer set search_path = '' as $$
  select i.id from public.consent_invitations i
  where case when coalesce(p_token, '') <> ''
             then i.token_hash = extensions.digest(p_token, 'sha256')
             else private.normalize_invitation_code(p_code) <> ''
                  and i.code_hash = extensions.digest(private.normalize_invitation_code(p_code), 'sha256') end;
$$;

-- C-CO-01 createInvitation (F-020 steps 1-2, D-318, D-319, D-410). The receipt keeps the withheld form, so
-- platform_operations never holds a secret; a replay answers `secretsWithheld` and the device reissues.
create function public.consent_create_invitation(p_operation_id uuid, p_label text)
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
  insert into public.consent_invitations (trainer_id, label, token_hash, code_hash)
  values (auth.uid(), v_label, extensions.digest(v_token, 'sha256'), extensions.digest(v_code, 'sha256'))
  returning id into v_id;
  perform private.record_event('invitation_issued',
    jsonb_build_object('actor_id', auth.uid(), 'trainer_id', auth.uid(), 'invitation_id', v_id));
  perform private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('invitationId', v_id, 'secretsWithheld', true)));
  return private.ok(jsonb_build_object('invitationId', v_id, 'token', v_token, 'code', v_code));
end $$;

-- C-CO-02 reissueInvitation (SM-1 rows 3 and 8, BR-026): the old row becomes `replaced`, a new pending row keeps the
-- label, `replaces_id` and reissue_count + 1.
create function public.consent_reissue_invitation(p_operation_id uuid, p_invitation_id uuid, p_base_revision integer)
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
  insert into public.consent_invitations (trainer_id, label, token_hash, code_hash, replaces_id, reissue_count)
  values (auth.uid(), inv.label, extensions.digest(v_token, 'sha256'), extensions.digest(v_code, 'sha256'), inv.id,
          inv.reissue_count + 1)
  returning id into v_id;
  perform private.record_event('invitation_reissued',
    jsonb_build_object('actor_id', auth.uid(), 'trainer_id', auth.uid(), 'invitation_id', v_id));
  perform private.op_finish(p_operation_id,
    private.ok(jsonb_build_object('invitationId', v_id, 'secretsWithheld', true)));
  return private.ok(jsonb_build_object('invitationId', v_id, 'token', v_token, 'code', v_code));
end $$;

-- C-CO-03 cancelInvitation (F-020 A3, F-067 A1): issuer only, pending only.
create function public.consent_cancel_invitation(p_operation_id uuid, p_invitation_id uuid, p_base_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; inv public.consent_invitations;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'consent_cancel_invitation',
    jsonb_build_object('invitation_id', p_invitation_id, 'base_revision', p_base_revision));
  if v_prior is not null then return v_prior; end if;

  if p_base_revision is null then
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
  update public.consent_invitations set status = 'cancelled', cancelled_at = now(), revision = revision + 1
   where id = inv.id;
  perform private.record_event('invitation_cancelled',
    jsonb_build_object('actor_id', auth.uid(), 'trainer_id', auth.uid(), 'invitation_id', inv.id));
  return private.op_finish(p_operation_id, private.ok(jsonb_build_object('invitationId', inv.id)));
end $$;

-- C-CO-04 previewInvitation (BR-026, AC-F020-02, AC-F020-03, AC-F020-07, AC-F013-04). A signed-in query: it changes
-- no consent state; it records `invitation_opened` (a signed-in foreground view, never a link preview) and, for an
-- unknown or ended secret, one failed attempt (D-441).
create function public.consent_preview_invitation(p_token text default null, p_code text default null)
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

-- C-CO-05 acceptInvitation (F-020 step 5, F-002 steps 1-2; BR-026, BR-027, D-319, D-320, D-321). The row is locked, so
-- exactly one acceptance wins; a retry with the same operation id answers the first result (T-092).
create function public.consent_accept_invitation(p_operation_id uuid, p_token text, p_code text,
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

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.consent_create_invitation(uuid, text) to authenticated;
grant execute on function public.consent_reissue_invitation(uuid, uuid, integer) to authenticated;
grant execute on function public.consent_cancel_invitation(uuid, uuid, integer) to authenticated;
grant execute on function public.consent_preview_invitation(text, text) to authenticated;
grant execute on function public.consent_accept_invitation(uuid, text, text, boolean, boolean) to authenticated;
