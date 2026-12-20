-- Reassign sets to another exercise (Tasks 244 and 245, PT-442; PF-121; C-ST-34 strength_reassign_sets and
-- `private.coaching_note_counts`), migration 20261222040300. Only the exercise reference, the session revision and
-- `updated_at` change; date, load, unit, reps, position and flags stay; a set already on the target is not counted and
-- its session is not bumped; each changed session is revision + 1; sessions with trainer notes are returned with a count
-- and no note text; another client's, a deleted session's or a missing set is `not_found` and nothing changes; an
-- exercise of another client is `invalid`; duplicates and an empty list are `invalid`; a replay with one operation id
-- changes once; anon is refused. `api_surface.sql` lists the function. Synthetic accounts only (FX-02, FX-04): C2
-- shares workouts with trainer T and has a published note on its 8 Dec session.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(38);

-- A second exercise of C2 (the target); C2's own first exercise is the fixture's.
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('7e0e0000-0000-4000-8000-0000000000e2', '7e000000-0000-4000-8000-0000000000c2', 'Ramat la scripete', 'ramat la scripete');
\set e1 '''7e0e0000-0000-4000-8000-0000000000c2'''
\set e2 '''7e0e0000-0000-4000-8000-0000000000e2'''
\set e3 '''7e0e0000-0000-4000-8000-0000000000c3'''

create temp table ids as
  select case when s.session_date = '2026-12-07' then 's7a' when t.position = 1 then 's8a' else 's8b' end as k, t.id
  from public.strength_sets t join public.strength_sessions s on s.id = t.session_id
  where t.client_id = '7e000000-0000-4000-8000-0000000000c2';
create function tap.sid(p_k text) returns uuid language sql as $$ select id from ids where k = p_k $$;
create function tap.reassign(p_sub uuid, p_op uuid, p_sets uuid[], p_ex uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_reassign_sets(%L::uuid[], %L::uuid, %L::uuid)', p_sets, p_ex, p_op));
$$;
create function tap.rev(p_day int) returns int language sql as $$
  select revision from public.strength_sessions where id = tap.s('c2', p_day) $$;
create function tap.ex_of(p_k text) returns uuid language sql as $$
  select exercise_id from public.strength_sets where id = tap.sid(p_k) $$;
-- Everything of C2's sets other than the exercise reference.
create temp table before_sets as
  select id, session_id, position, load_value, load_unit, reps, group_id, is_warmup from public.strength_sets
  where client_id = '7e000000-0000-4000-8000-0000000000c2';
create temp table before_sessions as
  select id, session_date, entry_zone, source from public.strength_sessions where client_id = '7e000000-0000-4000-8000-0000000000c2';

select is((select count(*) from ids), 3::bigint, 'precondition: C2 holds three sets (one on 7 Dec, two on 8 Dec)');
-- The trainer's note on 8 Dec (C-CH-01) so the session counts as one with notes.
select is(tap.publish(:t, '7e244000-0000-4000-8000-000000000001', tap.s('c2', 8), 1, 'Ține coatele aproape') #>> '{ok}', 'true',
  'precondition: the trainer publishes a note on the 8 Dec session');

-- Authorization first.
select is(tap.as_role('anon', null, format($$ select public.strength_reassign_sets(%L::uuid[], %L::uuid, gen_random_uuid()) $$,
  array[tap.sid('s8a')], :e2::uuid))->>'sqlstate', '42501', 'T-020 an anonymous reassign is refused');
select is(tap.reassign(null, '7e244000-0000-4000-8000-000000000002', array[tap.sid('s8a')], :e2) #>> '{error,kind}', 'unauthenticated',
  'a reassign without a signed-in actor is refused');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c2',
  format($$ select count(*) from private.coaching_note_counts(%L::uuid, array[%L::uuid]) $$, :c2, tap.s('c2', 8)))->>'sqlstate', '42501',
  'ADR-022 the note-count function is not callable by an API role');
