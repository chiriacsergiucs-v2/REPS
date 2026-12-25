-- Account deletion (WP-083; F-001, ADR-021, LEG-06, LEG-08; data-model.md §6.5, D-434, D-435, D-413): T-227 (deletion
-- under a frozen pilot frame, sql-checks.sql C7: a connected client, a connected trainer and a client with a pending
-- invitation) and T-189 (after deletion no row of any public table names the account, except the pilot events, which
-- keep ids only). The operator runs private.delete_account (docs/runbooks/account-deletion.md); no API role can.
-- Synthetic accounts only (FX-01, FX-02, FX-04; D-601).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(38);

-- Every public row that names an account under an identity column (the columns private.export_account reads), by
-- table; the catalog is read, so a table added later is checked too.
create function tap.rows_naming(p_account uuid) returns table (rel text, n bigint) language plpgsql as $$
declare r record;
begin
  for r in
    select c.relname, string_agg(format('t.%I = $1', a.attname), ' or ') as cond
      from pg_class c
      join pg_namespace ns on ns.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
     where ns.nspname = 'public' and c.relkind in ('r', 'p') and a.atttypid = 'uuid'::regtype
       and (a.attname in ('client_id', 'trainer_id', 'actor_id', 'account_id', 'changed_by', 'set_by', 'accepted_by',
                            'updated_by', 'granted_by')
            or (c.relname = 'identity_profiles' and a.attname = 'id'))
     group by c.relname
  loop
    rel := r.relname;
    execute format('select count(*) from public.%I t where %s', r.relname, r.cond) into n using p_account;
    if n > 0 then return next; end if;
  end loop;
end $$;
create function tap.del(p_account uuid) returns jsonb language sql as $$ select private.delete_account(p_account) $$;
-- Receipts of other actors whose stored result names the account, one of its sessions or a relationship in which it
-- is the client (D-435).
create function tap.receipts_about(p_account uuid) returns bigint language sql as $$
  select count(*) from public.platform_operations o
   where o.actor_id <> p_account and o.result is not null
     and exists (select 1 from (select p_account as id
                   union all select s.id from public.strength_sessions s where s.client_id = p_account
                   union all select r.id from public.consent_relationships r where r.client_id = p_account) mine
                 where strpos(o.result::text, mine.id::text) > 0) $$;

-- Setup through the real commands, so the receipts carry the contract's result shapes: the trainer T publishes a note
-- on C4's session (`sessionId`), pins a cue for C4 (`relationshipId`) and sets C4 a goal (`clientId`); C4 comments on
-- its own session and saves its own goal; T also publishes a note on C2's session, which must survive C4's deletion.
select tap.publish(:t, '7ede0000-0000-4000-8000-000000000001', tap.s('c4', 8), 1, 'Nota pentru C4');
select tap.publish(:t, '7ede0000-0000-4000-8000-000000000002', tap.s('c2', 8), 1, 'Nota pentru C2');
select tap.call(:t, format('select public.coaching_save_prep_note(%L::uuid, %L::uuid, 0, %L)',
  '7ede0000-0000-4000-8000-000000000003', :r4, 'Cue C4'));
select tap.call(:t, format('select public.food_set_trainer_goal(%L::uuid, %L::uuid, %L::jsonb)',
  '7ede0000-0000-4000-8000-000000000004', :c4, '{"energy":{"value":"2200","unit":"kcal"},"effectiveFrom":"2026-12-08"}'));
select tap.call(:c4, format('select public.coaching_add_comment(%L::uuid, %L::uuid, %L)',
  '7ede0000-0000-4000-8000-000000000005', tap.s('c4', 8), 'Comentariu C4'));
select tap.call(:c4, format('select public.food_save_goal(%L::uuid, %L::jsonb)',
  '7ede0000-0000-4000-8000-000000000006', '{"energy":{"value":"1900","unit":"kcal"},"effectiveFrom":"2026-12-01"}'));
