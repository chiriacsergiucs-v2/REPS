-- identity_mark_onboarding_seen (Task 479; PF-087), migration 20261231104790. Idempotent, first mark kept, own row only,
-- anon refused, no direct update. T-018, T-020, T-204. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(11);

select tap.new_account('e4790000-0000-4000-8000-0000000000a1', 'onboard@example.test');
select tap.new_account('e4790000-0000-4000-8000-0000000000a2', 'onboard-other@example.test');
\set a '''e4790000-0000-4000-8000-0000000000a1'''
\set b '''e4790000-0000-4000-8000-0000000000a2'''
create function tap.mark(p_sub uuid, p_op uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.identity_mark_onboarding_seen(%L::uuid)', p_op)) -> 'value' $$;

select is(tap.as_role('anon', null, 'select public.identity_mark_onboarding_seen(gen_random_uuid())') ->> 'sqlstate',
  '42501', 'T-020 anon cannot mark');
select is(tap.mark(null, gen_random_uuid()) #>> '{error,kind}', 'unauthenticated', 'no actor is refused');
select is(tap.mark(:a, null) #>> '{error,field}', 'operationId', 'a missing operation id is invalid');
create temp table first as select tap.mark(:a, 'e4790000-0000-4000-8000-000000000001') r;
select is((select r #>> '{ok}' from first), 'true', 'the mark is stored');
select is(tap.mark(:a, 'e4790000-0000-4000-8000-000000000001'), (select r from first), 'a replay answers the first result');
update public.identity_profiles set onboarding_seen_at = '2026-01-01T00:00:00Z' where id = :a;
select is((tap.mark(:a, 'e4790000-0000-4000-8000-000000000002') #>> '{value,onboardingSeenAt}')::timestamptz,
  '2026-01-01T00:00:00Z'::timestamptz, 'a later call keeps the first time');
select is((select onboarding_seen_at from public.identity_profiles where id = :a), '2026-01-01T00:00:00Z'::timestamptz,
  'and stores nothing new');
select is((select onboarding_seen_at from public.identity_profiles where id = :b), null, 'the other account is untouched');
select is(tap.as_role('authenticated', :a, 'select to_jsonb(count(*)) from public.identity_profiles where onboarding_seen_at is not null')
  #>> '{value}', '1', 'the owner reads their own mark');
select is(tap.as_role('authenticated', :b, 'select to_jsonb(count(*)) from public.identity_profiles where onboarding_seen_at is not null')
  #>> '{value}', '0', 'T-018 another account does not');
select ok(not has_column_privilege('authenticated', 'public.identity_profiles', 'onboarding_seen_at', 'UPDATE'),
  'no client update grant on the column');

select * from finish();
rollback;
