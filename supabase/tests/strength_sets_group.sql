-- Superset group on sets (Task 235, PT-433; F-049 neighbours, PF-116), migration 20261222040100:
-- `strength_sets.group_id`, `private.strength_set_extras_invalid`, and the group carried by `strength_finish_session`
-- and `strength_revise_session`. Existing sets read a null group and keep their values and order; a finish and a
-- revise store a given group id; a revise without the key keeps it and null clears it; a malformed value is `invalid`
-- field `sets` code `invalid_set` with the position; a group id already used by another session of the client is
-- `group_of_another_session`; another client's session is never touched (T-018, BR-046); an older payload without the
-- key still saves (T-204, T-203). Synthetic accounts only (FX-01, FX-04).
begin;
\ir _helpers.psql
select plan(31);

select tap.new_account('a5000000-0000-4000-8000-0000000000a1', 'group-owner@example.test');
select tap.new_account('a5000000-0000-4000-8000-0000000000a2', 'group-other@example.test');
\set c '''a5000000-0000-4000-8000-0000000000a1'''
\set o '''a5000000-0000-4000-8000-0000000000a2'''
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('a50e0000-0000-4000-8000-0000000000a1', 'a5000000-0000-4000-8000-0000000000a1', 'Ramat cu haltera', 'ramat cu haltera'),
  ('a50e0000-0000-4000-8000-0000000000a2', 'a5000000-0000-4000-8000-0000000000a2', 'Ramat cu haltera', 'ramat cu haltera');
\set ex '''a50e0000-0000-4000-8000-0000000000a1'''
\set exo '''a50e0000-0000-4000-8000-0000000000a2'''

