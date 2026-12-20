-- The four access states of TV-026 on every trainer read and write path (WP-059 builds the harness; WP-036, WP-055 and
-- WP-057 add their rows): T-010 (workout list, single session, nutrition day, note publication, comments), T-086
-- (accepted with nothing ticked), T-097 (revoking workouts leaves nutrition readable), T-237 (the client list holds
-- accepted connections only), T-238 (each state on the client page reads, the session list, a session and a nutrition
-- day; an unconnected trainer gets nothing by id), T-094 (a revoked trainer adds no note: publication and edit denied)
-- and D-433 (exercise names only through a readable set).
-- Synthetic accounts and pairs only (FX-01, FX-02, FX-04).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(60);

-- A comment by each client on her 8 Dec session (C-CH-05), for the comment rows of T-010.
select tap.call(('7e000000-0000-4000-8000-0000000000' || k)::uuid, format(
  'select public.coaching_add_comment(gen_random_uuid(), %L::uuid, %L)', tap.s(k, 8), 'Am trecut la ramat la scripete'))
from unnest(array['c1', 'c2', 'c3', 'c4']) k;
create function tap.comments(p_sub uuid, p_session uuid) returns bigint language sql as $$
  select (tap.call(p_sub, format('select count(*) from public.coaching_session_comments where session_id = %L::uuid',
    p_session)))::text::bigint;
$$;
create function tap.names(p_sub uuid, p_client uuid) returns bigint language sql as $$
  select (tap.call(p_sub, format('select count(*) from public.strength_exercises where client_id = %L::uuid',
    p_client)))::text::bigint;
$$;

-- T-237 / AC-F090-01: the client list is the accepted connections of the requesting trainer, with category states.
select is(tap.call(:t, $$ select jsonb_agg(jsonb_build_array(client_email, workouts_state, nutrition_state)
                          order by client_email) from public.consent_my_connections where my_position = 'trainer' $$),
  '[["c2-tr@example.test", "shared", "not_shared"], ["c3-tr@example.test", "not_shared", "shared"],
    ["c4-tr@example.test", "shared", "shared"]]'::jsonb,
  'T-237 AC-F090-01 the trainer lists C2, C3 and C4 with their confirmed category states');
select is(tap.call(:t, $$ select count(*) from public.consent_my_connections where client_email = 'c1-tr@example.test' $$),
  '0', 'T-237 BR-048 a pending invitation is not a client row');
select is(tap.call(:t2, 'select count(*) from public.consent_my_connections'), '0',
  'T-237 UIAC-SCR030-03 another trainer lists none of these clients');

-- State 1 (C1, invitation pending): every read and the note write denied (TV-026 (1)).
select is(tap.list(:t, :c1), '[]', 'T-010 state 1 the workout list is empty');
select is(tap.get(:t, tap.s('c1', 8)), 'null', 'T-010 state 1 the session is not returned');
select is(tap.food(:t, :c1), '[]', 'T-010 state 1 the nutrition day is empty');
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-000000000001', tap.s('c1', 8), 1, 'Bine') #>> '{error,kind}',
  'denied', 'T-010 state 1 a note publication is denied');
select is(tap.comments(:t, tap.s('c1', 8)), 0::bigint, 'T-010 state 1 the comments are not readable');
select is(tap.names(:t, :c1), 0::bigint, 'T-010 D-433 state 1 no exercise name is readable');

-- State 2 (C2, workouts shared, nutrition private): TV-026 (2).
select is(jsonb_array_length(tap.list(:t, :c2)), 2, 'T-010 state 2 the workout list holds both sessions');
select is(jsonb_path_query_array(tap.list(:t, :c2), '$[*].sessionDate'), '["2026-12-08", "2026-12-07"]',
  'T-238 D-350 the sessions come newest first');
select is(jsonb_path_query_array(tap.get(:t, tap.s('c2', 8)), '$.sets[*].exerciseName'),
  '["Ramat cu haltera", "Ramat cu haltera"]', 'T-010 state 2 the session is read with its exercise names (D-433)');
select is(jsonb_path_query_array(tap.get(:t, tap.s('c2', 8)), '$.sets[*].loadValue'), '["30", "32.5"]',
  'T-010 state 2 the sets keep their exact values (D-408)');
select is(tap.food(:t, :c2), '[]', 'T-010 state 2 the nutrition day is empty (nutrition private)');
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-000000000002', tap.s('c2', 8), 1, '+2 repetări la 30 kg')
          #>> '{ok}', 'true', 'T-010 state 2 a note on the shared, confirmed session is published');
select is(tap.comments(:t, tap.s('c2', 8)), 1::bigint, 'T-010 state 2 the client''s comment is readable');
select is(tap.names(:t, :c2), 1::bigint, 'T-010 D-433 state 2 the exercise name is readable through its sets');

