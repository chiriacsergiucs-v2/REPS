-- Warm-up flag on sets (Task 238, PT-436; PF-117), migration 20261222040200: `strength_sets.is_warmup` and the flag
-- carried by `strength_finish_session` and `strength_revise_session`. Existing sets read false; a finish and a revise
-- store true; a revise without the key keeps the stored value; a non-boolean is `invalid` field `sets` code
-- `invalid_set` with the position; set validation (T-035) answers as before; an older payload without the key still
-- saves (T-204, T-203). Synthetic accounts only (FX-01, FX-04).
begin;
\ir _helpers.psql
select plan(26);

select tap.new_account('a6000000-0000-4000-8000-0000000000a1', 'warmup-owner@example.test');
select tap.new_account('a6000000-0000-4000-8000-0000000000a2', 'warmup-other@example.test');
\set c '''a6000000-0000-4000-8000-0000000000a1'''
\set o '''a6000000-0000-4000-8000-0000000000a2'''
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('a60e0000-0000-4000-8000-0000000000a1', 'a6000000-0000-4000-8000-0000000000a1', 'Ramat cu haltera', 'ramat cu haltera'),
  ('a60e0000-0000-4000-8000-0000000000a2', 'a6000000-0000-4000-8000-0000000000a2', 'Ramat cu haltera', 'ramat cu haltera');
\set ex '''a60e0000-0000-4000-8000-0000000000a1'''
\set exo '''a60e0000-0000-4000-8000-0000000000a2'''