select is(tap.reassign(:c2, null, array[tap.sid('s8a')], :e2) #> '{error}', '{"kind": "invalid", "field": "operationId", "code": "required"}'::jsonb,
  'a reassign without an operation id is invalid');

-- The reassign of both 8 Dec sets: two changed, the session returned with its count and no note text.
create temp table r1 as select tap.reassign(:c2, '7e244000-0000-4000-8000-000000000010', array[tap.sid('s8a'), tap.sid('s8b')], :e2) as r;
select is((select r #>> '{value,changedSetCount}' from r1), '2', 'C-ST-34 two sets changed');
select is((select r #> '{value,sessionsWithNotes}' from r1), jsonb_build_array(jsonb_build_object(
  'sessionId', tap.s('c2', 8), 'sessionDate', '2026-12-08', 'revision', 2, 'noteCount', 1)),
  'AC 245 sessionsWithNotes names the 8 Dec session with revision 2 and one note');
select is(position('Ține' in (select r::text from r1)), 0, 'BR-044 the answer carries no note text');
select is((tap.ex_of('s8a'), tap.ex_of('s8b'))::text, format('(%s,%s)', '7e0e0000-0000-4000-8000-0000000000e2', '7e0e0000-0000-4000-8000-0000000000e2'),
  'C-ST-34 both sets now name the target exercise');
select is(tap.ex_of('s7a'), '7e0e0000-0000-4000-8000-0000000000c2'::uuid, 'C-ST-34 the 7 Dec set is untouched');
select is_empty($$ select id, session_id, position, load_value, load_unit, reps, group_id, is_warmup from public.strength_sets
  where client_id = '7e000000-0000-4000-8000-0000000000c2' except select * from before_sets $$,
  'C-ST-34 load, unit, reps, position, group and flag of every set are unchanged');
select is_empty($$ select id, session_date, entry_zone, source from public.strength_sessions
  where client_id = '7e000000-0000-4000-8000-0000000000c2' except select * from before_sessions $$,
  'C-ST-34 session dates, zones and sources are unchanged');
select is((tap.rev(8), tap.rev(7))::text, '(2,1)', 'C-ST-34 the changed session is revision + 1, the other is not touched');
select is((select updated_at is not null from public.strength_sessions where id = tap.s('c2', 8)), true,
  'C-ST-34 the changed session carries updated_at');
select is((select count(*) from public.coaching_session_notes where session_id = tap.s('c2', 8)), 1::bigint, 'the note itself is unchanged');

-- The same operation id changes once.
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000010', array[tap.sid('s8a'), tap.sid('s8b')], :e2), (select r from r1),
  'T-023 BR-019 a replay with the same operation id answers the first result');
select is(tap.rev(8), 2, 'T-023 the replay did not bump the revision again');
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000010', array[tap.sid('s8a')], :e2) #>> '{error,kind}', 'operation_conflict',
  'T-026 the same id with other sets is operation_conflict');

-- A set already on the target is not counted and its session is not bumped; a session without notes is not listed.
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000011', array[tap.sid('s8a'), tap.sid('s7a')], :e2) #> '{value}',
  '{"changedSetCount": 1, "sessionsWithNotes": []}'::jsonb,
  'AC 245 a set already on the target is not counted and a session without a note is not listed');
select is((tap.rev(8), tap.rev(7))::text, '(2,2)', 'AC 245 only the session of the changed set is revision + 1');

-- All three back to the first exercise: both sessions change; only the one with a note is listed.
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000012', array[tap.sid('s7a'), tap.sid('s8a'), tap.sid('s8b')], :e1) #> '{value}',
  jsonb_build_object('changedSetCount', 3, 'sessionsWithNotes', jsonb_build_array(jsonb_build_object(
    'sessionId', tap.s('c2', 8), 'sessionDate', '2026-12-08', 'revision', 3, 'noteCount', 1))),
  'AC 245 three sets change over two sessions; each changed session is revision + 1 and only the one with a note is listed');