-- A pending invitation from T2, never accepted: it is T2's and stays when C1 is deleted.
insert into public.consent_invitations (id, trainer_id, label, token_hash, code_hash)
  values ('7e1e0000-0000-4000-8000-0000000000f1', :t2, 'P', extensions.digest('7e-token-p', 'sha256'),
          extensions.digest('7e-code-p', 'sha256'));
-- The frozen pilot frame: C4 and C1 clients, T trainer, the pair T-C4 (measurement_pilot, freezePilot C-ME-03).
select ok(private.measurement_freeze_pilot('2026-12-01', 'Europe/Bucharest',
  jsonb_build_array(jsonb_build_object('accountId', :c4, 'role', 'client'),
                    jsonb_build_object('accountId', :c1, 'role', 'client'),
                    jsonb_build_object('accountId', :t, 'role', 'trainer')),
  jsonb_build_array(jsonb_build_object('trainerId', :t, 'clientId', :c4)))->>'ok' = 'true',
  'T-227 setup: the pilot frame is frozen with C4, C1 and T');
select ok(tap.receipts_about(:c4) >= 3, 'T-227 setup: the trainer''s note, cue and goal receipts hold C4''s data');
select ok((select count(*) from tap.rows_naming(:c4)) >= 10, 'T-189 setup: C4 has rows in at least ten tables');
create temp table c4_events as
  select count(*) as n from public.measurement_events where :c4 in (actor_id, client_id);
select ok((select n from c4_events) >= 1, 'T-227 setup: pilot events name C4');

-- Operator only (D-436): no API role runs the deletion.
select is(tap.as_role('authenticated', :c4, format('select private.delete_account(%L::uuid)', :c4))->>'sqlstate',
  '42501', 'T-189 a signed-in account cannot run delete_account, even for itself');
select is(tap.as_role('anon', null, format('select private.delete_account(%L::uuid)', :c4))->>'sqlstate', '42501',
  'T-189 the anonymous role cannot run delete_account');
select is(tap.del('7e000000-0000-4000-8000-0000000000ff') #>> '{error,kind}', 'not_found',
  'T-189 an unknown account is not_found and nothing is deleted');