create function tap.st(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql) -> 'value';
$$;
-- Set number p_n of a test as a uuid.
create function tap.sid(p_n int) returns uuid language sql immutable as $$
  select ('a65e0000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
create function tap.mkset(p_n int, p_pos int, p_extra jsonb default '{}'::jsonb, p_ex uuid default 'a60e0000-0000-4000-8000-0000000000a1')
returns jsonb language sql as $$
  select jsonb_build_object('id', tap.sid(p_n), 'exerciseId', p_ex, 'position', p_pos, 'loadValue', '30', 'loadUnit', 'kg',
    'reps', 8) || p_extra;
$$;
create function tap.finish(p_sub uuid, p_op uuid, p_id uuid, p_sets jsonb) returns jsonb language sql as $$
  select tap.st(p_sub, format('select public.strength_finish_session(%L::uuid, %L::jsonb)', p_op,
    jsonb_build_object('id', p_id, 'sessionDate', '2026-12-07', 'entryZone', 'Europe/Bucharest', 'sets', p_sets)));
$$;
create function tap.revise(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_sets jsonb) returns jsonb language sql as $$
  select tap.st(p_sub, format('select public.strength_revise_session(%L::uuid, %L::uuid, %L::int, %L::jsonb)',
    p_op, p_id, p_base, jsonb_build_object('sessionDate', '2026-12-07', 'sets', p_sets)));
$$;
create function tap.sid_session(p_n int) returns uuid language sql immutable as $$
  select ('a6500000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
create function tap.op(p_n int) returns uuid language sql immutable as $$
  select ('a60f0000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
-- One stored column of the sets of a session, in position order.
create function tap.col(p_session uuid, p_col text) returns jsonb language plpgsql as $$
declare v jsonb;
begin
  execute format('select coalesce(jsonb_agg(%I order by position), ''[]'') from public.strength_sets where session_id = %L',
    p_col, p_session) into v;
  return v;
end $$;
create function tap.sessions_of(p_client uuid) returns bigint language sql as $$
  select count(*) from public.strength_sessions where client_id = p_client $$;

-- Existing sets (written without the column) read false.
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
  values (tap.sid_session(9), :c, '2026-12-01', 'Europe/Bucharest', 'logged', tap.op(900));
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps) values
  (tap.sid(91), tap.sid_session(9), :c, :ex, 1, 30, 'kg', 8), (tap.sid(92), tap.sid_session(9), :c, :ex, 2, 32.5, 'kg', 6);
select is(tap.col(tap.sid_session(9), 'is_warmup'), '[false, false]'::jsonb, 'T-203 existing sets read not warm-up');
select is(tap.col(tap.sid_session(9), 'load_value'), '[30, 32.5]'::jsonb, 'T-203 existing sets keep their values');

-- A finish stores true; an absent key and an explicit null store false.
select is(tap.finish(:c, tap.op(1), tap.sid_session(1), jsonb_build_array(
  tap.mkset(1, 1, '{"isWarmup": true}'), tap.mkset(2, 2, '{"isWarmup": false}'), tap.mkset(3, 3), tap.mkset(4, 4, '{"isWarmup": null}')))
  #>> '{ok}', 'true', 'T-238 a finish with the flag on sets is saved');
select is(tap.col(tap.sid_session(1), 'is_warmup'), '[true, false, false, false]'::jsonb,
  'T-238 the finish stores true, false, false for an absent key and false for null');
select is(tap.col(tap.sid_session(1), 'load_value'), '[30, 30, 30, 30]'::jsonb, 'T-238 the flag changes no value');
select is(tap.col(tap.sid_session(1), 'position'), '[1, 2, 3, 4]'::jsonb, 'T-238 the flag changes no position');
select is(tap.finish(:c, tap.op(2), tap.sid_session(2), jsonb_build_array(tap.mkset(5, 1))) #>> '{ok}', 'true',
  'T-204 an older payload without the key still saves');
select is(tap.col(tap.sid_session(2), 'is_warmup'), '[false]'::jsonb, 'T-204 the older payload stores false');

-- A revise without the key keeps the stored value; with the key it sets it.
select is(tap.revise(:c, tap.op(10), tap.sid_session(1), 1, jsonb_build_array(tap.mkset(1, 1), tap.mkset(2, 2), tap.mkset(3, 3),
  tap.mkset(4, 4))) #>> '{ok}', 'true', 'T-238 a revise without the key is saved');
select is(tap.col(tap.sid_session(1), 'is_warmup'), '[true, false, false, false]'::jsonb,
  'T-238 a revise without the key keeps the stored flags');
select is(tap.revise(:c, tap.op(11), tap.sid_session(1), 2, jsonb_build_array(tap.mkset(1, 1, '{"isWarmup": false}'),
  tap.mkset(2, 2, '{"isWarmup": true}'), tap.mkset(3, 3), tap.mkset(4, 4, '{"isWarmup": true}'))) #>> '{value,revision}', '3',
  'T-238 a revise with the key is saved at revision 3');
select is(tap.col(tap.sid_session(1), 'is_warmup'), '[false, true, false, true]'::jsonb,
  'T-238 a revise stores the given flags and keeps the one without a key');
select is(tap.revise(:c, tap.op(12), tap.sid_session(1), 3, jsonb_build_array(tap.mkset(1, 1), tap.mkset(2, 2),
  tap.mkset(3, 3), tap.mkset(4, 4), tap.mkset(6, 5, '{"isWarmup": true}'))) #>> '{ok}', 'true', 'T-238 a revise may add a warm-up set');
select is(tap.col(tap.sid_session(1), 'is_warmup'), '[false, true, false, true, true]'::jsonb,
  'T-238 the added set stores true and the others keep theirs');

-- A non-boolean is refused with the position, on both commands; nothing is stored.
create temp table before_bad as select tap.sessions_of(:c) as n;
select is(tap.finish(:c, tap.op(20), tap.sid_session(4), jsonb_build_array(tap.mkset(7, 1), tap.mkset(8, 2, '{"isWarmup": "yes"}')))
  #> '{error}', '{"kind": "invalid", "field": "sets", "code": "invalid_set", "position": 2}'::jsonb,
  'T-238 a text flag is invalid_set with its position');
select is(tap.finish(:c, tap.op(21), tap.sid_session(4), jsonb_build_array(tap.mkset(7, 1, '{"isWarmup": 1}'))) #> '{error,position}',
  '1', 'T-238 a numeric flag is refused');
select is(tap.sessions_of(:c), (select n from before_bad), 'T-238 the refused finishes stored no session');
select is(tap.revise(:c, tap.op(22), tap.sid_session(1), 4, jsonb_build_array(tap.mkset(1, 1, '{"isWarmup": []}'), tap.mkset(2, 2),
  tap.mkset(3, 3), tap.mkset(4, 4), tap.mkset(6, 5))) #> '{error}',
  '{"kind": "invalid", "field": "sets", "code": "invalid_set", "position": 1}'::jsonb, 'T-238 a flag that is not a boolean is refused on a revise');
select is(tap.col(tap.sid_session(1), 'is_warmup'), '[false, true, false, true, true]'::jsonb, 'T-238 the refused revise changed no flag');
select is((select revision from public.strength_sessions where id = tap.sid_session(1)), 4, 'T-238 the refused revise bumped no revision');

-- Set validation answers as before (T-035): reps 0 is refused whatever the flag.
select is(tap.finish(:c, tap.op(30), tap.sid_session(5), jsonb_build_array(
  tap.mkset(9, 1, '{"isWarmup": true, "reps": 0}'))) #> '{error}',
  '{"kind": "invalid", "field": "sets", "code": "invalid_set", "position": 1}'::jsonb, 'T-035 reps 0 is still refused with the flag set');
select is(tap.finish(:c, tap.op(31), tap.sid_session(5), jsonb_build_array(
  tap.mkset(9, 1, '{"isWarmup": true, "reps": 1, "loadValue": "0"}'))) #>> '{ok}', 'true',
  'T-035 reps 1 and load 0 are still accepted with the flag set');
select is(tap.col(tap.sid_session(5), 'is_warmup'), '[true]'::jsonb, 'T-238 the accepted warm-up set stores true');

-- Another client's session is never touched (T-018, BR-046).
select is(tap.revise(:o, tap.op(40), tap.sid_session(1), 4, jsonb_build_array(tap.mkset(1, 1, '{"isWarmup": true}', :exo)))
  #>> '{error,kind}', 'not_found', 'T-018 BR-046 another client''s session is not_found');
select is(tap.col(tap.sid_session(1), 'is_warmup'), '[false, true, false, true, true]'::jsonb, 'T-018 the owner''s flags are unchanged');
select is(tap.as_role('authenticated', :o, format($$ update public.strength_sets set is_warmup = true where session_id = %L$$,
  tap.sid_session(1)))->>'sqlstate', '42501', 'T-018 a direct update of the flag by a client role is refused');

select * from finish();
rollback;
