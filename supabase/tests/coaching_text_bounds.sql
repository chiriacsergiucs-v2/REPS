-- Upper length bound on the preparation note and the session comment (Tasks 124 and 126; PF-106, PF-107; F-068,
-- F-069; OPEN-401), migration 20261220000110. 2,000 characters after trim are stored; 2,001 answer
-- `invalid` field body code too_long and store nothing (refused, never clamped, ADR-012); the count is by characters,
-- not bytes; the two check constraints refuse an over-bound row written directly; the migration guard stops on an
-- over-bound row; the trainer read of comments is unchanged while shared and denied after revocation (T-170..T-172).
-- Synthetic accounts only (FX-01, FX-02, FX-04).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(37);

create function tap.save_cue(p_sub uuid, p_op uuid, p_rel uuid, p_base int, p_body text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_save_prep_note(%L::uuid, %L::uuid, %L::int, %L)',
    p_op, p_rel, p_base, p_body));
$$;
create function tap.add(p_sub uuid, p_op uuid, p_session uuid, p_body text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_add_comment(%L::uuid, %L::uuid, %L)', p_op, p_session, p_body));
$$;
create function tap.edit(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_body text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_edit_comment(%L::uuid, %L::uuid, %L::int, %L)',
    p_op, p_id, p_base, p_body));
$$;
-- The stored cue of a pair as {chars, bytes, revision}; an empty array when there is none.
create function tap.cue_state(p_rel uuid) returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_object('chars', char_length(body), 'bytes', octet_length(body),
    'revision', revision)), '[]') from public.coaching_preparation_notes where relationship_id = p_rel $$;
-- The comments of a session as the caller reads them: the character count of each body.
create function tap.comment_chars(p_sub uuid, p_session uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format($q$ select coalesce(jsonb_agg(char_length(body) order by created_at, id), '[]')
    from public.coaching_session_comments where session_id = %L::uuid $q$, p_session));
$$;

-- T-167..T-169 context: the preparation note of the pair C2 (T = trainer).
-- 2,000 characters after trim are saved; the stored text is the trimmed one.
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000001a1', :r2, 0, ' ' || repeat('a', 2000) || '  ')
          #>> '{value,revision}', '1', 'T-167 OPEN-401 2,000 characters around blanks are saved');
select is(tap.cue_state(:r2), '[{"bytes": 2000, "chars": 2000, "revision": 1}]',
  'T-167 OPEN-401 the stored cue is the trimmed 2,000 characters');

-- 2,001 after trim: invalid body too_long, the stored cue is unchanged.
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000001a2', :r2, 1, repeat('a', 2001)) #> '{error}',
  '{"kind": "invalid", "field": "body", "code": "too_long"}'::jsonb,
  'T-168 OPEN-401 2,001 characters answer invalid, field body, code too_long');
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000001a3', :r2, 1, '  ' || repeat('a', 2001) || ' ') #>> '{error,code}',
  'too_long', 'T-168 the bound counts the trimmed text: 2,001 characters between blanks are refused');
select is(tap.cue_state(:r2), '[{"bytes": 2000, "chars": 2000, "revision": 1}]',
  'T-168 ADR-012 the refusals stored nothing and clamped nothing: the cue and its revision are unchanged');

-- A pair with no cue: the refused 2,001 stores no row.
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000001a4', :r3, 0, repeat('a', 2001)) #>> '{error,code}', 'too_long',
  'T-168 a first save of 2,001 characters is refused');
select is(tap.cue_state(:r3), '[]', 'T-168 the refused first save stored no cue');

-- Characters, not bytes: 2,000 two-byte and 2,000 four-byte characters pass; 2,001 of either are refused.
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000001a5', :r2, 1, repeat('ă', 2000)) #>> '{value,revision}', '2',
  'T-169 2,000 two-byte characters (4,000 bytes) are saved');
select is(tap.cue_state(:r2), '[{"bytes": 4000, "chars": 2000, "revision": 2}]',
  'T-169 the multi-byte text is counted by characters');
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000001a6', :r2, 2, repeat(U&'\+01F600', 2000)) #>> '{value,revision}',
  '3', 'T-169 2,000 four-byte characters (8,000 bytes) are saved');
