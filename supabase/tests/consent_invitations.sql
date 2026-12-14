-- Consent invitations (WP-050, WP-058, WP-051, WP-052): create, preview, accept, reissue, cancel, the pending list, the
-- connection views and the next read after a revocation. T-041, T-085, T-091, T-006, T-008, T-089, T-092, T-094 (the
-- predicate part), T-242, T-162, T-164, T-087, T-093, and expiry (T-088, T-163; WP-053, D-462: seven days). Synthetic
-- accounts only (FX-01, FX-02).
begin;
\ir _helpers.psql
select plan(81);

select tap.new_account('11111111-1111-4111-8111-111111111111', 'client@example.test');
select tap.new_account('22222222-2222-4222-8222-222222222222', 'alex@example.test');
select tap.new_account('33333333-3333-4333-8333-333333333333', 't2@example.test');
select tap.new_account('44444444-4444-4444-8444-444444444444', 'client2@example.test');
update public.identity_profiles set display_name = 'Alex' where id = '22222222-2222-4222-8222-222222222222';

\set c   '''11111111-1111-4111-8111-111111111111'''
\set t   '''22222222-2222-4222-8222-222222222222'''
\set t2  '''33333333-3333-4333-8333-333333333333'''
\set c2  '''44444444-4444-4444-8444-444444444444'''

create function tap.call(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql) -> 'value';
$$;
create function tap.create_inv(p_sub uuid, p_op uuid, p_label text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.consent_create_invitation(%L::uuid, %L)', p_op, p_label));
$$;
create function tap.preview(p_sub uuid, p_token text, p_code text default null) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.consent_preview_invitation(%L, %L)', p_token, p_code));
$$;
create function tap.accept(p_sub uuid, p_op uuid, p_token text, p_code text, p_w boolean, p_n boolean)
returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.consent_accept_invitation(%L::uuid, %L, %L, %L::boolean, %L::boolean)',
    p_op, p_token, p_code, p_w, p_n));
$$;
-- Counts are relative to the rows already on the stack: append-only events and earlier local runs (the e2e smoke)
-- leave rows behind on a shared local database.
create temp table base_events as select event_type, count(*) as n from public.measurement_events group by event_type;
create temp table base_rows as select (select count(*) from public.consent_relationships) as rels,
  (select count(*) from public.consent_grant_versions) as grants;
create function tap.events(p_type text) returns bigint language sql as $$
  select count(*) - coalesce((select n from base_events where event_type = p_type), 0)
  from public.measurement_events where event_type = p_type $$;
create function tap.rels() returns bigint language sql as
  $$ select count(*) - (select rels from base_rows) from public.consent_relationships $$;
create function tap.grants() returns bigint language sql as
  $$ select count(*) - (select grants from base_rows) from public.consent_grant_versions $$;

-- Invitation 1: trainer t for the client c.
create temp table inv1 as select tap.create_inv(:t, 'a0000000-0000-4000-8000-000000000001', '  Ana – luni/joi ') as r;
grant select on inv1 to authenticated;

