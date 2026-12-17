-- Denied responses carry no journal content (WP-059): T-013 (a marker scan of every denied body: no journal value,
-- name or count) and T-187 (denied and not-found answers are indistinguishable for another account's ids, D-424).
-- Marker values (FX-07) sit in the protected rows; the assertions are booleans, so no output line carries a marker.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(29);

-- FX-07 markers in the rows the denied requests aim at.
update public.food_entries set food_name = tap.marker(1) where client_id = '7e000000-0000-4000-8000-0000000000c2';
update public.strength_exercises set name = tap.marker(2) where client_id = '7e000000-0000-4000-8000-0000000000c3';
select tap.call(:c3, format('select public.coaching_add_comment(gen_random_uuid(), %L::uuid, %L)', tap.s('c3', 8),
  tap.marker(3)));
create temp table n4 as
  select tap.publish(:t, '7e0f0000-0000-4000-8000-0000000000d1', tap.s('c4', 8), 1, tap.marker(4)) as r;
select tap.revoke_workouts(:c4, :r4);
select tap.call(:t, format('select public.coaching_save_prep_note(gen_random_uuid(), %L::uuid, 0, %L)',
  '7e7e0000-0000-4000-8000-0000000000c2', tap.marker(5)));

-- Every denied answer, as the caller receives it (the function's JSON or the rows of a read).
create temp table denied (name text, body text);
insert into denied values
  ('session list, workouts private', tap.list(:t, :c3)::text),
  ('one session, workouts private', tap.get(:t, tap.s('c3', 8))::text),
  ('one session, revoked', tap.get(:t, tap.s('c4', 8))::text),
  ('food day, nutrition private', tap.food(:t, :c2)::text),
  ('note publication, workouts private',
     tap.publish(:t, '7e0f0000-0000-4000-8000-0000000000d2', tap.s('c3', 8), 1, 'Bine')::text),
  ('note edit after revocation', tap.call(:t, format('select public.coaching_edit_note(gen_random_uuid(), %L::uuid, 1, %L)',
     (select r #>> '{value,id}' from n4), 'Altceva'))::text),
  ('notes view after revocation', tap.call(:t, 'select coalesce(jsonb_agg(v), ''[]'') from public.coaching_session_notes_view v')::text),
  ('comments, workouts private', tap.call(:t, format(
     'select coalesce(jsonb_agg(c), ''[]'') from public.coaching_session_comments c where session_id = %L::uuid',
     tap.s('c3', 8)))::text),
  ('exercise names, workouts private', tap.call(:t, format(
     'select coalesce(jsonb_agg(e), ''[]'') from public.strength_exercises e where client_id = %L::uuid', :c3))::text),
  ('cue read by the client', tap.call(:c2, 'select coalesce(jsonb_agg(p.body), ''[]'') from public.coaching_preparation_notes p')::text),
  ('connection rows of another trainer', tap.call(:t2, 'select coalesce(jsonb_agg(c), ''[]'') from public.consent_my_connections c')::text);

select ok(body is not null, 'T-013 the denied answer is a value: ' || name) from denied order by name;
select ok(position('REPS-MARKER' in body) = 0, 'T-013 AC-F003-02 no journal content in: ' || name) from denied order by name;
select is((select count(*) from denied where body is null or body not in ('[]', 'null', '{"ok": false, "error": {"kind": "denied"}}')),
  0::bigint, 'T-013 every denied answer is empty or the bare denial, so it carries no count or name');

-- T-187: another account's ids answer exactly as ids that do not exist.
select is(tap.get(:t2, tap.s('c2', 8)), tap.get(:t2, gen_random_uuid()),
  'T-187 D-424 a session of another account reads as a missing one');
select is(tap.publish(:t2, gen_random_uuid(), tap.s('c2', 8), 1, 'Bine'),
          tap.publish(:t2, gen_random_uuid(), gen_random_uuid(), 1, 'Bine'),
  'T-187 a note on another account''s session is refused as on a missing session');
select is(tap.call(:t2, format('select public.coaching_edit_note(gen_random_uuid(), %L::uuid, 1, ''x'')',
            (select r #>> '{value,id}' from n4))),
          tap.call(:t2, 'select public.coaching_edit_note(gen_random_uuid(), gen_random_uuid(), 1, ''x'')'),
  'T-187 editing another trainer''s note is refused as editing a missing note');
select is(tap.call(:t2, format('select public.coaching_add_comment(gen_random_uuid(), %L::uuid, ''x'')', tap.s('c2', 8))),
          tap.call(:t2, 'select public.coaching_add_comment(gen_random_uuid(), gen_random_uuid(), ''x'')'),
  'T-187 commenting on another account''s session is refused as on a missing session');
select is(tap.call(:t2, format('select public.coaching_set_prep_note_hidden(gen_random_uuid(), %L::uuid, 1, true)',
            '7e7e0000-0000-4000-8000-0000000000c2')),
          tap.call(:t2, 'select public.coaching_set_prep_note_hidden(gen_random_uuid(), gen_random_uuid(), 1, true)'),
  'T-187 another pair''s cue is refused as a missing cue');
select is(tap.food(:t2, :c2), tap.food(:t2, gen_random_uuid()),
  'T-187 another account''s food day reads as the day of an unknown account');

select * from finish();
rollback;
