-- Perceived effort in the trainer reads (Task 242, PT-440; PF-118), migration 20261227010000: `effort` in
-- `strength_list_client_sessions` and `strength_get_client_session`. A trainer with the current workouts grant reads the
-- set's `effort` (null when unrated); without the grant or after revocation the read answers empty or null like a
-- missing id (T-010, T-013, D-424); the trainer cannot write `strength_sets` (T-014, BR-046). Synthetic accounts only
-- (FX-02, FX-04): C2 shares workouts with T (relationship R2), C3 does not.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(18);

-- C2's 8 Dec session holds two sets (30 kg x 10 and 32,5 kg x 8): the first is rated 7, the second is unrated.
-- C3 rates its first set 4 on a session the trainer is not granted.
update public.strength_sets set effort = 7
  where session_id = tap.s('c2', 8) and position = 1;
update public.strength_sets set effort = 4
  where session_id = tap.s('c3', 8) and position = 1;

create function tap.efforts_of_list(p_sub uuid, p_client uuid, p_day text) returns jsonb language sql as $$
  select coalesce(jsonb_agg(t -> 'effort' order by (t ->> 'position')::int), '[]')
  from jsonb_array_elements(tap.list(p_sub, p_client)) s, jsonb_array_elements(s -> 'sets') t
  where s ->> 'sessionDate' = p_day $$;
create function tap.efforts_of_get(p_sub uuid, p_session uuid) returns jsonb language sql as $$
  select coalesce(jsonb_agg(t -> 'effort' order by (t ->> 'position')::int), '[]')
  from jsonb_array_elements(tap.get(p_sub, p_session) -> 'sets') t $$;

-- Authorization first.
select is(tap.as_role('anon', null, format($$ select public.strength_list_client_sessions(%L::uuid, null, null) $$, :c2))
  ->>'sqlstate', '42501', 'T-020 an anonymous list read is refused');
select is(tap.as_role('anon', null, format($$ select public.strength_get_client_session(%L::uuid) $$, tap.s('c2', 8)))
  ->>'sqlstate', '42501', 'T-020 an anonymous session read is refused');

-- The granted trainer reads the effort of each set; an unrated set is null.
select is(tap.efforts_of_list(:t, :c2, '2026-12-08'), '[7, null]'::jsonb,
  'AC-F003-01 the granted trainer''s list holds the rating 7 and null for the unrated set');
select is(tap.efforts_of_get(:t, tap.s('c2', 8)), '[7, null]'::jsonb,
  'AC-F003-01 the granted trainer''s single-session read holds the same ratings');
select is(tap.efforts_of_list(:t, :c2, '2026-12-07'), '[null]'::jsonb, 'an unrated session reads null, not 0');
select is((select bool_and(t ? 'effort') from jsonb_array_elements(tap.get(:t, tap.s('c2', 8)) -> 'sets') t), true,
  'the key `effort` is present on every set, so an older client sees only an extra key');
select is(tap.get(:t, tap.s('c2', 8)) #>> '{sets,0,loadValue}', '30', 'the other set fields are unchanged');

-- The owner's own reads are unchanged by the trainer read.
select is(tap.call(:c2, format($q$ select jsonb_agg(effort order by position) from public.strength_sets where session_id = %L::uuid $q$,
  tap.s('c2', 8))), '[7, null]'::jsonb, 'the owner reads her own ratings');

-- Without the grant: C3 (workouts not shared), C1 (invitation pending) and an unrelated trainer read nothing.
select is(tap.efforts_of_list(:t, :c3, '2026-12-08'), '[]'::jsonb, 'T-010 without the workouts grant the list holds no rating');
select is(tap.list(:t, :c3), '[]'::jsonb, 'T-010 without the workouts grant the list is empty');
select is(tap.get(:t, tap.s('c3', 8)), 'null'::jsonb, 'T-013 without the workouts grant the session read answers null');
select is(tap.get(:t, gen_random_uuid()), 'null'::jsonb, 'T-013 a missing id answers null, the same as a denied one');
select is(tap.list(:t, :c1), '[]'::jsonb, 'T-010 a pending invitation reads no session');
select is(tap.get(:t2, tap.s('c2', 8)), 'null'::jsonb, 'T-010 an unrelated trainer reads no session of C2');

-- The trainer cannot write the sets (T-014).
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000a1', format($$ update public.strength_sets
  set effort = 9 where session_id = %L$$, tap.s('c2', 8)))->>'sqlstate', '42501', 'T-014 a trainer''s direct update of an effort is refused');
select is(tap.efforts_of_get(:t, tap.s('c2', 8)), '[7, null]'::jsonb, 'T-014 the ratings are unchanged');

-- Revocation: the next read answers empty or null.
select tap.revoke_workouts(:c2, :r2);
select is(tap.list(:t, :c2), '[]'::jsonb, 'T-010 BR-024 after revocation the list is empty');
select is(tap.get(:t, tap.s('c2', 8)), 'null'::jsonb, 'T-013 BR-024 after revocation the session read answers null');

select * from finish();
rollback;
