-- Truly concurrent command pairs (Tasks 803, 204, 937, 940; audit P1-68): the advisory and row locks, which a single
-- rolled-back session cannot exercise. dblink opens two more sessions on the local stack (never a remote database). The
-- first runs its command and stays uncommitted, the second must wait for it, then the first commits.
-- What those sessions write is committed, so the file removes its synthetic accounts before and after itself; that
-- cleanup also removes their measurement events, with the append-only trigger off for that one statement.
begin;
\ir _helpers.psql
create extension if not exists dblink with schema extensions;
select plan(22);

create function tap.connect(p_name text) returns integer language plpgsql as $$
declare v_pid integer;
begin
  -- The server's own network address, so the password of the local stack is asked for (dblink refuses trust logins).
  -- Over a local socket (sql-test-summary.sh) there is no address, so the database container's name is used.
  perform extensions.dblink_connect(p_name, format(
    'host=%s port=%s dbname=%s user=postgres password=postgres',
    coalesce(host(inet_server_addr()), 'supabase_db_reps'),
    coalesce(inet_server_port(), current_setting('port')::integer), current_database()));
  perform extensions.dblink_exec(p_name, 'set statement_timeout = ''20s''');
  select t.pid into v_pid from extensions.dblink(p_name, 'select pg_backend_pid()') t(pid integer);
  return v_pid;
end $$;

select tap.connect('adm') as adm_pid, tap.connect('one') as one_pid, tap.connect('two') as two_pid \gset

create function tap.sql(p_statement text) returns text language sql as $$
  select extensions.dblink_exec('adm', p_statement) $$;
create function tap.one(p_conn text, p_sql text) returns jsonb language sql as $$
  select t.v from extensions.dblink(p_conn, p_sql) t(v jsonb) $$;
create function tap.sign_in(p_conn text, p_sub uuid) returns text language sql as $$
  select extensions.dblink_exec(p_conn, format('reset role; set request.jwt.claim.sub = %L; set role authenticated', p_sub)) $$;
create function tap.cmd(p_sub uuid, p_call text) returns jsonb language sql as $$
  select tap.sign_in('one', p_sub);
  select tap.one('one', 'select ' || p_call);
$$;
create function tap.count_of(p_sql text) returns bigint language sql as $$
  select t.n from extensions.dblink('adm', p_sql) t(n bigint) $$;

-- Runs `p_first` in an open transaction, sends `p_second` from another session, records whether it waited on the first,
-- commits the first and returns {"first", "second", "waited"}. A second call that fails answers null.
create function tap.race(p_sub1 uuid, p_first text, p_sub2 uuid, p_second text, p_one_pid integer, p_two_pid integer)
returns jsonb language plpgsql as $$
declare v_first jsonb; v_second jsonb; v_waited boolean := false;
begin
  perform tap.sign_in('one', p_sub1);
  perform tap.sign_in('two', p_sub2);
  perform extensions.dblink_exec('one', 'begin');
  v_first := tap.one('one', 'select ' || p_first);
  perform extensions.dblink_send_query('two', 'select ' || p_second);
  for i in 1 .. 250 loop
    v_waited := p_one_pid = any (pg_blocking_pids(p_two_pid));
    exit when v_waited or extensions.dblink_is_busy('two') = 0;
    perform pg_sleep(0.02);
  end loop;
  perform extensions.dblink_exec('one', 'commit');
  select t.v into v_second from extensions.dblink_get_result('two', false) t(v jsonb);
  perform t.v from extensions.dblink_get_result('two', false) t(v jsonb);   -- drains the connection
  return jsonb_build_object('first', v_first, 'second', v_second, 'waited', v_waited);
end $$;

-- Synthetic accounts (FX-01), committed for the other sessions.
create function tap.cleanup() returns text language sql as $f$ select tap.sql($q$do $do$
declare ids uuid[] := array['cc000000-0000-4000-8000-0000000000a1', 'cc000000-0000-4000-8000-0000000000a2',
                            'cc000000-0000-4000-8000-0000000000a3', 'cc000000-0000-4000-8000-0000000000a4']::uuid[];
  i uuid;
begin
  foreach i in array ids loop
    perform private.delete_account(i);
  end loop;
  alter table public.measurement_events disable trigger measurement_events_append_only;
  delete from public.measurement_events where actor_id = any (ids) or client_id = any (ids);
  alter table public.measurement_events enable trigger measurement_events_append_only;
end $do$$q$) $f$;
select tap.cleanup();
select tap.sql($$
  insert into auth.users (id, email, aud, role)
  select ('cc000000-0000-4000-8000-0000000000a' || n)::uuid, 'race-' || n || '@example.test', 'authenticated', 'authenticated'
    from generate_series(1, 4) n;
  insert into public.identity_health_consents (account_id, text_version, created_operation_id)
  select ('cc000000-0000-4000-8000-0000000000a' || n)::uuid, private.health_consent_version(), gen_random_uuid()
    from generate_series(1, 4) n;
$$);
\set a '''cc000000-0000-4000-8000-0000000000a1'''
\set b '''cc000000-0000-4000-8000-0000000000a2'''
\set c '''cc000000-0000-4000-8000-0000000000a3'''
\set d '''cc000000-0000-4000-8000-0000000000a4'''

