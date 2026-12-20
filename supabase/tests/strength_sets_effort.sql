-- Perceived effort on sets (Task 241, PT-439; PF-118), migration 20261226030100: `strength_sets.effort` (check 1 to 10)
-- and the field carried by `strength_finish_session` and `strength_revise_session`. A set without a rating stores
-- null, not 0; 0, 11, a fraction and a string answer `invalid` field `sets` code `invalid_set` with the position and
-- store nothing (T-035, QG-15); a revise without the key keeps the stored value and `null` clears it; an older payload
-- without the key still saves (T-204); another client's session is not writable (T-018). Synthetic accounts only
-- (FX-01, FX-04).
begin;
\ir _helpers.psql
select plan(24);

select tap.new_account('a7000000-0000-4000-8000-0000000000a1', 'effort-owner@example.test');
select tap.new_account('a7000000-0000-4000-8000-0000000000a2', 'effort-other@example.test');
\set c '''a7000000-0000-4000-8000-0000000000a1'''
\set o '''a7000000-0000-4000-8000-0000000000a2'''
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('a70e0000-0000-4000-8000-0000000000a1', 'a7000000-0000-4000-8000-0000000000a1', 'Ramat cu haltera', 'ramat cu haltera'),
  ('a70e0000-0000-4000-8000-0000000000a2', 'a7000000-0000-4000-8000-0000000000a2', 'Ramat cu haltera', 'ramat cu haltera');
\set ex '''a70e0000-0000-4000-8000-0000000000a1'''
\set exo '''a70e0000-0000-4000-8000-0000000000a2'''

