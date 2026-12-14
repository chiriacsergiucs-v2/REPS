-- Authorization completeness sweep (WP-070, RV4-004, D-602; ADR-009, QG-13): the cross-domain cases that need every
-- trainer read path in place. T-003 (cross-account read denial, AC-F001-03), T-014 (trainer write denial, AC-F003-03),
-- T-015 (no trainer aggregates, AC-F003-04), T-016 (unconnected client and pair-id tampering, AC-F003-05, TH-043) and
-- T-224 (a self-registered account acting as trainer, the four states of TV-026). The four-state rows of T-010 for the
-- workout list, session, nutrition day, note publication and comments are in authorization_four_states.sql.
-- Synthetic accounts and pairs only (FX-01, FX-02, FX-04, FX-07).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(50);

-- Every relation in public as one count, read by the signed-in account; 42501 (no grant) counts as nothing readable.
create function tap.readable(p_sub uuid, p_rel text, p_where text) returns bigint language sql as $$
  select coalesce((tap.as_role('authenticated', p_sub, format('select count(*) from public.%I r where %s', p_rel, p_where))
                   ->> 'value')::bigint, 0) $$;
create function tap.comments(p_sub uuid, p_session uuid) returns bigint language sql as $$
  select (tap.call(p_sub, format('select count(*) from public.coaching_session_comments where session_id = %L::uuid',
    p_session)))::text::bigint;
$$;
create view tap.client_relations as
  select c.relname from pg_class c join pg_attribute a on a.attrelid = c.oid
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v') and a.attname = 'client_id'
    and not a.attisdropped;
create view tap.all_relations as
  select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v');

-- ===== T-003 / AC-F001-03 (BR-047, BR-023, TH-004): account A (C2) and account B (C3) share nothing with each other.
-- FX-07 log markers in B's journal: a food name and an exercise name that must never reach A.
insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
  whole_portion_confirmed, energy_value, journal_date, entry_zone, created_operation_id) values
  (:c3, 'energy_only', tap.marker(31), 120, 'kcal', 'whole_portion', true, 120, '2026-12-09', 'Europe/Bucharest',
   gen_random_uuid());
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('7e0e0000-0000-4000-8000-0000000000f3', :c3, tap.marker(32), lower(tap.marker(32)));

select ok((select count(*) from tap.client_relations) >= 8, 'T-003 the sweep covers every relation with a client column');
select is_empty(format($$ select relname from tap.client_relations
                          where tap.readable(%L::uuid, relname, format('r.client_id = %%L::uuid', %L)) > 0 $$, :c2, :c3),
  'T-003 AC-F001-03 account A reads no row owned by account B in any table or view');
select is_empty(format($$ select relname from tap.all_relations
                          where tap.readable(%L::uuid, relname, format('r::text like %%L', '%%' || tap.marker(31) || '%%')) > 0
                             or tap.readable(%L::uuid, relname, format('r::text like %%L', '%%' || tap.marker(32) || '%%')) > 0 $$,
                       :c2, :c2),
  'T-003 FX-07 neither of B''s marked values is readable by A in any relation');
select is(tap.readable(:c3, 'food_entries', format('r.food_name = %L', tap.marker(31))), 1::bigint,
  'T-003 control: B reads her own marked entry');
select is(tap.call(:c2, format('select public.strength_get_session(%L::uuid)', tap.s('c3', 8))), 'null',
  'T-003 the own-session read returns nothing for B''s session id');
select is(tap.call(:c2, format('select public.strength_get_client_session(%L::uuid)', tap.s('c3', 8))), 'null',
  'T-003 the trainer-session read returns nothing to A for B''s session id');
select is(tap.food(:c2, :c3), '[]', 'T-003 the client-day read returns nothing to A for B');
select is(tap.call(:c2, format('select count(*) from public.identity_profiles where id = %L::uuid', :c3)), '0',
  'T-003 A cannot read B''s profile');
select is(tap.call(:c2, 'select public.strength_resume_set(''7e0e0000-0000-4000-8000-0000000000f3''::uuid)'), 'null',
  'T-003 the prefill read returns nothing for B''s exercise');

-- ===== T-014 / AC-F003-03 (BR-046, TH-008): the trainer of C4 (workouts and nutrition shared) cannot change her data.
create temp table sets_before as
  select id, load_value, reps, position, exercise_id from public.strength_sets where client_id = :c4;
