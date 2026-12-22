-- Remove a schedule override (Task 158; strength_remove_schedule_override), migration 20261231093300. Owner only, anon
-- refused, not_found, stale_revision, replay, no health consent needed. Synthetic accounts only (FX-01, FX-04): c4 shares
-- both categories with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(21);

select tap.new_account_without_consent('15800000-0000-4000-8000-0000000000d1', 'override-noconsent@example.test');
\set nc '''15800000-0000-4000-8000-0000000000d1'''
insert into public.strength_schedule_overrides (client_id, override_date, action, revision, last_operation_id) values
  ('7e000000-0000-4000-8000-0000000000c4', '2026-12-09', 'skip', 2, gen_random_uuid()),
  ('7e000000-0000-4000-8000-0000000000c4', '2026-12-09', 'move', 1, gen_random_uuid()),
  ('15800000-0000-4000-8000-0000000000d1', '2026-12-09', 'skip', 1, gen_random_uuid());

create function tap.rm(p_sub uuid, p_op uuid, p_base int, p_o jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_remove_schedule_override(%L::uuid, %L::int, %L::jsonb)', p_op, p_base, p_o)) $$;
create function tap.n(p_client uuid) returns bigint language sql as $$
  select count(*) from public.strength_schedule_overrides where client_id = p_client $$;
\set skip '''{"date": "2026-12-09", "action": "skip"}'''

select is(tap.as_role('anon', null, $$ select public.strength_remove_schedule_override(gen_random_uuid(), 1, '{}') $$)
  ->> 'sqlstate', '42501', 'anon is refused');
select is(tap.rm(null, gen_random_uuid(), 2, :skip) #>> '{error,kind}', 'unauthenticated', 'no actor: unauthenticated');
select is(tap.rm(:c4, null, 2, :skip) #>> '{error,field}', 'operationId', 'a missing operation id is invalid');
select is(tap.rm(:c4, gen_random_uuid(), null, :skip) #>> '{error,field}', 'baseRevision', 'a missing base is invalid');
select is(concat_ws('/', r #>> '{error,field}', r #>> '{error,code}'), want, 'invalid ' || want)
from (select want, tap.rm(:c4, gen_random_uuid(), 2, o::jsonb) as r from (values
  ('{}', 'date/required'), ('{"date": "2026-02-30", "action": "skip"}', 'date/invalid'),
  ('{"date": "2026-12-09"}', 'action/required'), ('{"date": "2026-12-09", "action": "cancel"}', 'action/invalid')) v(o, want)) q;

-- Owner only: another account and a trainer with grants name only their own rows.
select is(tap.rm(:t, gen_random_uuid(), 2, :skip) #>> '{error,kind}', 'not_found', 'the trainer cannot remove the client''s override');
select is(tap.rm(:c2, gen_random_uuid(), 2, :skip) #>> '{error,kind}', 'not_found', 'another account cannot remove it');
select is(tap.rm(:c4, gen_random_uuid(), 1, :skip) #>> '{error,kind}', 'stale_revision', 'a stale base is stale_revision');
select is(tap.rm(:c4, gen_random_uuid(), 1, :skip) #>> '{error,current,revision}', '2', 'with the current row');
select is(tap.n(:c4), 2::bigint, 'the refusals removed nothing');

select is(tap.rm(:c4, '15800000-0000-4000-8000-000000000001', 2, :skip) -> 'value',
  '{"date": "2026-12-09", "action": "skip"}'::jsonb, 'the owner removes the override');
select is(tap.n(:c4), 1::bigint, 'only that row is gone');
select is(tap.rm(:c4, '15800000-0000-4000-8000-000000000001', 2, :skip) #>> '{ok}', 'true', 'the same operation id replays');
select is(tap.rm(:c4, '15800000-0000-4000-8000-000000000001', 3, :skip) #>> '{error,kind}', 'operation_conflict',
  'a changed payload is operation_conflict');
select is(tap.rm(:c4, gen_random_uuid(), 2, :skip) #>> '{error,kind}', 'not_found', 'an already removed row is not_found');

select is(tap.rm(:nc, gen_random_uuid(), 1, :skip) #>> '{ok}', 'true', 'D-494 a removal needs no health consent');
select is(tap.n(:nc), 0::bigint, 'the row is gone');
select is(tap.as_role('authenticated', :c4, $$ with d as (delete from public.strength_schedule_overrides returning 1)
  select to_jsonb(count(*)) from d $$) ->> 'sqlstate', '42501', 'a direct delete is refused: the command is the only way');

select * from finish();
rollback;