select is(tap.del(null) #>> '{error,kind}', 'not_found', 'T-189 a null account is not_found');

-- T-227 (C7b): the connected client C4 is deleted under the frozen frame.
select is(tap.del(:c4) ->> 'ok', 'true', 'T-227 the connected client is deleted under a frozen pilot frame');
select is(tap.receipts_about(:c4), 0::bigint, 'T-227 D-435 no receipt of another actor holds C4''s data');
select is((select count(*) from public.platform_operations where operation_id = '7ede0000-0000-4000-8000-000000000002'),
  1::bigint, 'T-227 the trainer''s receipt about another client is kept');
select is((select count(*) from public.platform_operations where operation_id in (
    '7ede0000-0000-4000-8000-000000000005', '7ede0000-0000-4000-8000-000000000006')), 0::bigint,
  'T-227 C4''s own receipts are deleted');
select is((select jsonb_build_object('status', status, 'accepted', accepted_at is not null, 'by', accepted_by,
    'rel', relationship_id) from public.consent_invitations where id = '7e1e0000-0000-4000-8000-0000000000c4'),
  '{"status":"accepted","accepted":true,"by":null,"rel":null}'::jsonb,
  'T-227 the accepted invitation keeps accepted and accepted_at with nulled links');
select is_empty(format($q$ select 1 from public.consent_relationships where client_id = %L $q$, :c4),
  'T-227 C4''s relationship and grants are gone');
select is((select count(*) from public.coaching_session_notes where session_id in (tap.s('c4', 7), tap.s('c4', 8))),
  0::bigint, 'T-227 notes on C4''s sessions are gone');
select is((select count(*) from public.coaching_session_notes where session_id = tap.s('c2', 8)), 1::bigint,
  'T-227 the note on another client''s session is kept');
select is((select count(*) from public.coaching_preparation_notes where relationship_id = :r4), 0::bigint,
  'T-227 the cue for C4 is gone');
select is((select count(*) from public.food_goals where client_id = :c4), 0::bigint,
  'T-227 C4''s own goal and the trainer''s goal for C4 are gone');
select is_empty(format($q$ select 1 from public.measurement_pilot_roster where account_id = %L
                          union all select 1 from public.measurement_pilot_pairings where client_id = %L $q$, :c4, :c4),
  'T-227 RV2-004 C4''s roster and pairing rows leave with the account');
select is((select count(*) from public.measurement_pilot_roster), 2::bigint,
  'T-227 the rest of the frame is unchanged (C1 and T)');
select isnt((select frozen_at from public.measurement_pilot_settings), null, 'T-227 the frame stays frozen');
select ok((select count(*) from public.measurement_events where :c4 in (actor_id, client_id))
          >= (select n from c4_events), 'T-227 D-413 pilot events are not rewritten: they keep C4''s ids');
select is((select count(*) from public.measurement_events where event_type = 'account_deleted' and actor_id = :c4),
  1::bigint, 'T-227 an account_deleted event with the id only');

-- T-189: nothing in a public table names C4 any more, except the pilot events (ids only, BR-044; OPEN-314).
select is_empty(format($q$ select rel from tap.rows_naming(%L) where rel <> 'measurement_events' $q$, :c4),
  'T-189 LEG-08 no public row names the deleted client except pilot events');
select is((select count(*) from auth.users where id = :c4), 0::bigint, 'T-189 the auth user is gone');
select is_empty(format($q$ select 1 from public.platform_operations where strpos(result::text, %L) > 0 $q$, :c4),
  'T-189 D-435 no stored result in any receipt names the deleted client');

-- T-227 (C7c): the connected trainer T is deleted; the clients' own journals stay.
select is(tap.del(:t) ->> 'ok', 'true', 'T-227 the connected trainer is deleted under a frozen pilot frame');
select is_empty(format($q$ select rel from tap.rows_naming(%L) where rel <> 'measurement_events' $q$, :t),
  'T-189 LEG-08 no public row names the deleted trainer except pilot events');
select is((select count(*) from public.consent_relationships where client_id in (:c2, :c3)), 0::bigint,
  'T-227 the trainer''s relationships are gone');
select is((select count(*) from public.strength_sessions where client_id in (:c2, :c3)), 4::bigint,
  'T-227 the clients'' sessions stay when their trainer is deleted');
select is((select count(*) from public.food_entries where client_id in (:c2, :c3)), 4::bigint,
  'T-227 the clients'' food entries stay when their trainer is deleted');

-- T-227: a client with a pending invitation (C1; its inviter T is gone) is deleted; T2's pending invitation stays.
select is(tap.del(:c1) ->> 'ok', 'true', 'T-227 a client with a pending invitation is deleted');
select is_empty(format($q$ select 1 from public.measurement_pilot_roster $q$),
  'T-227 no roster row of a deleted account remains');
select is((select count(*) from public.consent_invitations where trainer_id = :t2 and status = 'pending'), 1::bigint,
  'T-227 another trainer''s pending invitation is kept');
select is_empty(format($q$ select rel from tap.rows_naming(%L) where rel <> 'measurement_events' $q$, :c1),
  'T-189 LEG-08 no public row names the deleted client with a pending invitation except pilot events');

-- Task 906: a withdrawn health consent does not stop the deletion of an account that still has its journal.
select is(tap.as_role('authenticated', :c2, format('select public.identity_withdraw_health_consent(%L::uuid)',
  '7ede0000-0000-4000-8000-000000000007')) #>> '{value,ok}', 'true', 'T-189 setup: C2 withdraws the health consent');
select is(tap.del(:c2) ->> 'ok', 'true', 'T-189 an account with a withdrawn consent is deleted');
select is_empty(format($q$ select rel from tap.rows_naming(%L) where rel <> 'measurement_events' $q$, :c2),
  'T-189 LEG-08 no public row names it except pilot events');

select * from finish();
rollback;
