-- Trainer session notes (WP-055; F-022, F-013): T-038, T-040, T-100, T-101, T-102 (the revocation committed before
-- the publication request), T-103, T-104, T-105, T-106, T-107 (server half), T-108, T-233, C-CH-04 and C-CH-13 (unread notes, G-001). Synthetic
-- accounts (FX-02, FX-04). T-228 (two database connections at once) runs in tests/integration/coaching-race.test.ts.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(50);

create function tap.notes(p_sub uuid, p_session uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format($q$ select coalesce(jsonb_agg(jsonb_build_object('body', body, 'author',
    author_display_name, 'changed', workout_changed_after_note, 'edited', edited_at is not null)
    order by first_published_at), '[]') from public.coaching_session_notes_view where session_id = %L::uuid $q$,
    p_session));
$$;
create function tap.edit(p_sub uuid, p_op uuid, p_note uuid, p_base int, p_body text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_edit_note(%L::uuid, %L::uuid, %L::int, %L)',
    p_op, p_note, p_base, p_body));
$$;
create temp table base_notes as select count(*) as n from public.coaching_session_notes;
create function tap.note_rows() returns bigint language sql as
  $$ select count(*) - (select n from base_notes) from public.coaching_session_notes $$;

-- T-100 / AC-F022-01: the trainer publishes "+2 repetări la 30 kg"; the client reads text, author and time.
create temp table n1 as
  select tap.publish(:t, '7e0f0000-0000-4000-8000-0000000000e1', tap.s('c2', 8), 1, '  +2 repetări la 30 kg ') as r;