create function tap.st(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql) -> 'value';
$$;
-- Set number p_n of a test as a uuid.
create function tap.sid(p_n int) returns uuid language sql immutable as $$
  select ('a75e0000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
create function tap.mkset(p_n int, p_pos int, p_extra jsonb default '{}'::jsonb, p_ex uuid default 'a70e0000-0000-4000-8000-0000000000a1')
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
  select ('a7500000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
create function tap.op(p_n int) returns uuid language sql immutable as $$
  select ('a70f0000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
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

-- Existing sets (written without the column) read null.
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
  values (tap.sid_session(9), :c, '2026-12-01', 'Europe/Bucharest', 'logged', tap.op(900));
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps) values
  (tap.sid(91), tap.sid_session(9), :c, :ex, 1, 30, 'kg', 8);
select is(tap.col(tap.sid_session(9), 'effort'), '[null]'::jsonb, 'T-203 an existing set reads no effort');

-- A finish stores a rating from 1 to 10; no rating is null, never 0.
select is(tap.finish(:c, tap.op(1), tap.sid_session(1), jsonb_build_array(
  tap.mkset(1, 1, '{"effort": 1}'), tap.mkset(2, 2, '{"effort": 10}'), tap.mkset(3, 3, '{"effort": 7}'), tap.mkset(4, 4),
  tap.mkset(5, 5, '{"effort": null}'))) #>> '{ok}', 'true', 'T-241 a finish with ratings is saved');
select is(tap.col(tap.sid_session(1), 'effort'), '[1, 10, 7, null, null]'::jsonb,
  'T-241 the bounds 1 and 10 are stored; an absent key and a null store null, not 0');
select is(tap.col(tap.sid_session(1), 'load_value'), '[30, 30, 30, 30, 30]'::jsonb, 'T-241 the rating changes no value');
select is(tap.finish(:c, tap.op(2), tap.sid_session(2), jsonb_build_array(tap.mkset(6, 1))) #>> '{ok}', 'true',
  'T-204 an older payload without the key still saves');
select is(tap.col(tap.sid_session(2), 'effort'), '[null]'::jsonb, 'T-204 the older payload stores no rating');

-- A revise without the key keeps the rating; a value sets it; null clears it.
select is(tap.revise(:c, tap.op(10), tap.sid_session(1), 1, jsonb_build_array(tap.mkset(1, 1), tap.mkset(2, 2), tap.mkset(3, 3),
  tap.mkset(4, 4), tap.mkset(5, 5))) #>> '{ok}', 'true', 'T-241 a revise without the key is saved');
select is(tap.col(tap.sid_session(1), 'effort'), '[1, 10, 7, null, null]'::jsonb, 'T-241 a revise without the key keeps every rating');
select is(tap.revise(:c, tap.op(11), tap.sid_session(1), 2, jsonb_build_array(tap.mkset(1, 1, '{"effort": null}'),
  tap.mkset(2, 2, '{"effort": 9}'), tap.mkset(3, 3), tap.mkset(4, 4, '{"effort": 5}'), tap.mkset(5, 5))) #>> '{value,revision}', '3',
  'T-241 a revise with the key is saved at revision 3');
select is(tap.col(tap.sid_session(1), 'effort'), '[null, 9, 7, 5, null]'::jsonb,
  'T-241 null clears the first rating, 9 and 5 are set, the set without a key keeps its 7');

-- 0, 11, a fraction and a string are refused with the position; nothing is stored.
create temp table before_bad as select tap.sessions_of(:c) as n;
select is(tap.finish(:c, tap.op(20), tap.sid_session(4), jsonb_build_array(tap.mkset(7, 1), tap.mkset(8, 2, '{"effort": 0}')))
  #> '{error}', '{"kind": "invalid", "field": "sets", "code": "invalid_set", "position": 2}'::jsonb,
  'T-035 effort 0 is invalid_set with its position');
select is(tap.finish(:c, tap.op(21), tap.sid_session(4), jsonb_build_array(tap.mkset(7, 1, '{"effort": 11}'))) #>> '{error,code}',
  'invalid_set', 'T-035 effort 11 is invalid_set');
select is(tap.finish(:c, tap.op(22), tap.sid_session(4), jsonb_build_array(tap.mkset(7, 1, '{"effort": 5.5}'))) #>> '{error,code}',
  'invalid_set', 'T-035 a fractional effort is invalid_set');
select is(tap.finish(:c, tap.op(23), tap.sid_session(4), jsonb_build_array(tap.mkset(7, 1, '{"effort": "7"}'))) #>> '{error,code}',
  'invalid_set', 'T-035 a text effort is invalid_set');
select is(tap.finish(:c, tap.op(24), tap.sid_session(4), jsonb_build_array(tap.mkset(7, 1, '{"effort": -3}'))) #>> '{error,code}',
  'invalid_set', 'T-035 a negative effort is invalid_set');
select is(tap.sessions_of(:c), (select n from before_bad), 'T-241 QG-15 the refused finishes stored no session');
select is(tap.revise(:c, tap.op(25), tap.sid_session(1), 3, jsonb_build_array(tap.mkset(1, 1, '{"effort": 11}'), tap.mkset(2, 2),
  tap.mkset(3, 3), tap.mkset(4, 4), tap.mkset(5, 5))) #> '{error}',
  '{"kind": "invalid", "field": "sets", "code": "invalid_set", "position": 1}'::jsonb, 'T-241 effort 11 is refused on a revise');
select is(tap.col(tap.sid_session(1), 'effort'), '[null, 9, 7, 5, null]'::jsonb, 'T-241 the refused revise changed no rating');
select is((select revision from public.strength_sessions where id = tap.sid_session(1)), 3, 'T-241 the refused revise bumped no revision');

-- The table check is the second line: a direct write of 0 or 11 is refused by the database.
select throws_ok($$ insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit,
  reps, effort) values ('a7000000-0000-4000-8000-0000000000f1', 'a7500000-0000-4000-8000-000000000009',
  'a7000000-0000-4000-8000-0000000000a1', 'a70e0000-0000-4000-8000-0000000000a1', 2, 30, 'kg', 8, 0) $$, '23514',
  'new row for relation "strength_sets" violates check constraint "strength_sets_effort_range"',
  'T-241 the database refuses effort 0');
select throws_ok($$ update public.strength_sets set effort = 11 where id = 'a75e0000-0000-4000-8000-000000000091' $$, '23514',
  'new row for relation "strength_sets" violates check constraint "strength_sets_effort_range"',
  'T-241 the database refuses effort 11');

-- Another client's session is not writable (T-018, BR-046).
select is(tap.revise(:o, tap.op(40), tap.sid_session(1), 3, jsonb_build_array(tap.mkset(1, 1, '{"effort": 3}', :exo)))
  #>> '{error,kind}', 'not_found', 'T-018 BR-046 another client''s session is not_found');
select is(tap.col(tap.sid_session(1), 'effort'), '[null, 9, 7, 5, null]'::jsonb, 'T-018 the owner''s ratings are unchanged');
select is(tap.as_role('authenticated', :o, format($$ update public.strength_sets set effort = 3 where session_id = %L$$,
  tap.sid_session(1)))->>'sqlstate', '42501', 'T-018 a direct update of the rating by a client role is refused');

select * from finish();
rollback;