-- Task 803: one open fast per account.
create temp table r as select tap.race(:a, $$public.food_start_fast(gen_random_uuid(), '2026-12-01T18:00:00Z')$$,
  :a, $$public.food_start_fast(gen_random_uuid(), '2026-12-01T19:00:00Z')$$, :one_pid, :two_pid) v;
select ok((select (v ->> 'waited')::boolean from r), '803 a second start waits for the first');
select is((select v #>> '{second,error,kind}' from r), 'already_open', '803 and then sees its open fast');
select is(tap.count_of(format('select count(*) from public.food_fasts where client_id = %L and ended_at is null', :a)),
  1::bigint, '803 one fast is open');

select v #>> '{first,value,id}' as fast from r \gset
select tap.cmd(:a, format($$public.food_revise_fast(gen_random_uuid(), %L, 1, '2026-12-01T18:00:00Z', '2026-12-02T08:00:00Z')$$,
  :'fast'));
create temp table r2 as select tap.race(:a, $$public.food_start_fast(gen_random_uuid(), '2026-12-02T18:00:00Z')$$,
  :a, format($$public.food_revise_fast(gen_random_uuid(), %L, 2, '2026-12-01T18:00:00Z', null)$$, :'fast'),
  :one_pid, :two_pid) v;
select ok((select (v ->> 'waited')::boolean from r2), '803 a reopen waits for a start');
select is((select v #>> '{second,error,kind}' from r2), 'already_open', '803 and is refused, not a unique violation');

-- Task 204: food_replace_energy_only and a concurrent delete of the meal slot the replacement inherits.
select tap.cmd(:a, $$public.food_save_meal_slots(gen_random_uuid(),
  '{"baseRevision": 1, "slots": [{"label": "Prima"}, {"label": "A doua"}, {"label": "Rest"}]}'::jsonb)$$) as slots \gset
select :'slots'::jsonb #>> '{value,slots,0,id}' as s1, :'slots'::jsonb #>> '{value,slots,1,id}' as s2,
  :'slots'::jsonb #>> '{value,slots,2,id}' as s3, :'slots'::jsonb #>> '{value,revision}' as rev \gset
create function tap.gustare(p_slot text) returns text language sql as $$
  select format('public.food_save_entry(gen_random_uuid(), %L::jsonb)', jsonb_build_object('route', 'energy_only',
    'foodName', 'Gustare', 'labelEnergyValue', '180', 'energyUnit', 'kcal', 'basis', 'whole_portion',
    'wholePortionConfirmed', true, 'mealSlotId', p_slot, 'journalDate', '2026-12-01', 'entryZone', 'Europe/Bucharest')) $$;
create function tap.replace(p_entry text) returns text language sql as $$
  select format('public.food_replace_energy_only(gen_random_uuid(), %L, 1, %L::jsonb)', p_entry, jsonb_build_object(
    'foodName', 'Gustare', 'labelEnergyValue', '200', 'energyUnit', 'kcal', 'basis', 'per_100_g',
    'portionQuantity', '100', 'portionMeasure', 'g', 'journalDate', '2026-12-01', 'entryZone', 'Europe/Bucharest')) $$;
create function tap.keep(p_revision text, p_ids text[]) returns text language sql as $$
  select format('public.food_save_meal_slots(gen_random_uuid(), %L::jsonb)', jsonb_build_object(
    'baseRevision', p_revision::integer,
    'slots', (select jsonb_agg(jsonb_build_object('id', i, 'label', 'Slot ' || n) order by n)
                from unnest(p_ids) with ordinality u(i, n)))) $$;
create function tap.slot_of(p_entry text) returns bigint language sql as $$
  select tap.count_of(format('select count(*) from public.food_entry_details where entry_id = %L and meal_slot_id is not null',
    p_entry)) $$;

select tap.cmd(:a, tap.gustare(:'s1')) #>> '{value,id}' as e1, tap.cmd(:a, tap.gustare(:'s2')) #>> '{value,id}' as e2 \gset
-- Delete first: the replacement waits, finds the slot gone and is saved without one.
create temp table r3 as select tap.race(:a, tap.keep(:'rev', array[:'s2', :'s3']), :a, tap.replace(:'e1'),
  :one_pid, :two_pid) v;
select ok((select (v ->> 'waited')::boolean from r3), '204 the replacement waits for the slot delete');
select is((select v #>> '{second,ok}' from r3), 'true', '204 then succeeds');
select is(tap.slot_of((select v #>> '{second,value,replacement,id}' from r3)), 0::bigint, '204 without the deleted slot');
-- Replacement first: the delete waits for it, then clears the slot of the new entry.
select (select v #>> '{first,value,revision}' from r3) as rev2 \gset
create temp table r4 as select tap.race(:a, tap.replace(:'e2'), :a, tap.keep(:'rev2', array[:'s3']),
  :one_pid, :two_pid) v;
select ok((select (v ->> 'waited')::boolean from r4), '204 a slot delete waits for the replacement that inherits it');
select is((select jsonb_build_array(v #>> '{first,ok}', v #>> '{second,ok}') from r4), '["true", "true"]'::jsonb,
  '204 both succeed');
select is(tap.slot_of((select v #>> '{first,value,replacement,id}' from r4)), 0::bigint,
  '204 and the deleted slot is cleared');

-- Task 937: a friend request against a block, and two blocks by one person.
create function tap.link(p_from uuid, p_to uuid) returns text language plpgsql as $$
declare v_code text; v_id text;
begin
  v_code := tap.cmd(p_to, 'public.social_get_friend_code(gen_random_uuid())') #>> '{value,code}';
  v_id := tap.cmd(p_from, format('public.social_request_friend(gen_random_uuid(), %L, true)', v_code))
    #>> '{value,friendshipId}';
  perform tap.cmd(p_to, format('public.social_accept_friend(gen_random_uuid(), %L, true)', v_id));
  return v_id;
end $$;
select tap.link(:a, :b) as ab, tap.link(:c, :d) as cd \gset
select tap.cmd(:a, 'public.social_get_friend_code(gen_random_uuid())') #>> '{value,code}' as code_a \gset
create temp table r5 as select tap.race(:a, format('public.social_block_friend(gen_random_uuid(), %L)', :'ab'),
  :b, format('public.social_request_friend(gen_random_uuid(), %L, true)', :'code_a'), :one_pid, :two_pid) v;
select ok((select (v ->> 'waited')::boolean from r5), '937 a request waits for a block of the same pair');
select is((select v #>> '{second,error,kind}' from r5), 'not_found', '937 the block wins');
select is(tap.count_of(format('select count(*) from public.social_friendships where account_id in (%L, %L)', :a, :b)),
  0::bigint, '937 no link is left or made');

create temp table r6 as select tap.race(:c, format('public.social_block_friend(gen_random_uuid(), %L)', :'cd'),
  :c, format('public.social_block_friend(gen_random_uuid(), %L)', :'cd'), :one_pid, :two_pid) v;
select is((select jsonb_build_array(v ->> 'waited', v #>> '{first,ok}', v #>> '{second,error,kind}') from r6),
  '["true", "true", "not_found"]'::jsonb, '937 a second block waits and finds no link');
select is(tap.count_of(format('select count(*) from public.social_blocks where account_id in (%L, %L)', :c, :d)),
  2::bigint, '937 one block pair');

-- Task 940: deleting a circle while an event is logged, in both orders.
select tap.cmd(:a, 'public.consent_create_circle(gen_random_uuid(), ''mama'')') #>> '{value,circleId}' as k1,
       tap.cmd(:a, 'public.consent_create_circle(gen_random_uuid(), ''mama'')') #>> '{value,circleId}' as k2 \gset
create function tap.log(p_circle text) returns text language sql as $$
  select format($f$public.feeding_log_event(gen_random_uuid(), %L, 'feeding', '2026-12-01T10:00:00Z')$f$, p_circle) $$;
create function tap.drop_circle(p_circle text) returns text language sql as $$
  select format('public.consent_delete_circle(gen_random_uuid(), %L)', p_circle) $$;
create temp table r7 as select tap.race(:a, tap.log(:'k1'), :a, tap.drop_circle(:'k1'), :one_pid, :two_pid) v;
select is((select jsonb_build_array(v ->> 'waited', v #>> '{first,ok}', v #>> '{second,ok}') from r7),
  '["true", "true", "true"]'::jsonb, '940 the delete waits for the event, with no deadlock');
create temp table r8 as select tap.race(:a, tap.drop_circle(:'k2'), :a, tap.log(:'k2'), :one_pid, :two_pid) v;
select is((select jsonb_build_array(v ->> 'waited', v #>> '{first,ok}', v #>> '{second,error,kind}') from r8),
  '["true", "true", "not_found"]'::jsonb, '940 an event waits for the delete and then answers not_found');
select is(tap.count_of(format('select count(*) from public.consent_circle_events where actor_id = %L', :a)),
  0::bigint, '940 no event outlives its circle');

-- Audit P1-68: two first writes of one row.
select tap.cmd(:a, $$public.strength_create_exercise(gen_random_uuid(), 'Ramat sintetic')$$) #>> '{value,exercise,id}' as ex \gset
create function tap.timer(p_exercise text, p_seconds int) returns text language sql as $$
  select format('public.strength_set_rest_timer(gen_random_uuid(), %L, 0, true, %s)', p_exercise, p_seconds) $$;
create temp table r9 as select tap.race(:a, tap.timer(:'ex', 60), :a, tap.timer(:'ex', 90), :one_pid, :two_pid) v;
select ok((select (v ->> 'waited')::boolean from r9), 'P1-68 the second first write waits');
select is((select v #>> '{second,error,kind}' from r9), 'stale_revision', 'P1-68 and does not overwrite the first');

select tap.cleanup();
select is(tap.count_of($$select count(*) from auth.users where email like 'race-%@example.test'$$), 0::bigint,
  'the committed accounts are removed');

select extensions.dblink_disconnect(c) from unnest(array['adm', 'one', 'two']) c;
select * from finish();
rollback;
