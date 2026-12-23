-- Activity source preferences (Task 277, PT-529; transfer_set_activity_source_preference,
-- transfer_list_imported_activities, transfer_list_activity_source_preferences), migration 20261231092300. Own rows only,
-- receipt replay, `required` and `too_long`, nothing trimmed to fit. The table's RLS and write grants are in
-- transfer_activities.sql. Synthetic accounts only (FX-01, FX-04): c4 shares both categories with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(26);

create function tap.setp(p_sub uuid, p_op uuid, p_kind text, p_source text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.transfer_set_activity_source_preference(%L::uuid, %L, %L)', p_op, p_kind, p_source)) $$;
create function tap.prefs(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select public.transfer_list_activity_source_preferences()') $$;
create function tap.acts(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select public.transfer_list_imported_activities()') $$;

insert into public.transfer_imported_activities (client_id, source, started_at, distance_m, batch_id, source_ref) values
  ('7e000000-0000-4000-8000-0000000000c4', 'S', '2026-12-07T08:00:00Z', 1.5, gen_random_uuid(), 'old'),
  ('7e000000-0000-4000-8000-0000000000c4', 'S', '2026-12-08T08:00:00Z', null, gen_random_uuid(), 'new'),
  ('7e000000-0000-4000-8000-0000000000c2', 'S', '2026-12-09T08:00:00Z', null, gen_random_uuid(), 'other');

select is(tap.as_role('anon', null, $$ select public.transfer_set_activity_source_preference(gen_random_uuid(), 'a', 'b') $$)
  ->> 'sqlstate', '42501', 'T-020 anon cannot set');
select is(tap.as_role('anon', null, 'select public.transfer_list_imported_activities()') ->> 'sqlstate', '42501', 'T-013 anon lists no activity');
select is(tap.as_role('anon', null, 'select public.transfer_list_activity_source_preferences()') ->> 'sqlstate', '42501',
  'T-013 anon lists no preference');
select is(tap.setp(null, gen_random_uuid(), 'run', 'S') #>> '{error,kind}', 'unauthenticated', 'no actor: unauthenticated');
select is(tap.setp(:c4, null, 'run', 'S') #>> '{error,field}', 'operationId', 'a missing operation id is invalid');

select is(tap.setp(:c4, '27700000-0000-4000-8000-000000000001', ' run ', ' Ceas ') -> 'value',
  '{"activityKind": "run", "preferredSource": "Ceas"}'::jsonb, 'the preference is stored trimmed');
select is(tap.setp(:c4, '27700000-0000-4000-8000-000000000001', ' run ', ' Ceas ') #>> '{ok}', 'true', 'a retry replays');
select is(tap.setp(:c4, '27700000-0000-4000-8000-000000000001', 'run', 'Telefon') #>> '{error,kind}', 'operation_conflict',
  'a changed payload under one id is operation_conflict');
select is(tap.setp(:c4, gen_random_uuid(), 'run', 'Telefon') #>> '{ok}', 'true', 'a new call replaces the source');
select is(tap.setp(:c4, '27700000-0000-4000-8000-000000000001', ' run ', ' Ceas ') #>> '{value,preferredSource}', 'Ceas',
  'the old receipt replays its own answer');
select is(tap.prefs(:c4), '[{"activityKind": "run", "preferredSource": "Telefon"}]'::jsonb,
  'the preference persists; the replay did not restore the old source');

select is(concat_ws('/', r #>> '{error,field}', r #>> '{error,code}'), want, 'invalid ' || want)
from (select want, tap.setp(:c4, gen_random_uuid(), k, s) as r from (values
  ('   ', 'S', 'activityKind/required'), (null, 'S', 'activityKind/required'), (repeat('k', 65), 'S', 'activityKind/too_long'),
  ('run', '', 'preferredSource/required'), ('run', repeat('s', 65), 'preferredSource/too_long')) v(k, s, want)) q;
select is(tap.prefs(:c4), '[{"activityKind": "run", "preferredSource": "Telefon"}]'::jsonb, 'the refusals stored nothing');
select is(tap.setp(:c4, gen_random_uuid(), repeat('k', 64), repeat('s', 64)) #>> '{ok}', 'true', '64 characters pass');

select is((select jsonb_agg(e ->> 'sourceRef' order by o) from jsonb_array_elements(tap.acts(:c4)) with ordinality x(e, o)),
  '["new", "old"]'::jsonb, 'the owner lists her own activities, newest first');
select is(tap.acts(:c4) #> '{1,distanceM}', '"1.5"'::jsonb, 'D-408 decimals are text');
select is(tap.acts(:t), '[]'::jsonb, 'T-010 the trainer lists no activity');
select is(tap.prefs(:t), '[]'::jsonb, 'T-010 the trainer lists no preference');
select is(tap.prefs(:c2), '[]'::jsonb, 'T-018 another athlete lists no preference of this one');

-- Task 907 (ADR-044): without a current consent the preference is refused and writes no receipt.
update public.identity_health_consents set withdrawn_at = now() where account_id = :c4;
select is(tap.setp(:c4, '90700000-0000-4000-8000-000000000001', 'swim', 'Ceas') #>> '{error,kind}', 'consent_required',
  'Task 907 a preference without consent answers consent_required');
select is((select count(*) from public.platform_operations
  where operation_id = '90700000-0000-4000-8000-000000000001'), 0::bigint, 'Task 907 the refusal writes no receipt');
select is((select count(*) from public.transfer_activity_source_preferences where client_id = :c4
  and activity_kind = 'swim'), 0::bigint, 'Task 907 no preference is stored');

select * from finish();
rollback;