select ok((select r #>> '{ok}' from inv1)::boolean, 'T-091 C-CO-01 the trainer creates an invitation');
select ok((select r #>> '{value,token}' from inv1) ~ '^[A-Za-z0-9_-]{43}$',
  'T-091 D-410 the token is 32 random bytes in base64url (43 characters)');
select ok((select r #>> '{value,code}' from inv1) ~ '^[0-9A-HJKMNP-TV-Z]{10}$',
  'T-091 D-441 the code is 10 Crockford base32 characters');
select is((select label from public.consent_invitations where id = (select (r #>> '{value,invitationId}')::uuid from inv1)),
  'Ana – luni/joi', 'T-091 the label is stored trimmed');
select ok(not exists (select 1 from public.consent_invitations i, inv1
                      where i.token_hash = convert_to(inv1.r #>> '{value,token}', 'UTF8')
                         or i.code_hash = convert_to(inv1.r #>> '{value,code}', 'UTF8')),
  'T-091 D-410 the stored values are hashes, never the secrets');
select is((select (result #>> '{value,secretsWithheld}')::boolean from public.platform_operations
           where operation_id = 'a0000000-0000-4000-8000-000000000001'), true,
  'T-091 D-410 the receipt keeps the withheld form, no secret');
select is(tap.create_inv(:t, 'a0000000-0000-4000-8000-000000000001', '  Ana – luni/joi ') #>> '{value,secretsWithheld}',
  'true', 'T-091 C-CO-01 a replayed create answers secretsWithheld and creates nothing new');
select is((select count(*) from public.consent_invitations where trainer_id = :t), 1::bigint,
  'T-091 one invitation for one operation id');
select is(tap.create_inv(:t, 'a0000000-0000-4000-8000-000000000002', '   ') #>> '{error,field}', 'label',
  'T-091 F-020 validation: an empty label is invalid');
select is(tap.as_role('authenticated', :t, $$ select count(*)::int from public.consent_invitations where token_hash is not null $$)
          ->> 'sqlstate', '42501', 'T-091 D-410 the hash columns are not readable by the issuer');
select is(tap.events('invitation_issued'), 1::bigint, 'T-091 F-013 one invitation_issued event');

-- T-041 / T-085: no anonymous reach; a preview changes nothing.
select is(tap.as_role('anon', null, format('select public.consent_preview_invitation(%L, null)',
            (select r #>> '{value,token}' from inv1))) ->> 'sqlstate', '42501',
  'T-041 a link preview without a signed-in account cannot reach the invitation (BR-026)');
select is(tap.events('invitation_opened'), 0::bigint, 'T-041 AC-F013-04 a preview request records no opened event');
select is(tap.events('invitation_accepted'), 0::bigint, 'T-041 AC-F013-04 and no accepted event');
select is(tap.preview(:c, (select r #>> '{value,token}' from inv1)) #>> '{value,trainerDisplayName}', 'Alex',
  'T-085 AC-F020-02 the signed-in preview shows the trainer name');
select is(tap.preview(:c, (select r #>> '{value,token}' from inv1)) #>> '{value,trainerEmail}', 'alex@example.test',
  'T-085 AC-F020-02 and the trainer account identifier');
select is(tap.preview(:c, null, lower(substr((select r #>> '{value,code}' from inv1), 1, 5)) || '-' ||
            substr((select r #>> '{value,code}' from inv1), 6)) #>> '{ok}', 'true',
  'T-085 C-CO-11 a typed code is found after normalization (case, dash)');
select is((select status from public.consent_invitations where trainer_id = :t), 'pending',
  'T-085 AC-F020-03 previews leave the invitation pending');
select is(tap.rels() + tap.grants(), 0::bigint, 'T-085 AC-F020-03 and no relationship or grant exists');
select is(tap.events('invitation_opened'), 3::bigint, 'T-041 F-013 each signed-in preview records invitation_opened');
select is(tap.preview(:t, (select r #>> '{value,token}' from inv1)) #>> '{error,kind}', 'own_invitation',
  'T-089 AC-F020-07 the trainer opening the own invitation is refused');
select is(tap.preview(:c, 'not-a-token') #>> '{error,kind}', 'invitation_invalid', 'T-091 an unknown token is invalid');
select is(tap.preview(:c, null, '   ') #>> '{error,kind}', 'invitation_invalid', 'T-091 an empty code is invalid');
select is(tap.preview(null, (select r #>> '{value,token}' from inv1)) #>> '{error,kind}', 'unauthenticated',
  'T-091 a preview needs a signed-in account');

-- T-089 / T-006 / T-092: acceptance.
select is(tap.accept(:t, 'a1000000-0000-4000-8000-000000000001', (select r #>> '{value,token}' from inv1), null, true, false)
          #>> '{error,kind}', 'own_invitation', 'T-089 AC-F020-07 the trainer cannot accept the own invitation');
select is(tap.accept(:c, 'a1000000-0000-4000-8000-000000000002', (select r #>> '{value,token}' from inv1), null, null, false)
          #>> '{error,field}', 'share', 'T-006 BR-027 a missing category choice is invalid, never defaulted');
select is(tap.rels(), 0::bigint, 'T-006 the refused acceptances stored nothing');
create temp table acc1 as select tap.accept(:c, 'a1000000-0000-4000-8000-000000000003',
  (select r #>> '{value,token}' from inv1), null, true, false) as r;
select is((select r #>> '{value,workouts}' from acc1), 'shared', 'T-006 AC-F002-01 workouts ticked: shared');
select is((select r #>> '{value,nutrition}' from acc1), 'not_shared', 'T-006 AC-F002-01 nutrition unticked: not shared');
select is((select count(*) from public.consent_grant_versions where client_id = :c and version = 1), 2::bigint,
  'T-006 F-002 one version 1 per category');
select is((select status from public.consent_invitations where id = (select (r #>> '{value,invitationId}')::uuid from inv1)),
  'accepted', 'T-006 the invitation is accepted');
select is((select accepted_by from public.consent_invitations where status = 'accepted' and trainer_id = :t), :c::uuid,
  'T-006 D-319 the accepting account is recorded');
select is(tap.accept(:c, 'a1000000-0000-4000-8000-000000000003', (select r #>> '{value,token}' from inv1), null, true, false),
  (select r from acc1), 'T-092 an accept retried with the same operation id answers the first result');
select is(tap.rels(), 1::bigint, 'T-092 and gives one relationship');
select is(tap.events('invitation_accepted'), 1::bigint, 'T-092 F-013 one invitation_accepted event');
select is(tap.events('grant_changed'), 2::bigint, 'T-006 F-013 one grant_changed event per category');
select is(tap.accept(:c2, 'a1000000-0000-4000-8000-000000000004', (select r #>> '{value,token}' from inv1), null, true, true)
          #>> '{error,kind}', 'invitation_invalid', 'T-091 BR-026 a used token is single-use');
select is(tap.preview(:c2, (select r #>> '{value,token}' from inv1)) #>> '{error,kind}', 'invitation_invalid',
  'T-091 BR-026 a used token no longer previews');

-- AC-F020-01 / AC-F020-04 at the predicate, and the connection views.
select is(tap.call(:t, format('select to_jsonb(private.can_read(auth.uid(), %L::uuid, ''workouts'', null))', :c)),
  'true', 'T-006 AC-F020-01 the trainer can read workouts after acceptance');
select is(tap.call(:t, format('select to_jsonb(private.can_read(auth.uid(), %L::uuid, ''nutrition'', null))', :c)),
  'false', 'T-006 AC-F020-04 the unticked category stays closed');
select is(tap.call(:c, $$ select to_jsonb(array_agg(my_position || ':' || coalesce(trainer_display_name, '') || ':' ||
            workouts_state || ':' || nutrition_state || ':' || coalesce(client_label, '-'))) from public.consent_my_connections $$),
  '["client:Alex:shared:not_shared:-"]', 'T-006 C-CO-07 the client lists the trainer; the private label is not readable');
select is(tap.call(:t, $$ select to_jsonb(array_agg(my_position || ':' || client_email || ':' || client_label))
                          from public.consent_my_connections $$),
  '["trainer:client@example.test:Ana – luni/joi"]', 'T-006 C-CO-07 the trainer lists the client with the private label');
select is(tap.call(:t2, $$ select to_jsonb(count(*)) from public.consent_my_connections $$), '0',
  'T-162 an unrelated trainer lists no connection');

-- T-008: a second invitation of the same trainer for the connected client.
create temp table inv2 as select tap.create_inv(:t, 'a0000000-0000-4000-8000-000000000003', 'Ana again') as r;
select is(tap.preview(:c, (select r #>> '{value,token}' from inv2)) #>> '{value,alreadyConnected}', 'true',
  'T-008 the preview says the pair is already connected');
select is(tap.accept(:c, 'a1000000-0000-4000-8000-000000000005', (select r #>> '{value,token}' from inv2), null, true, true)
          #>> '{error,kind}', 'already_connected', 'T-008 AC-F002-03 a second acceptance for the pair is refused');
select is(tap.rels(), 1::bigint, 'T-008 the existing relationship is unchanged (one row)');
select is((select state from public.consent_current_grants where client_id = :c and category = 'nutrition'),
  'not_shared', 'T-008 and its grants are unchanged');

-- T-162 / T-164: the pending list is the issuer's own, accepted ones absent.
create temp table inv3 as select tap.create_inv(:t2, 'a0000000-0000-4000-8000-000000000004', 'Other trainer client') as r;
select is(tap.call(:t, $$ select to_jsonb(array_agg(label order by label)) from public.consent_pending_invitations $$),
  '["Ana again"]', 'T-164 AC-F067-03 the accepted invitation is absent; T-162 only T''s own pending one is listed');
select is(tap.call(:t2, $$ select to_jsonb(array_agg(label)) from public.consent_pending_invitations $$),
  '["Other trainer client"]', 'T-162 AC-F067-01 T2 lists only T2''s invitation');
select is(tap.call(:c, $$ select to_jsonb(count(*)) from public.consent_invitations $$), '0',
  'T-162 BR-043 a client reads no invitation row');

-- T-087: reissue invalidates the old token and keeps the label.
create temp table re1 as select tap.call(:t, format(
  'select public.consent_reissue_invitation(%L::uuid, %L::uuid, 1)', 'a2000000-0000-4000-8000-000000000001',
  (select r #>> '{value,invitationId}' from inv3))) as r;
select is((select r #>> '{error,kind}' from re1), 'not_found', 'T-087 BR-043 only the issuer can reissue');
create temp table re2 as select tap.call(:t2, format(
  'select public.consent_reissue_invitation(%L::uuid, %L::uuid, 1)', 'a2000000-0000-4000-8000-000000000002',
  (select r #>> '{value,invitationId}' from inv3))) as r;
select ok((select r #>> '{value,token}' from re2) is not null, 'T-087 C-CO-02 the issuer reissues: a new token');
select is(tap.preview(:c2, (select r #>> '{value,token}' from inv3)) #>> '{error,kind}', 'invitation_invalid',
  'T-087 AC-F020-05 the old link is no longer valid');
select is(tap.preview(:c2, null, (select r #>> '{value,code}' from inv3)) #>> '{error,kind}', 'invitation_invalid',
  'T-087 AC-F020-05 the old code is no longer valid');
select is(tap.preview(:c2, (select r #>> '{value,token}' from re2)) #>> '{ok}', 'true', 'T-087 the new link is valid');
select is(tap.call(:t2, $$ select to_jsonb(array_agg(label || ':' || reissue_count)) from public.consent_pending_invitations $$),
  '["Other trainer client:1"]', 'T-087 F-067 the pending list shows the new row with its reissue count');
select is(tap.call(:t2, format('select public.consent_reissue_invitation(%L::uuid, %L::uuid, 1)',
            'a2000000-0000-4000-8000-000000000003', (select r #>> '{value,invitationId}' from inv3))) #>> '{error,code}',
  'not_pending', 'T-087 the replaced row cannot be reissued again');
select is(tap.call(:t2, format('select public.consent_cancel_invitation(%L::uuid, %L::uuid, 7)',
            'a2000000-0000-4000-8000-000000000004', (select r #>> '{value,invitationId}' from re2))) #>> '{error,kind}',
  'stale_revision', 'T-093 a stale base revision answers stale_revision');
select is(tap.call(:t2, format('select public.consent_cancel_invitation(%L::uuid, %L::uuid, null)',
            'a2000000-0000-4000-8000-000000000005', (select r #>> '{value,invitationId}' from re2))) #>> '{error,field}',
  'baseRevision', 'T-093 D-431 a missing base revision is invalid');

-- T-093: a cancelled invitation's token is invalid.
select is(tap.call(:t2, format('select public.consent_cancel_invitation(%L::uuid, %L::uuid, 1)',
            'a2000000-0000-4000-8000-000000000006', (select r #>> '{value,invitationId}' from re2))) #>> '{ok}',
  'true', 'T-093 C-CO-03 the issuer cancels');
select is(tap.preview(:c2, (select r #>> '{value,token}' from re2)) #>> '{error,kind}', 'invitation_invalid',
  'T-093 BR-026 the cancelled token is invalid');
select is(tap.call(:t2, $$ select to_jsonb(count(*)) from public.consent_pending_invitations $$), '0',
  'T-093 the cancelled invitation leaves the pending list');
select is(tap.events('invitation_reissued') + tap.events('invitation_cancelled'), 2::bigint,
  'T-093 F-013 reissue and cancel are recorded');

-- T-094 (predicate part) and T-242: revocation takes effect at the next read; grants are the client's alone.
select is(tap.call(:t, format('select public.consent_change_grant(%L::uuid, %L::uuid, ''workouts'', ''not_shared'', 1)',
            'a3000000-0000-4000-8000-000000000001', (select r #>> '{value,relationshipId}' from acc1))) #>> '{error,kind}',
  'denied', 'T-094 AC-F002-04 the trainer cannot write a grant');
select is(tap.call(:c, format('select public.consent_change_grant(%L::uuid, %L::uuid, ''workouts'', ''not_shared'', 1)',
            'a3000000-0000-4000-8000-000000000002', (select r #>> '{value,relationshipId}' from acc1))) #>> '{value,version}',
  '2', 'T-094 the client revokes workouts: version 2');
select is(tap.call(:t, format('select to_jsonb(private.can_read(auth.uid(), %L::uuid, ''workouts'', null))', :c)),
  'false', 'T-094 AC-F021-01 BR-024 the next workout read after the confirmed revocation is denied');
select is(tap.call(:c, format('select public.consent_change_grant(%L::uuid, %L::uuid, ''workouts'', ''not_shared'', 2)',
            'a3000000-0000-4000-8000-000000000003', (select r #>> '{value,relationshipId}' from acc1))) #>> '{value,version}',
  '2', 'T-242 TV-038 a same-state change answers ok with the current version and stores nothing');
select is(tap.call(:c, $$ select to_jsonb(array_agg(category || ':' || version || ':' || state order by category, version))
                          from public.consent_grant_versions $$),
  '["nutrition:1:not_shared", "workouts:1:shared", "workouts:2:not_shared"]',
  'T-094 AC-F002-02 the client reads the full grant history');

-- T-088 / T-163 (WP-053, D-462, AC-F020-06, AC-F067-02): invitations last seven days; an expired one stays pending, is
-- labelled expired, answers invitation_expired to preview and accept without counting a failed attempt, and can be
-- reissued. The test moves `expires_at` as the table owner (the clock is the transaction time, M-clock).
create temp table inv4 as select tap.create_inv(:t, 'a4000000-0000-4000-8000-000000000001', 'Expiry A') as r;
create temp table inv4_attempts as select count(*) as n from public.consent_invitation_attempts where actor_id = :c2;
select ok((select expires_at = now() + interval '7 days' from public.consent_invitations
           where id = (select (r #>> '{value,invitationId}')::uuid from inv4)),
  'T-088 D-462 a created invitation expires seven days after it is issued');
select is(tap.call(:t, $$ select to_jsonb(validity) from public.consent_pending_invitations where label = 'Expiry A' $$),
  '"valid"', 'T-163 AC-F067-02 an unexpired pending invitation is labelled valid');
select is(tap.preview(:c2, (select r #>> '{value,token}' from inv4)) #>> '{ok}', 'true',
  'T-088 an invitation before its expiry previews');
update public.consent_invitations set expires_at = now() - interval '1 second'
 where id = (select (r #>> '{value,invitationId}')::uuid from inv4);
select is(tap.call(:t, $$ select to_jsonb(validity) from public.consent_pending_invitations where label = 'Expiry A' $$),
  '"expired"', 'T-163 AC-F067-02 BR-043 an expired invitation stays in the pending list, labelled expired');
select is(tap.preview(:c2, (select r #>> '{value,token}' from inv4)) #>> '{error,kind}', 'invitation_expired',
  'T-088 AC-F020-06 an expired invitation previews as expired');
select is(tap.accept(:c2, 'a4000000-0000-4000-8000-000000000002', (select r #>> '{value,token}' from inv4), null, true, true)
          #>> '{error,kind}', 'invitation_expired', 'T-088 an expired invitation cannot be accepted');
select is((select count(*) from public.consent_invitation_attempts where actor_id = :c2), (select n from inv4_attempts),
  'T-088 D-441 an expired answer is not counted as a failed attempt (the secret was right)');
create temp table re4 as select tap.call(:t, format(
  'select public.consent_reissue_invitation(%L::uuid, %L::uuid, 1)', 'a4000000-0000-4000-8000-000000000003',
  (select r #>> '{value,invitationId}' from inv4))) as r;
select is((select r #>> '{ok}' from re4), 'true', 'T-088 AC-F020-06 the issuer reissues an expired invitation');
select ok((select expires_at = now() + interval '7 days' from public.consent_invitations
           where id = (select (r #>> '{value,invitationId}')::uuid from re4)),
  'T-088 D-462 a reissue starts a new seven-day period');
select is(tap.preview(:c2, (select r #>> '{value,token}' from inv4)) #>> '{error,kind}', 'invitation_invalid',
  'T-088 the expired link stays dead after the reissue (replaced)');
select is(tap.preview(:c2, (select r #>> '{value,token}' from re4)) #>> '{ok}', 'true', 'T-088 the new link is valid');
update public.consent_invitations set expires_at = null
 where id = (select (r #>> '{value,invitationId}')::uuid from re4);
select is(tap.call(:t, $$ select to_jsonb(validity) from public.consent_pending_invitations where label = 'Expiry A' $$),
  '"valid"', 'T-163 an invitation issued before expiry existed (null expires_at) never expires and is labelled valid');

-- T-091 D-441: failed attempts per account are capped at 100 per hour.
insert into public.consent_invitation_attempts (actor_id) select :c2 from generate_series(1, 100);
select is(tap.preview(:c2, (select r #>> '{value,token}' from inv2)) #>> '{error,kind}', 'rate_limited',
  'T-091 D-441 after 100 failed attempts in an hour, even a valid secret is refused');

select * from finish();
rollback;
