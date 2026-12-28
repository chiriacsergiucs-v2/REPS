-- Questionnaire tables, commands and read rule (Task 459; F-073), migration 20261231104590. Acceptance 1 to 5.
-- T-010, T-013, T-017, T-018. Synthetic accounts only (FX-01): c2 workouts, c3 nutrition, c4 both, c1 no relationship.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(31);

create function tap.def(p_sub uuid, p_rel uuid, p_q text, p_day int, p_base int, p_op uuid default gen_random_uuid())
returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_define_questionnaire(%L, %L, %L::text[], %L::int, %L::int)',
    p_op, p_rel, p_q, p_day, p_base)) $$;
create function tap.ans(p_sub uuid, p_rel uuid, p_date date, p_a text, p_base int) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_answer_questionnaire(gen_random_uuid(), %L, %L::date, %L::text[], %L::int)',
    p_rel, p_date, p_a, p_base)) $$;
create function tap.skip(p_sub uuid, p_rel uuid, p_date date) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_skip_questionnaire(gen_random_uuid(), %L, %L::date)', p_rel, p_date)) $$;
create function tap.seen(p_sub uuid, p_table text) returns text language sql as $$
  select tap.call(p_sub, format('select to_jsonb(count(*)) from public.%I', p_table)) #>> '{}' $$;

-- 2026-12-07 and 2026-11-30 are Mondays, in the past for the due rule.
select is(tap.def(:t2, :r4, '{Unu}', 1, null) #>> '{error,kind}', 'denied', 'AC1 an unconnected trainer cannot define');
select is(tap.def(:c4, :r4, '{Unu}', 1, null) #>> '{error,kind}', 'denied', 'AC1 the client cannot define');
select is(tap.def(:t, :r4, '{Unu," "}', 1, null) #>> '{error,field}', 'questions', 'an empty question is invalid');
select is(tap.def(:t, :r4, '{}', 1, null) #>> '{error,field}', 'questions', 'no question is invalid');
select is(tap.def(:t, :r4, '{Unu}', 8, null) #>> '{error,field}', 'weekday', 'weekday 8 is invalid');
select is(tap.def(:t, :r4, '{" Unu ",Doi}', 1, null, 'e4590000-0000-4000-8000-000000000001') #>> '{value,revision}', '1',
  'the trainer of an accepted pair defines it');
select is(tap.def(:t, :r4, '{" Unu ",Doi}', 1, null, 'e4590000-0000-4000-8000-000000000001') #>> '{value,questions,0}', 'Unu',
  'a replay answers the trimmed first result');
select is(tap.def(:t, :r4, '{Trei}', 1, null) #>> '{error,kind}', 'stale_revision', 'a change needs the current revision');

-- Length and count limits (migration 20261231170000).
select is(tap.def(:t, :r4, array_fill('q'::text, array[31])::text, 1, 1) #>> '{error,code}', 'too_many', '31 questions are refused');
select is(tap.def(:t, :r4, array[repeat('q', 501)]::text, 1, 1) #>> '{error,code}', 'too_long', 'a 501-character question is refused');
select is(tap.ans(:c4, :r4, '2026-12-07', array[repeat('a', 2001), '']::text, 1) #>> '{error,code}', 'too_long',
  'a 2001-character answer is refused');

select is(tap.ans(:t, :r4, '2026-12-07', '{a,b}', 1) #>> '{error,kind}', 'denied', 'AC2 the trainer cannot answer');
select is(tap.ans(:c3, :r4, '2026-12-07', '{a,b}', 1) #>> '{error,kind}', 'denied', 'AC2 another client cannot answer');
select is(tap.ans(:c4, :r4, '2026-12-08', '{a,b}', 1) #>> '{error,code}', 'not_due', 'a Tuesday is not due');
select is(tap.ans(:c4, :r4, '2026-12-07', '{a}', 1) #>> '{error,code}', 'count_mismatch', 'one answer for two questions');
select is(tap.ans(:c4, :r4, '2026-11-30', '{" ",""}', 1) #> '{value,answers}', '[null, null]'::jsonb, 'AC3 blank answers are null');
select is((select answered_at from public.coaching_questionnaire_answers where due_date = '2026-11-30'), null,
  'AC3 and the row is not answered');
select is(tap.ans(:c4, :r4, '2026-12-07', '{da,""}', 1) #> '{value,answers}', '["da", null]'::jsonb, 'an answer is stored');
select is(tap.skip(:c4, :r4, '2026-12-07') #>> '{error,code}', 'already_answered', 'a skip does not erase an answer');
select ok(tap.skip(:c4, :r4, '2026-11-30') #>> '{value,skippedAt}' is not null, 'a blank date can be skipped');
select is(tap.skip(:t, :r4, '2026-11-30') #>> '{error,kind}', 'denied', 'the trainer cannot skip');

select is(tap.seen(:t, 'coaching_questionnaires'), '1', 'the trainer reads the questionnaire');
select is(tap.seen(:c4, 'coaching_questionnaires'), '1', 'so does the client');
select is(tap.seen(:t, 'coaching_questionnaire_answers'), '0', 'T-017 the trainer reads no answer');
select is(tap.seen(:c4, 'coaching_questionnaire_answers'), '2', 'the client reads their answers');
select is(tap.seen(:t2, 'coaching_questionnaires'), '0', 'T-018 an unconnected trainer reads nothing');
-- AC5: SQL half only, no measurement event carries an answer (receipts keep the result by design).
select ok(not exists (select 1 from public.measurement_events e where to_jsonb(e)::text like '%"da"%'), 'AC5 no event holds an answer');

-- T-181: the log scan looks for these values, so an answer or question text written to a log fails the run.
select is(tap.ans(:c4, :r4, '2026-12-07', array[tap.marker(459), '']::text, 1) #>> '{value,answers,0}', tap.marker(459),
  'a marker answer is stored and returned to its client only');

delete from public.consent_relationships where id = :r4;
select is(tap.seen(:t, 'coaching_questionnaires'), '0', 'AC4 after the pair ends the trainer reads nothing');
select is(tap.seen(:t, 'coaching_questionnaire_answers'), '0', 'AC4 and no answer');
select is(tap.seen(:c4, 'coaching_questionnaire_answers'), '2', 'the answers stay with the client');

select * from finish();
rollback;