select is(tap.cue_state(:r2), '[{"bytes": 8000, "chars": 2000, "revision": 3}]',
  'T-169 the four-byte text is stored whole, 2,000 characters');
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000001a7', :r2, 3, repeat(U&'\+01F600', 2001)) #>> '{error,code}',
  'too_long', 'T-169 2,001 four-byte characters are refused');
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000001a8', :r2, 3, repeat('ă', 2001)) #>> '{error,code}',
  'too_long', 'T-169 2,001 two-byte characters are refused');
select is(tap.cue_state(:r2), '[{"bytes": 8000, "chars": 2000, "revision": 3}]',
  'T-169 the multi-byte refusals stored nothing');

-- The empty check still comes first, and a retry of a refused save answers the first result.
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000001a9', :r2, 3, '   ') #>> '{error,code}', 'empty',
  'T-167 an empty cue is still refused as empty');
select is(tap.save_cue(:t, '7e0f0000-0000-4000-8000-0000000001a2', :r2, 1, repeat('a', 2001)) #>> '{error,code}', 'too_long',
  'BR-019 a retry of the refused save answers the first result');

-- The check constraints refuse an over-bound row written directly, and accept the bound.
select lives_ok($$ insert into public.coaching_preparation_notes (relationship_id, client_id, trainer_id, body)
  values ('7e7e0000-0000-4000-8000-0000000000c4', '7e000000-0000-4000-8000-0000000000c4',
          '7e000000-0000-4000-8000-0000000000a1', repeat('b', 2000)) $$,
  'OPEN-401 a 2,000 character note is accepted by the check');
select throws_ok($$ update public.coaching_preparation_notes set body = repeat('b', 2001)
  where relationship_id = '7e7e0000-0000-4000-8000-0000000000c4' $$, '23514',
  'new row for relation "coaching_preparation_notes" violates check constraint "coaching_preparation_notes_body_max"',
  'OPEN-401 coaching_preparation_notes_body_max refuses 2,001 characters');
select throws_ok($$ insert into public.coaching_session_comments (session_id, client_id, body, created_operation_id)
  values (tap.s('c3', 7), '7e000000-0000-4000-8000-0000000000c3', repeat('b', 2001), gen_random_uuid()) $$, '23514',
  'new row for relation "coaching_session_comments" violates check constraint "coaching_session_comments_body_max"',
  'OPEN-401 coaching_session_comments_body_max refuses 2,001 characters');