-- State 3 (C3, nutrition shared, workouts private): TV-026 (3).
select is(tap.list(:t, :c3), '[]', 'T-010 state 3 the workout list is empty');
select is(tap.get(:t, tap.s('c3', 7)), 'null', 'T-010 state 3 the session is not returned');
select is(jsonb_path_query_array(tap.food(:t, :c3), '$[*].energyUnit'), '["kcal", "kJ"]',
  'T-010 state 3 the nutrition day lists both entries');
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-000000000003', tap.s('c3', 8), 1, 'Bine') #>> '{error,kind}',
  'denied', 'T-010 state 3 a note publication is denied');
select is(tap.comments(:t, tap.s('c3', 8)), 0::bigint, 'T-010 state 3 the comments are not readable');
select is(tap.names(:t, :c3), 0::bigint, 'T-010 D-433 state 3 no exercise name is readable');

-- State 4 (C4): both shared, a note published, then workouts revoked and confirmed (TV-026 (4)).
select is(jsonb_array_length(tap.list(:t, :c4)), 2, 'T-010 state 4 before the revocation the list holds both sessions');
create temp table n4 as
  select tap.publish(:t, '7e0f0000-0000-4000-8000-000000000004', tap.s('c4', 8), 1, 'Păstrează ritmul') as r;
