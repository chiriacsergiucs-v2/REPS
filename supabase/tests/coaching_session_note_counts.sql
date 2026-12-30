-- C-CH-24, migration 20261231420000: coaching_session_note_counts answers how many notes the caller can read on each
-- session, never their text: the client and the author trainer, and nobody else. Synthetic accounts only (FX-02, FX-04).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(11);

create temp table published as
  select tap.publish(:t, '7e0f0000-0000-4000-8000-000000000421', tap.s('c2', 8), 1, 'Unu') as r
  union all select tap.publish(:t, '7e0f0000-0000-4000-8000-000000000422', tap.s('c2', 8), 1, 'Doi')
  union all select tap.publish(:t, '7e0f0000-0000-4000-8000-000000000423', tap.s('c2', 7), 1, 'Trei');

create function tap.counts(p_sub uuid, p_ids uuid[]) returns jsonb language sql as $$
  select coalesce(jsonb_object_agg(e ->> 'sessionId', (e -> 'noteCount')), '{}')
  from jsonb_array_elements(tap.call(p_sub, format('select public.coaching_session_note_counts(%L::uuid[])', p_ids))) e $$;
\set both 'array[tap.s(''c2'', 8), tap.s(''c2'', 7), tap.s(''c3'', 8)]'
create temp table expected as select jsonb_build_object(tap.s('c2', 8), 2, tap.s('c2', 7), 1) as c;

select is((select count(*) from published where r ->> 'ok' = 'true'), 3::bigint, 'three notes are published');
select is(tap.as_role('anon', null, 'select public.coaching_session_note_counts(array[]::uuid[])') ->> 'sqlstate', '42501',
  'T-020 anon cannot count notes');
select is(tap.counts(:c2, :both), (select c from expected), 'the client counts the notes of each session that has one');
select is(tap.counts(:t, :both), (select c from expected), 'the author trainer counts the same while shared');
select is(tap.counts(:c2, array[tap.s('c2', 7)]), jsonb_build_object(tap.s('c2', 7), 1), 'only the asked sessions');
select is(tap.call(:c2, 'select public.coaching_session_note_counts(array[]::uuid[])'), '[]'::jsonb,
  'no session asked answers []');
select is((select array_agg(distinct k order by k) from jsonb_array_elements(tap.call(:c2,
    format('select public.coaching_session_note_counts(%L::uuid[])', array[tap.s('c2', 8)]))) e, jsonb_object_keys(e) k),
  array['noteCount', 'sessionId'], 'the answer holds no note text');
select is(tap.counts(:t2, :both), '{}'::jsonb, 'T-013 an unconnected trainer counts nothing');
select is(tap.counts(:c3, :both), '{}'::jsonb, 'T-018 another athlete counts nothing');
select tap.revoke_workouts(:c2, :r2);
select is(tap.counts(:t, :both), '{}'::jsonb, 'D-349 after revocation the author counts nothing');
select is(tap.counts(:c2, :both), (select c from expected), 'the client keeps the counts');

select * from finish();
rollback;