create temp table sessions_before as
  select id, revision, deleted_at, session_date from public.strength_sessions where client_id = :c4;
create temp table food_before as
  select id, revision, deleted_at, energy_value from public.food_entries where client_id = :c4;

select is(tap.call(:t, format('select public.strength_revise_session(gen_random_uuid(), %L::uuid, 1, %L::jsonb)',
            tap.s('c4', 8), '{"sessionDate": "2026-12-08", "sets": []}')) #>> '{error,kind}', 'not_found',
  'T-014 a trainer revision of the client''s session is denied');
select is(tap.call(:t, format('select public.strength_set_session_deleted(gen_random_uuid(), %L::uuid, 1, true)',
            tap.s('c4', 8))) #>> '{error,kind}', 'not_found', 'T-014 a trainer delete of the client''s session is denied');
select is(tap.call(:t, format('select public.food_set_entry_deleted(gen_random_uuid(), %L::uuid, 1, true)',
            (select id from food_before limit 1))) #>> '{error,kind}', 'not_found',
  'T-014 a trainer delete of the client''s food entry is denied');
select is(tap.call(:t, format('select public.food_revise_entry(gen_random_uuid(), %L::uuid, 1, %L::jsonb)',
            (select id from food_before limit 1), '{"route": "energy_only", "foodName": "X", "labelEnergyValue": "1",
             "energyUnit": "kcal", "basis": "whole_portion", "wholePortionConfirmed": true,
             "journalDate": "2026-12-08", "entryZone": "Europe/Bucharest"}')) #>> '{error,kind}', 'not_found',
  'T-014 a trainer revision of the client''s food entry is denied');
select is(tap.as_role('authenticated', :t, format('update public.strength_sets set reps = 1 where client_id = %L::uuid', :c4))
          ->> 'sqlstate', '42501', 'T-014 a direct update of the client''s sets is refused');
select is(tap.as_role('authenticated', :t, format('delete from public.strength_sets where client_id = %L::uuid', :c4))
          ->> 'sqlstate', '42501', 'T-014 a direct delete of the client''s sets is refused');
select is_empty($$ select id, load_value, reps, position, exercise_id from sets_before
                   except select id, load_value, reps, position, exercise_id from public.strength_sets $$,
  'T-014 AC-F003-03 every set of the client is unchanged');
select is_empty($$ select id, revision, deleted_at, session_date from sessions_before
                   except select id, revision, deleted_at, session_date from public.strength_sessions $$,
  'T-014 every session of the client is unchanged');
select is_empty($$ select id, revision, deleted_at, energy_value from food_before
                   except select id, revision, deleted_at, energy_value from public.food_entries $$,
  'T-014 every food entry of the client is unchanged');

-- ===== T-015 / AC-F003-04 (BR-025, TH-011): no trainer-facing response carries a total, an average or a count.
create function tap.keys(p jsonb) returns setof text language sql immutable as $$
  select jsonb_path_query(p, 'strict $.** ? (@.type() == "object").keyvalue().key') #>> '{}' $$;
create temp table trainer_answers as
  select 'strength_list_client_sessions' as source, tap.list(:t, :c4) as answer
  union all select 'strength_get_client_session', tap.get(:t, tap.s('c4', 8))
  union all select 'food_get_client_day', tap.food(:t, :c4)
  union all select 'consent_my_connections', tap.call(:t, 'select jsonb_agg(to_jsonb(c)) from public.consent_my_connections c')
  union all select 'coaching_session_notes_view',
    tap.call(:t, 'select coalesce(jsonb_agg(to_jsonb(n)), ''[]'') from public.coaching_session_notes_view n')
  union all select 'coaching_session_comments',
    tap.call(:t, 'select coalesce(jsonb_agg(to_jsonb(c)), ''[]'') from public.coaching_session_comments c');
select ok((select bool_and(answer is not null and jsonb_typeof(answer) in ('array', 'object')) from trainer_answers),
  'T-015 every trainer-facing read answered');
select ok((select count(*) from trainer_answers, tap.keys(answer) k) > 20,
  'T-015 the answers hold fields to inspect (the check is not vacuous)');
select is_empty($$ select source || '.' || k from trainer_answers, tap.keys(answer) k
                   where k ~* '(total|sum|avg|average|mean|count|tally|volume)' $$,
  'T-015 AC-F003-04 no trainer-facing field is a total, average or count over client entries');
select is(tap.call(:t, 'select count(*) from public.food_day_totals'), '0',
  'T-015 the day totals view gives the trainer nothing');
select is(tap.call(:t, 'select count(*) from public.strength_calendar_days'), '0',
  'T-015 the calendar counts give the trainer nothing');

-- ===== T-016 / AC-F003-05 (TH-043, TH-004): trainer T2 is connected to C1 only, with both categories shared.
insert into public.consent_invitations (id, trainer_id, label, token_hash, code_hash, status, accepted_at)
  values ('7e1e0000-0000-4000-8000-0000000000f1', :t2, 'Client f1', extensions.digest('7e-token-f1', 'sha256'),
          extensions.digest('7e-code-f1', 'sha256'), 'accepted', now());
insert into public.consent_relationships (id, client_id, trainer_id, invitation_id)
  values ('7e7e0000-0000-4000-8000-0000000000f1', :c1, :t2, '7e1e0000-0000-4000-8000-0000000000f1');
insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state,
  changed_by, operation_id)
select '7e7e0000-0000-4000-8000-0000000000f1', :c1, :t2, c, 1, 'shared', :c1, gen_random_uuid()
from unnest(array['workouts', 'nutrition']) c;

select is(jsonb_array_length(tap.list(:t2, :c1)), 2, 'T-016 control: T2 reads client A''s sessions');
select is(tap.list(:t2, :c2), '[]', 'T-016 AC-F003-05 T2 reads no session of client B');
select is(tap.get(:t2, tap.s('c2', 8)), 'null', 'T-016 T2 reads no session of B by id');
select is(tap.food(:t2, :c3), '[]', 'T-016 T2 reads no food entry of B');
select is(tap.comments(:t2, tap.s('c2', 8)), 0::bigint, 'T-016 T2 reads no comment of B');
select is(tap.publish(:t2, '7e0f0000-0000-4000-8000-0000000000f1', tap.s('c2', 8), 1, 'Bine') #>> '{error,kind}',
  'denied', 'T-016 a note on B''s session is denied');
-- TH-043: pair ids of another pair passed as parameters.
select is(tap.call(:t2, format('select public.coaching_save_prep_note(gen_random_uuid(), %L::uuid, 0, %L)', :r2, 'Plan'))
          #>> '{error,kind}', 'denied', 'T-016 TH-043 a preparation note on another trainer''s pair id is denied');
select is(tap.call(:t2, format('select public.coaching_set_prep_note_hidden(gen_random_uuid(), %L::uuid, 0, true)', :r2))
          #>> '{ok}', 'false', 'T-016 TH-043 hiding a note on another pair id is refused');
select is(tap.call(:t2, format('select public.consent_change_grant(gen_random_uuid(), %L::uuid, ''workouts'', ''shared'', 1)',
            '7e7e0000-0000-4000-8000-0000000000f1')) #>> '{ok}', 'false',
  'T-016 the trainer cannot change a grant of its own pair (only the client can)');
select is(tap.call(:t2, format('select count(*) from public.consent_my_connections where relationship_id = %L::uuid', :r2)),
  '0', 'T-016 T2 cannot read another pair''s connection by its id');
select is(tap.call(:t2, format('select count(*) from public.coaching_preparation_notes where relationship_id = %L::uuid', :r2)),
  '0', 'T-016 T2 cannot read another pair''s preparation note by its id');
select is(tap.call(:t2, format('select public.coaching_save_prep_note(gen_random_uuid(), %L::uuid, 0, %L)',
            '7e7e0000-0000-4000-8000-0000000000f1', 'Plan')) #>> '{ok}', 'true',
  'T-016 control: a preparation note on T2''s own pair is saved');

-- G-091, D-460: the predicate answers an account only about itself. C2 asks about the pair T-C4 (workouts and nutrition
-- shared): the answer is false (it was true before D-460); T asks about its own pair and still gets true.
select is(tap.as_role('authenticated', :c2, format('select to_jsonb(private.can_read(%L::uuid, %L::uuid, ''workouts'', null))',
            :t, :c4)), '{"value": false}', 'T-016 G-091 an account cannot learn another pairing: C2 asking about T and C4 gets false');
select is(tap.as_role('authenticated', :c2, format('select to_jsonb(private.can_read(%L::uuid, %L::uuid, ''nutrition'', null))',
            :t, :c3)), '{"value": false}', 'T-016 G-091 the same for the pair T and C3 (nutrition shared)');
select is(tap.as_role('authenticated', :t, format('select to_jsonb(private.can_read(auth.uid(), %L::uuid, ''workouts'', null))',
            :c4)), '{"value": true}', 'T-016 G-091 control: the trainer asking as itself still reads C4''s workouts');

-- ===== T-224 (TH-009, BR-023, TV-026): a self-registered account S issues its own invitations and acts as trainer.
select tap.new_account('7e000000-0000-4000-8000-0000000000b5', 'self-tr@example.test');
\set s '''7e000000-0000-4000-8000-0000000000b5'''
create temp table s_inv as
  select k, tap.call(:s, format('select public.consent_create_invitation(gen_random_uuid(), %L)', 'Client ' || k)) as r
  from unnest(array['c1', 'c2', 'c3', 'c4']) k;
select is((select count(*) from s_inv where r #>> '{ok}' = 'true'), 4::bigint,
  'T-224 the new account issues four invitations through the command');
create temp table s_acc as
  select k, tap.call(('7e000000-0000-4000-8000-0000000000' || k)::uuid, format(
    'select public.consent_accept_invitation(gen_random_uuid(), %L, null, %L, %L)',
    (select r #>> '{value,token}' from s_inv i where i.k = a.k), w, n)) as r
  from (values ('c2', true, false), ('c3', false, true), ('c4', true, true)) a(k, w, n);
select is((select count(*) from s_acc where r #>> '{ok}' = 'true'), 3::bigint,
  'T-224 C2, C3 and C4 accept; C1''s invitation stays pending');

-- State 1 (C1 pending).
select ok(tap.list(:s, :c1) = '[]' and tap.get(:s, tap.s('c1', 8)) = 'null' and tap.food(:s, :c1) = '[]',
  'T-224 state 1 the session list, the session and the nutrition day are denied');
select is(tap.publish(:s, gen_random_uuid(), tap.s('c1', 8), 1, 'Bine') #>> '{error,kind}', 'denied',
  'T-224 state 1 a note publication is denied');
-- State 2 (C2 workouts only).
select ok(jsonb_array_length(tap.list(:s, :c2)) = 2 and tap.get(:s, tap.s('c2', 8)) <> 'null'
          and tap.food(:s, :c2) = '[]', 'T-224 state 2 workouts are readable, the nutrition day is not');
select is(tap.publish(:s, gen_random_uuid(), tap.s('c2', 8), 1, 'Bine') #>> '{ok}', 'true',
  'T-224 state 2 a note on the shared session is published');
-- State 3 (C3 nutrition only).
select ok(tap.list(:s, :c3) = '[]' and tap.get(:s, tap.s('c3', 8)) = 'null'
          and jsonb_array_length(tap.food(:s, :c3)) = 2, 'T-224 state 3 the nutrition day is readable, workouts are not');
select is(tap.publish(:s, gen_random_uuid(), tap.s('c3', 8), 1, 'Bine') #>> '{error,kind}', 'denied',
  'T-224 state 3 a note publication is denied');
-- State 4 (C4 both, then workouts revoked and confirmed).
select is(tap.call(:c4, format('select public.consent_change_grant(gen_random_uuid(), %L::uuid, ''workouts'', ''not_shared'', 1)',
            (select r #>> '{value,relationshipId}' from s_acc where k = 'c4'))) #>> '{ok}', 'true',
  'T-224 state 4 C4 revokes workouts from S');
select ok(tap.list(:s, :c4) = '[]' and tap.get(:s, tap.s('c4', 8)) = 'null'
          and jsonb_array_length(tap.food(:s, :c4)) = 2, 'T-224 state 4 workouts are denied, nutrition stays readable');
select is(tap.publish(:s, gen_random_uuid(), tap.s('c4', 8), 1, 'Bine') #>> '{error,kind}', 'denied',
  'T-224 state 4 a note publication is denied after the revocation');
-- S's pairs do not widen T's: the first trainer of C3 still reads only what C3 shares with T.
select is(tap.list(:t, :c3), '[]', 'T-224 C3''s grants to S do not change what T reads');

select * from finish();
rollback;