grant select on n1 to authenticated;
select is((select r #>> '{ok}' from n1), 'true', 'T-100 C-CH-01 the note is published');
select is((select r #>> '{value,body}' from n1), '+2 repetări la 30 kg', 'T-100 the stored text is trimmed');
select is((select r #>> '{value,authorName}' from n1), 'Alex', 'T-100 the answer carries the author''s name');
select ok((select (r #>> '{value,firstPublishedAt}') is not null from n1), 'T-100 the answer carries the publication time');
select is(tap.notes(:c2, tap.s('c2', 8)),
  '[{"body": "+2 repetări la 30 kg", "author": "Alex", "changed": false, "edited": false}]',
  'T-100 AC-F022-01 the client reads the note with the trainer''s name');

-- T-038 / AC-F013-01: one note_published event with the ids, in the same transaction.
select is(tap.events('note_published'), 1::bigint, 'T-038 one note_published event');
select is((select jsonb_build_object('t', trainer_id, 'c', client_id, 's', session_id, 'n', note_id)
           from public.measurement_events where event_type = 'note_published' and note_id = (select (r #>> '{value,id}')::uuid from n1)),
  jsonb_build_object('t', '7e000000-0000-4000-8000-0000000000a1'::uuid, 'c', '7e000000-0000-4000-8000-0000000000c2'::uuid,
    's', tap.s('c2', 8), 'n', (select (r #>> '{value,id}')::uuid from n1)),
  'T-038 BR-044 the event holds the trainer, client, session and note ids');
select is((select attrs from public.measurement_events where event_type = 'note_published'
           and note_id = (select (r #>> '{value,id}')::uuid from n1)), '{"sharing_state": "shared"}',
  'T-038 the event holds no note text');

-- T-104 / AC-F022-05: a retry with the same operation id gives one note and one event.
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-0000000000e1', tap.s('c2', 8), 1, '  +2 repetări la 30 kg ') #>> '{value,id}',
  (select r #>> '{value,id}' from n1), 'T-104 the retry answers the first note');
select is(tap.note_rows(), 1::bigint, 'T-104 BR-019 one note stored');
select is(tap.events('note_published'), 1::bigint, 'T-104 one publication event');

-- T-107 / BR-028: whitespace-only text is refused; nothing stored.
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-0000000000e2', tap.s('c2', 8), 1, '   ') #>> '{error,field}', 'body',
  'T-107 the server refuses whitespace-only text');
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-0000000000e3', tap.s('c2', 8), null, 'Bine') #>> '{error,field}',
  'reviewedRevision', 'T-107 RV2-009 the reviewed revision is required');
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-0000000000e4', tap.s('c2', 8), 2, 'Bine') #>> '{error,code}',
  'out_of_range', 'D-326 a reviewed revision above the session''s is refused');

-- T-108: the author is the session's subject; the table is not writable by clients.
select is((select trainer_id from public.coaching_session_notes where id = (select (r #>> '{value,id}')::uuid from n1)),
  '7e000000-0000-4000-8000-0000000000a1'::uuid, 'T-108 BR-028 the author is the authenticated actor');
select is(tap.as_role('authenticated', :t, format($q$ insert into public.coaching_session_notes (session_id, client_id,
  trainer_id, relationship_id, grant_version_id, body, reviewed_revision, publish_operation_id)
  select %L::uuid, %L::uuid, %L::uuid, %L::uuid, id, 'x', 1, gen_random_uuid() from public.consent_grant_versions limit 1 $q$,
  tap.s('c2', 8), :c2, :t2, :r2)) ->> 'sqlstate', '42501', 'T-108 TH-008 a direct insert naming another author is refused');
select is(tap.as_role('authenticated', :t, format('update public.coaching_session_notes set trainer_id = %L::uuid', :t2))
          ->> 'sqlstate', '42501', 'T-108 TH-007 a direct update is refused');

-- T-101 / AC-F022-02: workouts private: denied, no note stored, one denial event.
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-0000000000e5', tap.s('c3', 8), 1, 'Bine') #>> '{error,kind}', 'denied',
  'T-101 workouts private: publication denied');
select is(tap.note_rows(), 1::bigint, 'T-101 AC-F022-02 nothing stored');
select is(tap.events('note_publication_denied'), 1::bigint, 'T-101 one note_publication_denied event');

-- T-106: a session id the server does not hold (a draft never reaches it, D-316) is denied.
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-0000000000e6', gen_random_uuid(), 1, 'Bine') #>> '{error,kind}',
  'denied', 'T-106 a note cannot target a session that is not confirmed on the server');

-- T-103 / TV-029: published at revision 1, the client corrects the session → "Workout changed after this note".
select is(tap.call(:c2, format('select public.strength_revise_session(gen_random_uuid(), %L::uuid, 1, %L::jsonb)',
  tap.s('c2', 8), jsonb_build_object('sessionDate', '2026-12-08', 'sets', (
    select jsonb_agg(jsonb_build_object('id', id, 'exerciseId', exercise_id, 'position', position,
      'loadValue', case when position = 1 then '30' else load_value::text end, 'loadUnit', load_unit,
      'reps', case when position = 1 then 8 else reps end) order by position)
    from public.strength_sets where session_id = tap.s('c2', 8))))) #>> '{ok}', 'true',
  'T-103 the client corrects 30 × 10 to 30 × 8 (revision 2)');
select is(tap.notes(:c2, tap.s('c2', 8)) #>> '{0,changed}', 'true',
  'T-103 BR-029 the client sees "Workout changed after this note"');
select is(tap.notes(:t, tap.s('c2', 8)) #>> '{0,changed}', 'true', 'T-103 the trainer sees it too');
select is(tap.notes(:c2, tap.s('c2', 8)) #>> '{0,body}', '+2 repetări la 30 kg', 'T-103 the note text is unchanged');

-- T-105 / T-040: an edit keeps the first publication time, marks "Edited" and writes no publication event.
create temp table first_at as select first_published_at from public.coaching_session_notes
  where id = (select (r #>> '{value,id}')::uuid from n1);
select is(tap.edit(:t, '7e0f0000-0000-4000-8000-0000000000e7', (select (r #>> '{value,id}')::uuid from n1), 1,
  '+2 repetări la 30 kg data viitoare') #>> '{value,revision}', '2', 'T-105 C-CH-02 the author edits the note');
select is((select first_published_at from public.coaching_session_notes where id = (select (r #>> '{value,id}')::uuid from n1)),
  (select first_published_at from first_at), 'T-105 D-325 the first publication time is unchanged');
select is(tap.notes(:c2, tap.s('c2', 8)) #>> '{0,edited}', 'true', 'T-105 AC-F022-06 the client sees "Edited"');
select is(tap.events('note_published'), 1::bigint, 'T-040 AC-F013-03 the edit adds no publication event');
select is(tap.edit(:t, '7e0f0000-0000-4000-8000-0000000000e8', (select (r #>> '{value,id}')::uuid from n1), 1, 'x')
          #>> '{error,kind}', 'stale_revision', 'T-105 an edit on an old revision is stale');
select is(tap.edit(:t2, '7e0f0000-0000-4000-8000-0000000000e9', (select (r #>> '{value,id}')::uuid from n1), 2, 'x')
          #>> '{error,kind}', 'denied', 'D-415 another trainer cannot edit the note');
select is(tap.notes(:t2, tap.s('c2', 8)), '[]', 'D-415 another trainer cannot read the note');

-- C-CH-13 (G-001, D-463): a note is unread for its client until its note_displayed event exists; owner-only.
select is(tap.call(:c2, 'select public.coaching_unread_note_counts()') #>> '{value,0,unreadCount}', '1',
  'C-CH-13 the client has one unread note on the session');
select is(tap.call(:c2, 'select public.coaching_unread_note_counts()') #>> '{value,0,sessionId}', tap.s('c2', 8)::text,
  'C-CH-13 the count is per session');
select is(tap.call(:t, 'select public.coaching_unread_note_counts()') #>> '{value}', '[]',
  'C-CH-13 the author trainer gets no unread row (owner-only: the note''s client)');
select is(tap.call(:c3, 'select public.coaching_unread_note_counts()') #>> '{value}', '[]',
  'C-CH-13 another client gets no row of C2''s notes');
select ok(tap.as_role('anon', null, 'select public.coaching_unread_note_counts()') ->> 'sqlstate' = '42501',
  'C-CH-13 the anonymous role cannot call the read');

-- C-CH-13: a note of a deleted session is not counted; restoring the session brings it back.
select is(tap.call(:c2, format('select public.strength_set_session_deleted(gen_random_uuid(), %L::uuid, 2, true)',
  tap.s('c2', 8))) #>> '{ok}', 'true', 'C-CH-13 the client deletes the noted session');
select is(tap.call(:c2, 'select public.coaching_unread_note_counts()') #>> '{value}', '[]',
  'C-CH-13 a note of a deleted session is not counted');
select is(tap.call(:c2, format('select public.strength_set_session_deleted(gen_random_uuid(), %L::uuid, 3, false)',
  tap.s('c2', 8))) #>> '{ok}', 'true', 'C-CH-13 the client restores the session');
select is(tap.call(:c2, 'select public.coaching_unread_note_counts()') #>> '{value,0,unreadCount}', '1',
  'C-CH-13 the note of a restored session is counted again');

-- C-CH-04: the note's client records one display; anyone else is denied.
-- G-134 (D-463, BR-044): a display write that fails leaves the note unread. Two refused writes (the author trainer and
-- another client) store no event, so the count the client reads is unchanged.
select tap.call(:t, format('select public.coaching_record_note_displayed(%L::uuid)', (select r #>> '{value,id}' from n1)));
select tap.call(:c3, format('select public.coaching_record_note_displayed(%L::uuid)', (select r #>> '{value,id}' from n1)));
select is(tap.events('note_displayed'), 0::bigint, 'G-134 a refused display write stores no event');
select is(tap.call(:c2, 'select public.coaching_unread_note_counts()') #>> '{value,0,unreadCount}', '1',
  'G-134 BR-044 after the refused writes the note is still unread');
select is(tap.call(:c2, format('select public.coaching_record_note_displayed(%L::uuid)', (select r #>> '{value,id}' from n1)))
          #>> '{ok}', 'true', 'C-CH-04 the client records the display');
select tap.call(:c2, format('select public.coaching_record_note_displayed(%L::uuid)', (select r #>> '{value,id}' from n1)));
select is(tap.events('note_displayed'), 1::bigint, 'C-CH-04 AC-F013-02 one note_displayed event per note');
select is(tap.call(:c2, 'select public.coaching_unread_note_counts()') #>> '{value}', '[]',
  'C-CH-13 once its display is recorded the note is no longer unread');
select is(tap.call(:t, format('select public.coaching_record_note_displayed(%L::uuid)', (select r #>> '{value,id}' from n1)))
          #>> '{error,kind}', 'denied', 'C-CH-04 the trainer cannot record a client display');

-- T-102 / T-233 (AC-F022-03, AC-F022-07, D-349): the client revokes workouts; the next publication is denied, the
-- author's next request for the note returns nothing, the client still sees it.
select tap.call(:c2, format(
  'select public.consent_change_grant(gen_random_uuid(), %L::uuid, ''workouts'', ''not_shared'', 1)', :r2));
select is(tap.publish(:t, '7e0f0000-0000-4000-8000-0000000000ea', tap.s('c2', 8), 2, 'Încă una') #>> '{error,kind}',
  'denied', 'T-102 AC-F022-03 a publication after the committed revocation is denied, nothing stored');
select is(tap.notes(:t, tap.s('c2', 8)), '[]', 'T-233 AC-F022-07 the author''s next request returns no content');
select is(jsonb_array_length(tap.notes(:c2, tap.s('c2', 8))), 1, 'T-233 the client still sees the note');

select * from finish();
rollback;