create function tap.st(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql) -> 'value';
$$;
-- Set number p_n of a test as a uuid.
create function tap.sid(p_n int) returns uuid language sql immutable as $$
  select ('a55e0000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
create function tap.mkset(p_n int, p_pos int, p_extra jsonb default '{}'::jsonb, p_ex uuid default 'a50e0000-0000-4000-8000-0000000000a1')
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
  select ('a5500000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
create function tap.op(p_n int) returns uuid language sql immutable as $$
  select ('a50f0000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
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

\set g1 '''a5a50000-0000-4000-8000-000000000091'''
\set g2 '''a5a50000-0000-4000-8000-000000000092'''

-- Existing sets (written without the column) read a null group and keep values and order.
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
  values (tap.sid_session(9), :c, '2026-12-01', 'Europe/Bucharest', 'logged', tap.op(900));
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps) values
  (tap.sid(91), tap.sid_session(9), :c, :ex, 1, 30, 'kg', 8), (tap.sid(92), tap.sid_session(9), :c, :ex, 2, 32.5, 'kg', 6);
select is(tap.col(tap.sid_session(9), 'group_id'), '[null, null]'::jsonb, 'T-203 existing sets read a null group');
select is(tap.col(tap.sid_session(9), 'load_value'), '[30, 32.5]'::jsonb, 'T-203 existing sets keep their loads');
select is(tap.col(tap.sid_session(9), 'position'), '[1, 2]'::jsonb, 'T-203 existing sets keep their order');

-- A finish stores the given group id; a set without the key has no group; the order is kept as sent.
select is(tap.finish(:c, tap.op(1), tap.sid_session(1), jsonb_build_array(
  tap.mkset(1, 1, jsonb_build_object('groupId', :g1::text)), tap.mkset(2, 2, jsonb_build_object('groupId', :g1::text)),
  tap.mkset(3, 3))) #>> '{ok}', 'true', 'T-235 a finish with a group on two sets is saved');
select is(tap.col(tap.sid_session(1), 'group_id'), jsonb_build_array(:g1::text, :g1::text, null),
  'T-235 the finish stores the group on the two sets and none on the third');
select is(tap.col(tap.sid_session(1), 'position'), '[1, 2, 3]'::jsonb, 'T-235 grouping never changes a set''s position');
select is(tap.col(tap.sid_session(1), 'load_value'), '[30, 30, 30]'::jsonb, 'T-235 grouping never changes a set''s value');
select is(tap.finish(:c, tap.op(2), tap.sid_session(2), jsonb_build_array(tap.mkset(4, 1))) #>> '{ok}', 'true',
  'T-204 an older payload without the key still saves');
select is(tap.col(tap.sid_session(2), 'group_id'), '[null]'::jsonb, 'T-204 the older payload stores no group');
select is(tap.finish(:c, tap.op(3), tap.sid_session(3), jsonb_build_array(tap.mkset(5, 1, '{"groupId": null}'))) #>> '{ok}', 'true',
  'T-235 an explicit null group is accepted on a finish');
select is(tap.col(tap.sid_session(3), 'group_id'), '[null]'::jsonb, 'T-235 an explicit null stores no group');

-- A revise without the key keeps the group; null clears it; a given id sets it.
select is(tap.revise(:c, tap.op(10), tap.sid_session(1), 1, jsonb_build_array(tap.mkset(1, 1), tap.mkset(2, 2), tap.mkset(3, 3)))
          #>> '{ok}', 'true', 'T-235 a revise without the key is saved');
select is(tap.col(tap.sid_session(1), 'group_id'), jsonb_build_array(:g1::text, :g1::text, null),
  'T-235 a revise without the key keeps every stored group');
select is(tap.revise(:c, tap.op(11), tap.sid_session(1), 2, jsonb_build_array(
  tap.mkset(1, 1, '{"groupId": null}'), tap.mkset(2, 2), tap.mkset(3, 3, jsonb_build_object('groupId', :g2::text))))
  #>> '{value,revision}', '3', 'T-235 a revise with null and a new group is saved at revision 3');
select is(tap.col(tap.sid_session(1), 'group_id'), jsonb_build_array(null, :g1::text, :g2::text),
  'T-235 null clears the first set, the second keeps its group, the third takes the new one');
select is(tap.revise(:c, tap.op(12), tap.sid_session(1), 3, jsonb_build_array(
  tap.mkset(1, 1, jsonb_build_object('groupId', :g1::text)), tap.mkset(2, 2, jsonb_build_object('groupId', :g1::text)),
  tap.mkset(3, 3, jsonb_build_object('groupId', :g1::text)))) #>> '{ok}', 'true',
  'T-235 a group id may be reused inside its own session');

-- Malformed values: invalid_set with the position; nothing is stored.
create temp table before_bad as select tap.sessions_of(:c) as n;
select is(tap.finish(:c, tap.op(20), tap.sid_session(4), jsonb_build_array(tap.mkset(6, 1),
  tap.mkset(7, 2, '{"groupId": "not-a-uuid"}'))) #> '{error}',
  '{"kind": "invalid", "field": "sets", "code": "invalid_set", "position": 2}'::jsonb, 'T-235 a malformed group id names its position');
select is(tap.finish(:c, tap.op(21), tap.sid_session(4), jsonb_build_array(tap.mkset(6, 1, '{"groupId": 5}'))) #> '{error}',
  '{"kind": "invalid", "field": "sets", "code": "invalid_set", "position": 1}'::jsonb, 'T-235 a group id that is not text is refused');
select is(tap.sessions_of(:c), (select n from before_bad), 'T-235 the refused finishes stored no session');
select is(tap.revise(:c, tap.op(22), tap.sid_session(1), 4, jsonb_build_array(tap.mkset(1, 1, '{"groupId": "x"}'),
  tap.mkset(2, 2), tap.mkset(3, 3))) #>> '{error,code}', 'invalid_set', 'T-235 a malformed group id is refused on a revise');
select is(tap.col(tap.sid_session(1), 'group_id'), jsonb_build_array(:g1::text, :g1::text, :g1::text),
  'T-235 the refused revise changed no group');
select is((select revision from public.strength_sessions where id = tap.sid_session(1)), 4, 'T-235 the refused revise bumped no revision');

-- A group id of another session of the same client is refused with the position of the first such set.
select is(tap.finish(:c, tap.op(23), tap.sid_session(5), jsonb_build_array(tap.mkset(8, 1),
  tap.mkset(9, 2, jsonb_build_object('groupId', :g1::text)))) #> '{error}',
  '{"kind": "invalid", "field": "sets", "code": "group_of_another_session", "position": 2}'::jsonb,
  'T-235 a group id used by another session of the client is group_of_another_session');
select is(tap.sessions_of(:c), (select n from before_bad), 'T-235 the refused finish stored no session');
select is(tap.revise(:c, tap.op(24), tap.sid_session(2), 1, jsonb_build_array(
  tap.mkset(4, 1, jsonb_build_object('groupId', :g1::text)))) #>> '{error,code}', 'group_of_another_session',
  'T-235 the same refusal on a revise of another session');
select is(tap.col(tap.sid_session(2), 'group_id'), '[null]'::jsonb, 'T-235 the refused revise stored no group');

-- Another client: the same id is free for her, and her calls never touch the owner's sessions (T-018, BR-046).
select is(tap.finish(:o, tap.op(30), tap.sid_session(6), jsonb_build_array(
  tap.mkset(11, 1, jsonb_build_object('groupId', :g1::text), :exo))) #>> '{ok}', 'true',
  'T-235 a group id is scoped to the client: another client may use the same id');
select is(tap.revise(:o, tap.op(31), tap.sid_session(1), 4, jsonb_build_array(
  tap.mkset(1, 1, '{"groupId": null}', :exo))) #>> '{error,kind}', 'not_found', 'T-018 BR-046 another client''s session is not_found');
select is(tap.col(tap.sid_session(1), 'group_id'), jsonb_build_array(:g1::text, :g1::text, :g1::text),
  'T-018 the owner''s groups are unchanged by the other client');
select is(tap.as_role('authenticated', :o, format($$ update public.strength_sets set group_id = null where session_id = %L$$,
  tap.sid_session(1)))->>'sqlstate', '42501', 'T-018 a direct update of a group by a client role is refused');

-- The index serves the owner's group reads (T-199): client first, only grouped rows.
select is((select indexdef like '%(client_id, group_id) WHERE (group_id IS NOT NULL)' from pg_indexes
           where schemaname = 'public' and indexname = 'strength_sets_client_group'), true,
  'T-199 strength_sets_client_group is led by client_id and holds grouped sets only');

select * from finish();
rollback;