-- The migration guard (the same test as the migration's first statement) stops on an over-bound row. The constraints
-- are dropped inside this transaction to place such a row, as a database that predates the bound would hold it.
alter table public.coaching_preparation_notes drop constraint coaching_preparation_notes_body_max;
alter table public.coaching_session_comments drop constraint coaching_session_comments_body_max;
update public.coaching_preparation_notes set body = repeat('b', 2001)
  where relationship_id = '7e7e0000-0000-4000-8000-0000000000c4';
select throws_ok($g$ do $$ begin
  if exists (select 1 from public.coaching_preparation_notes where char_length(body) > 2000) then
    raise exception 'coaching_preparation_notes has a body over 2000 characters: an ADR is needed (PA-021, OPEN-401)';
  end if;
end $$ $g$, 'P0001',
  'coaching_preparation_notes has a body over 2000 characters: an ADR is needed (PA-021, OPEN-401)',
  'OPEN-401 the guard stops on an over-bound preparation note');
update public.coaching_preparation_notes set body = repeat('b', 2000)
  where relationship_id = '7e7e0000-0000-4000-8000-0000000000c4';
insert into public.coaching_session_comments (session_id, client_id, body, created_operation_id)
  values (tap.s('c3', 7), '7e000000-0000-4000-8000-0000000000c3', repeat('b', 2001), gen_random_uuid());
select throws_ok($g$ do $$ begin
  if exists (select 1 from public.coaching_session_comments where char_length(body) > 2000) then
    raise exception 'coaching_session_comments has a body over 2000 characters: an ADR is needed (PA-021, OPEN-401)';
  end if;
end $$ $g$, 'P0001',
  'coaching_session_comments has a body over 2000 characters: an ADR is needed (PA-021, OPEN-401)',
  'OPEN-401 the guard stops on an over-bound session comment');
delete from public.coaching_session_comments where session_id = tap.s('c3', 7);
alter table public.coaching_preparation_notes
  add constraint coaching_preparation_notes_body_max check (char_length(body) <= 2000);
alter table public.coaching_session_comments
  add constraint coaching_session_comments_body_max check (char_length(body) <= 2000);

-- Comments (T-170..T-172): add at 2,000, refused at 2,001.
create temp table k1 as
  select tap.add(:c2, '7e0f0000-0000-4000-8000-0000000001b1', tap.s('c2', 8), ' ' || repeat('c', 2000) || ' ') as r;
select is((select r #>> '{value,revision}' from k1), '1', 'T-170 OPEN-401 a comment of 2,000 characters around blanks is saved');
select is(tap.comment_chars(:c2, tap.s('c2', 8)), '[2000]', 'T-170 the stored comment is the trimmed 2,000 characters');
select is(tap.add(:c2, '7e0f0000-0000-4000-8000-0000000001b2', tap.s('c2', 8), repeat('c', 2001)) #> '{error}',
  '{"kind": "invalid", "field": "body", "code": "too_long"}'::jsonb,
  'T-170 OPEN-401 a comment of 2,001 characters answers invalid, field body, code too_long');
select is(tap.comment_chars(:c2, tap.s('c2', 8)), '[2000]', 'T-170 ADR-012 the refused comment stored nothing');
select is(tap.add(:c2, '7e0f0000-0000-4000-8000-0000000001b3', tap.s('c2', 8), repeat(U&'\+01F600', 2000)) #>> '{ok}', 'true',
  'T-170 2,000 four-byte characters are accepted as a comment');
select is(tap.add(:c2, '7e0f0000-0000-4000-8000-0000000001b4', tap.s('c2', 8), repeat(U&'\+01F600', 2001)) #>> '{error,code}',
  'too_long', 'T-170 2,001 four-byte characters are refused: the count is by characters');
select is(tap.comment_chars(:c2, tap.s('c2', 8)), '[2000, 2000]', 'T-170 only the two accepted comments are stored');

-- Edit at 2,000 succeeds, at 2,001 is refused and the stored comment keeps its text and revision.
select is(tap.edit(:c2, '7e0f0000-0000-4000-8000-0000000001b5', (select (r #>> '{value,id}')::uuid from k1), 1,
  repeat('d', 2000)) #>> '{value,revision}', '2', 'T-170 an edit to 2,000 characters succeeds');
select is(tap.edit(:c2, '7e0f0000-0000-4000-8000-0000000001b6', (select (r #>> '{value,id}')::uuid from k1), 2,
  repeat('d', 2001)) #> '{error}', '{"kind": "invalid", "field": "body", "code": "too_long"}'::jsonb,
  'T-170 an edit to 2,001 characters answers invalid, field body, code too_long');
select is((select jsonb_build_object('body', left(body, 3), 'chars', char_length(body), 'revision', revision)
           from public.coaching_session_comments where id = (select (r #>> '{value,id}')::uuid from k1)),
  '{"body": "ddd", "chars": 2000, "revision": 2}'::jsonb, 'T-170 the refused edit changed neither text nor revision');
select is(tap.edit(:c2, '7e0f0000-0000-4000-8000-0000000001b7', (select (r #>> '{value,id}')::uuid from k1), 2,
  repeat('ă', 2001)) #>> '{error,code}', 'too_long', 'T-170 an edit to 2,001 two-byte characters is refused');

-- Trainer read unchanged while shared (T-170), denied after revocation (T-171, T-172).
select is(tap.comment_chars(:t, tap.s('c2', 8)), '[2000, 2000]', 'T-170 AC-F069-01 the trainer reads both bounded comments');
select tap.add(:c3, '7e0f0000-0000-4000-8000-0000000001b8', tap.s('c3', 8), repeat('e', 2000));
select is(tap.comment_chars(:c3, tap.s('c3', 8)), '[2000]', 'T-171 the client of a pair without a workouts grant reads her own bounded comment');
select is(tap.comment_chars(:t, tap.s('c3', 8)), '[]', 'T-171 workouts not shared: the trainer reads no comment');
select tap.revoke_workouts(:c2, :r2);
select is(tap.comment_chars(:t, tap.s('c2', 8)), '[]', 'T-172 BR-024 after the revocation the trainer reads nothing');
select is(tap.comment_chars(:c2, tap.s('c2', 8)), '[2000, 2000]', 'T-172 the client still reads her own comments');

select * from finish();
rollback;