select is((select r #>> '{ok}' from n4), 'true', 'T-010 state 4 a note is published while workouts are shared');
select is(tap.revoke_workouts(:c4, :r4) #>> '{ok}', 'true', 'T-010 state 4 the client revokes workouts');
select is(tap.list(:t, :c4), '[]', 'T-010 state 4 the next workout list request is empty (BR-024)');
select is(tap.get(:t, tap.s('c4', 8)), 'null', 'T-010 state 4 the next session request returns nothing');
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-000000000005', tap.s('c4', 8), 1, 'Bine') #>> '{error,kind}',
  'denied', 'T-010 state 4 the next note publication is denied');
-- T-094 (AC-F021-01, BR-024, D-349): with the trainer's session still open, the revoked trainer can add nothing to the
-- session: an edit of the note published before the revocation is denied too, and neither attempt stored anything.
select is(tap.call(:t, format('select public.coaching_edit_note(%L::uuid, %L::uuid, 1, %L)',
            '7e0f0000-0000-4000-8000-000000000006', (select r #>> '{value,id}' from n4), 'Încă un sfat'))
          #>> '{error,kind}', 'denied', 'T-094 AC-F021-01 the revoked trainer cannot edit the note published before');
select is((select jsonb_agg(body || '|' || revision) from public.coaching_session_notes where session_id = tap.s('c4', 8)),
  '["Păstrează ritmul|1"]', 'T-094 BR-024 the denied publication and edit stored nothing: one note, unchanged');
select is(tap.comments(:t, tap.s('c4', 8)), 0::bigint, 'T-010 state 4 the comments are no longer readable');
select is(tap.names(:t, :c4), 0::bigint, 'T-010 D-433 state 4 the exercise name goes with the sets');
select is(tap.call(:t, format('select count(*) from public.coaching_session_notes_view where id = %L::uuid',
            (select r #>> '{value,id}' from n4))), '0',
  'T-010 state 4 the author''s note is denied with the session (D-349)');
select is(tap.call(:c4, format('select count(*) from public.coaching_session_notes_view where id = %L::uuid',
            (select r #>> '{value,id}' from n4))), '1', 'T-010 state 4 the client still sees the note (F-021 A2)');
select is(tap.call(:t, format('select count(*) from public.coaching_session_notes where id = %L::uuid',
            (select r #>> '{value,id}' from n4))), '0',
  'T-010 state 4 the notes table denies the author the note with the session (D-349)');
select is(tap.call(:c4, format('select count(*) from public.coaching_session_notes where id = %L::uuid',
            (select r #>> '{value,id}' from n4))), '1', 'T-010 state 4 the notes table still gives the client the note');
select is(jsonb_array_length(tap.food(:t, :c4)), 2, 'T-097 AC-F021-03 revoking workouts leaves nutrition readable');

-- T-238 / AC-F090-06: a trainer with no connection gets nothing by id.
select is(tap.list(:t2, :c2), '[]', 'T-238 AC-F090-06 an unconnected trainer lists no session');
select is(tap.get(:t2, tap.s('c2', 8)), 'null', 'T-238 AC-F090-06 an unconnected trainer reads no session by id');
select is(tap.food(:t2, :c3), '[]', 'T-238 AC-F090-06 an unconnected trainer reads no food entry');
select is(tap.comments(:t2, tap.s('c2', 8)), 0::bigint, 'T-238 an unconnected trainer reads no comment');
select is(tap.call(:t2, 'select count(*) from public.strength_sessions'), '0',
  'T-238 an unconnected trainer reads no session row at all');

-- The owner paths are unchanged: a trainer's own lists hold no client data.
select is(tap.call(:t, 'select public.strength_list_sessions(null, null)'), '[]',
  'T-238 the trainer''s own session list holds no client session');
select is(tap.call(:t, 'select count(*) from public.strength_my_exercises'), '0',
  'T-238 the trainer''s own exercise list holds no client exercise (C-ST-01)');
select is(tap.call(:t, 'select count(*) from public.food_day_totals'), '0',
  'T-239 BR-025 the totals view serves the trainer no client aggregate');
select is(tap.call(:t, 'select count(*) from public.strength_calendar_days'), '0',
  'T-010 D-409 the calendar view serves the trainer no client day (workouts shared with C2 and C4)');
select is(tap.call(:c2, 'select count(*) from public.strength_calendar_days'), '2',
  'T-010 D-409 control: the client''s own calendar marks her two session dates');
select is(tap.call(:t, 'select count(*) from public.food_day_totals'), '0',
  'T-010 BR-025 with nutrition shared (C3, C4) the totals view still serves the trainer no client day');
select is(tap.call(:c3, 'select count(*) from public.food_day_totals'), '2',
  'T-010 BR-025 control: the client''s own totals hold her kcal and kJ day rows');
select is(jsonb_array_length(tap.call(:c2, 'select public.strength_list_sessions(null, null)')), 2,
  'T-238 the client''s own list is unchanged');
select is(tap.call(:c2, 'select count(*) from public.strength_my_exercises'), '1',
  'T-238 the client''s own exercise list is unchanged');

-- T-086 / AC-F020-04: accepted with both categories unticked through the commands; nothing is readable.
select tap.new_account('7e000000-0000-4000-8000-0000000000c5', 'c5-tr@example.test');
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('7e0e0000-0000-4000-8000-0000000000c5', '7e000000-0000-4000-8000-0000000000c5', 'Genuflexiuni', 'genuflexiuni');
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id) values
  ('7e580000-0000-4000-8000-0000000000c5', '7e000000-0000-4000-8000-0000000000c5', '2026-12-08', 'Europe/Bucharest',
   'logged', gen_random_uuid());
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps) values
  (gen_random_uuid(), '7e580000-0000-4000-8000-0000000000c5', '7e000000-0000-4000-8000-0000000000c5',
   '7e0e0000-0000-4000-8000-0000000000c5', 1, 60, 'kg', 5);
insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
  whole_portion_confirmed, energy_value, journal_date, entry_zone, created_operation_id) values
  ('7e000000-0000-4000-8000-0000000000c5', 'energy_only', 'Gustare', 200, 'kcal', 'whole_portion', true, 200,
   '2026-12-08', 'Europe/Bucharest', gen_random_uuid());
create temp table inv5 as select tap.call(:t, $$ select public.consent_create_invitation(
  '7e0f0000-0000-4000-8000-000000000050', 'Client c5') $$) as r;
select is(tap.call('7e000000-0000-4000-8000-0000000000c5', format(
  'select public.consent_accept_invitation(%L::uuid, %L, null, false, false)', '7e0f0000-0000-4000-8000-000000000051',
  (select r #>> '{value,token}' from inv5))) #>> '{value,workouts}', 'not_shared',
  'T-086 the client accepts with both categories unticked');
select is(tap.call(:t, $$ select jsonb_build_array(workouts_state, nutrition_state) from public.consent_my_connections
                          where client_email = 'c5-tr@example.test' $$), '["not_shared", "not_shared"]',
  'T-086 UIAC-SCR042-01 the client page shows both categories not shared');
select is(tap.list(:t, '7e000000-0000-4000-8000-0000000000c5'), '[]', 'T-086 no session is readable');
select is(tap.get(:t, '7e580000-0000-4000-8000-0000000000c5'), 'null', 'T-086 the session is not readable by id');
select is(tap.food(:t, '7e000000-0000-4000-8000-0000000000c5'), '[]', 'T-086 no food entry is readable');
select is(tap.names(:t, '7e000000-0000-4000-8000-0000000000c5'), 0::bigint, 'T-086 no exercise name is readable');

-- The reads are invoker functions: row-level security decides every row (ADR-009). Four functions: the session list
-- has a three- and a four-argument (p_limit, Task 782) overload; every one runs with the caller's rights.
select is((select jsonb_build_array(count(*), count(*) filter (where not prosecdef)) from pg_proc
  where proname in ('strength_list_client_sessions', 'strength_get_client_session', 'food_get_client_day')),
  '[4, 4]'::jsonb, 'T-010 ADR-009 the trainer reads run with the caller''s rights');
select is(tap.as_role('anon', null, format('select public.strength_get_client_session(%L::uuid)', tap.s('c2', 8)))
          ->> 'sqlstate', '42501', 'T-010 the anonymous role reaches no trainer read');

select * from finish();
rollback;
