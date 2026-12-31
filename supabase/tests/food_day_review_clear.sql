-- Day review removal (Task 234; F-039 day review; ADR-037; C-FO-103 food_clear_day_review), migration 20261231360000.
-- Synthetic accounts only: c3 shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(15);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d2', 'clear-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d2'''

create function tap.mark(p_sub uuid, p_op uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_set_day_reviewed(%L::uuid, %L::date)', p_op, '2026-12-08'));
$$;
create function tap.unmark(p_sub uuid, p_op uuid, p_date text default '2026-12-08') returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_clear_day_review(%L::uuid, %L::date)', p_op, p_date));
$$;

select is(tap.as_role('anon', null, 'select public.food_clear_day_review(gen_random_uuid(), ''2026-12-08'')')
  ->>'sqlstate', '42501', 'anon cannot clear');
select is(tap.unmark(null, gen_random_uuid()) #>> '{error,kind}', 'unauthenticated', 'clearing needs an actor');
select is(tap.unmark(:nc, gen_random_uuid()) #>> '{ok}', 'true', 'clearing stays open without health consent');
select is(tap.unmark(:c3, null) #>> '{error,field}', 'operationId', 'a missing operation id is invalid');
select is(tap.unmark(:c3, gen_random_uuid(), null) #>> '{error,field}', 'journalDate', 'a missing date is invalid');

select is(tap.mark(:c3, gen_random_uuid()) #>> '{ok}', 'true', 'precondition: c3 marks the day');
select is(tap.unmark(:t, gen_random_uuid()) #>> '{ok}', 'true', 'the trainer''s call touches only the trainer''s own day');
select is((select count(*)::int from public.food_day_reviews where client_id = :c3), 1, 'the client''s mark stays');
select is(tap.unmark(:c3, '7e103000-0000-4000-8000-000000000001') #>> '{ok}', 'true', 'the client removes the mark');
select is((select count(*)::int from public.food_day_reviews where client_id = :c3), 0, 'the row is gone');
select is(tap.unmark(:c3, '7e103000-0000-4000-8000-000000000001') #>> '{ok}', 'true', 'the same operation id replays');


-- Audit 2026-12-31 (20261231950200): withdrawal keeps the removal open and every other day review write closed.
select tap.mark(:c3, gen_random_uuid());
select is(tap.call(:c3, 'select public.identity_withdraw_health_consent(gen_random_uuid())') #>> '{ok}', 'true',
  'precondition: c3 withdraws the health consent');
select is(tap.mark(:c3, gen_random_uuid()) #>> '{error,kind}', 'consent_required', 'marking stays gated');
select is(tap.unmark(:c3, gen_random_uuid()) #>> '{ok}', 'true', 'clearing stays open after withdrawal');
select is((select count(*)::int from public.food_day_reviews where client_id = :c3), 0, 'the mark is removed');

select * from finish();
rollback;