select is((tap.rev(8), tap.rev(7))::text, '(3,3)', 'AC 245 both sessions are at revision 3');
select is_empty($$ select id, session_id, position, load_value, load_unit, reps, group_id, is_warmup from public.strength_sets
  where client_id = '7e000000-0000-4000-8000-0000000000c2' except select * from before_sets $$,
  'C-ST-34 the round trip leaves every other column as it was');

-- Invalid input: nothing changes.
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000020', array[tap.sid('s8a')], :e3) #> '{error}',
  '{"kind": "invalid", "field": "exerciseId", "code": "not_found"}'::jsonb, 'C-ST-34 an exercise of another client is invalid');
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000021', array[tap.sid('s8a')], gen_random_uuid()) #>> '{error,code}', 'not_found',
  'C-ST-34 a missing exercise is invalid');
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000022', array[tap.sid('s8a')], null) #> '{error}',
  '{"kind": "invalid", "field": "exerciseId", "code": "required"}'::jsonb, 'C-ST-34 no exercise is invalid');
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000023', array[tap.sid('s8a'), tap.sid('s8a')], :e2) #> '{error}',
  '{"kind": "invalid", "field": "setIds", "code": "duplicate"}'::jsonb, 'C-ST-34 a duplicate set id is invalid');
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000024', '{}', :e2) #> '{error}',
  '{"kind": "invalid", "field": "setIds", "code": "required"}'::jsonb, 'C-ST-34 an empty list is invalid');
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000025', array[tap.sid('s8a'), null]::uuid[], :e2) #>> '{error,code}', 'required',
  'C-ST-34 a null set id is invalid');
select is((tap.rev(8), tap.rev(7), tap.ex_of('s8a'))::text, '(3,3,7e0e0000-0000-4000-8000-0000000000c2)',
  'C-ST-34 the invalid calls changed no set and no revision');

-- not_found: another client's set, the trainer's attempt, a missing set and a deleted session's set; nothing changes.
select is(tap.reassign(:c3, '7e244000-0000-4000-8000-000000000030', array[tap.sid('s8a')], :e3) #> '{error}', '{"kind": "not_found"}'::jsonb,
  'T-187 BR-046 another client''s set is not_found');
select is(tap.reassign(:t, '7e244000-0000-4000-8000-000000000031', array[tap.sid('s8a')], :e2) #> '{error}', '{"kind": "invalid", "field": "exerciseId", "code": "not_found"}'::jsonb,
  'T-014 the trainer holds no exercise to move a client''s set to');
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000032', array[tap.sid('s8a'), gen_random_uuid()], :e2) #> '{error}', '{"kind": "not_found"}'::jsonb,
  'T-187 a missing set is not_found, as another client''s');
update public.strength_sessions set deleted_at = now() where id = tap.s('c2', 7);
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000033', array[tap.sid('s7a')], :e2) #> '{error}', '{"kind": "not_found"}'::jsonb,
  'C-ST-34 the set of a deleted session is not_found');
select is((tap.rev(8), tap.ex_of('s8a'), tap.ex_of('s7a'))::text,
  '(3,7e0e0000-0000-4000-8000-0000000000c2,7e0e0000-0000-4000-8000-0000000000c2)', 'the not_found calls changed nothing, and one refused set stops the whole call');
select is(tap.reassign(:c2, '7e244000-0000-4000-8000-000000000034', array[tap.sid('s8a'), tap.sid('s7a')], :e2) #> '{error}',
  '{"kind": "not_found"}'::jsonb, 'C-ST-34 a call naming a live set and a deleted session''s set is refused whole');
select is(tap.ex_of('s8a'), '7e0e0000-0000-4000-8000-0000000000c2'::uuid, 'C-ST-34 the live set of the refused call did not move');

select * from finish();
rollback;
