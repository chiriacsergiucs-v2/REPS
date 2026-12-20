-- Weekly check-in (Task 224, PT-422; PF-052; F-121; C-ID-17 identity_get_weekly_checkin, C-ID-18
-- identity_set_weekly_checkin), migration 20261231020100. Owner-only (owner decision G8): reads by the owner, anon
-- refused, a trainer with a grant reads nothing (T-010, T-013, T-014). A first save with a null base creates revision 1;
-- a stale or null base on an existing row answers `stale_revision` with the current row and stores nothing; a base
-- with no row, a non-Monday, a blank body and a body over 4,000 characters are typed `invalid`; one operation id stores
-- one row. Synthetic accounts only (FX-01, FX-02): c3 shares nutrition with trainer T, c2 shares workouts.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(38);

create function tap.set_checkin(p_sub uuid, p_op uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.identity_set_weekly_checkin(%L::uuid, %L::jsonb)', p_op, p_input));
$$;
create function tap.get_checkin(p_sub uuid, p_week text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.identity_get_weekly_checkin(%L::date)', p_week));
$$;
create function tap.rows_of(p_account uuid) returns bigint language sql as $$
  select count(*) from public.identity_weekly_checkins where account_id = p_account $$;

-- Authorization first.
select is(tap.as_role('anon', null, $$ select public.identity_get_weekly_checkin('2026-12-07') $$)->>'sqlstate', '42501',
  'T-020 an anonymous read of a check-in is refused');
select is(tap.as_role('anon', null, $$ select public.identity_set_weekly_checkin(gen_random_uuid(), '{}'::jsonb) $$)->>'sqlstate',
  '42501', 'T-020 an anonymous save of a check-in is refused');
select is(tap.as_role('anon', null, 'select count(*) from public.identity_weekly_checkins')->>'sqlstate', '42501',
  'T-020 anon reads no check-in');
select is(tap.get_checkin(null, '2026-12-07') #>> '{error,kind}', 'unauthenticated', 'C-ID-17 a read without a signed-in actor is refused');
select is(tap.set_checkin(null, '7e224000-0000-4000-8000-000000000001', '{"weekStart":"2026-12-07","body":"x"}') #>> '{error,kind}',
  'unauthenticated', 'C-ID-18 a save without a signed-in actor is refused');

-- No row reads null; the read validates the week.
select is(tap.get_checkin(:c3, '2026-12-07'), '{"ok": true, "value": null}'::jsonb, 'C-ID-17 a week without a check-in reads null');
select is(tap.get_checkin(:c3, '2026-12-08') #> '{error}', '{"kind": "invalid", "field": "weekStart", "code": "not_monday"}'::jsonb,
  'C-ID-17 a week start that is not a Monday is invalid');
select is(tap.get_checkin(:c3, null) #>> '{error,code}', 'required', 'C-ID-17 a missing week start is invalid');

-- First save: null base creates revision 1; the text is stored as written.
create temp table k1 as select tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000010',
  '{"weekStart":"2026-12-07","body":"Săptămână bună: somn bun, antrenamente făcute.","baseRevision":null}') as r;
select is((select r #>> '{value,revision}' from k1), '1', 'C-ID-18 a first save with a null base creates revision 1');
select is((select r #>> '{value,body}' from k1), 'Săptămână bună: somn bun, antrenamente făcute.', 'C-ID-18 the body is stored as written');
select is(tap.get_checkin(:c3, '2026-12-07') #>> '{value,body}', 'Săptămână bună: somn bun, antrenamente făcute.',
  'C-ID-17 the owner reads her check-in');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-ID-18 one row is stored');

-- Replay stores one row; a changed payload is a conflict.
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000010',
  '{"weekStart":"2026-12-07","body":"Săptămână bună: somn bun, antrenamente făcute.","baseRevision":null}'), (select r from k1),
  'BR-019 a retry with the same operation id answers the first result');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'BR-019 the retry stored one row');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000010', '{"weekStart":"2026-12-07","body":"Altceva","baseRevision":null}')
  #>> '{error,kind}', 'operation_conflict', 'T-026 the same id with another body is operation_conflict');

-- A save on an existing row needs its current revision.
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000011',
  '{"weekStart":"2026-12-07","body":"Actualizat","baseRevision":1}') #>> '{value,revision}', '2',
  'C-ID-18 a save with the current base adds one revision');
select is(tap.get_checkin(:c3, '2026-12-07') #>> '{value,body}', 'Actualizat', 'C-ID-18 the body is replaced');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000012',
  '{"weekStart":"2026-12-07","body":"Vechi","baseRevision":1}') #> '{error,currentRevision}', '2',
  'T-025 a stale base answers stale_revision with the current revision');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000013',
  '{"weekStart":"2026-12-07","body":"Vechi"}') #>> '{error,current,body}', 'Actualizat',
  'T-025 a null base on an existing row answers the current row');
select is(tap.get_checkin(:c3, '2026-12-07') #>> '{value,body}', 'Actualizat', 'T-025 the stale saves stored nothing');

-- Typed refusals.
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000020', '{"weekStart":"2026-12-14","body":"x","baseRevision":1}') #> '{error}',
  '{"kind": "invalid", "field": "baseRevision", "code": "no_row"}'::jsonb, 'C-ID-18 a base given while no row exists is no_row');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000021', '{"weekStart":"2026-12-08","body":"x"}') #> '{error}',
  '{"kind": "invalid", "field": "weekStart", "code": "not_monday"}'::jsonb, 'C-ID-18 a Tuesday is not_monday');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000022', '{"body":"x"}') #>> '{error,code}', 'required',
  'C-ID-18 a missing week start is invalid');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000023', '{"weekStart":"2026-13-01","body":"x"}') #>> '{error,code}',
  'invalid', 'C-ID-18 a date that does not exist is invalid');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000024', '{"weekStart":"2026-12-14","body":"    "}') #> '{error}',
  '{"kind": "invalid", "field": "body", "code": "required"}'::jsonb, 'C-ID-18 a blank body is invalid');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000025', '{"weekStart":"2026-12-14"}') #>> '{error,field}', 'body',
  'C-ID-18 a missing body is invalid');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000026', '{"weekStart":"2026-12-14","body":"x","baseRevision":"1"}')
  #> '{error}', '{"kind": "invalid", "field": "baseRevision", "code": "invalid"}'::jsonb, 'C-ID-18 a base that is not a number is invalid');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000027',
  jsonb_build_object('weekStart', '2026-12-14', 'body', repeat('ă', 4001))) #> '{error}',
  '{"kind": "invalid", "field": "body", "code": "too_long"}'::jsonb, 'C-ID-18 a body over 4,000 characters is too_long');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-ID-18 ADR-012 the refusals stored nothing');
select is(tap.set_checkin(:c3, '7e224000-0000-4000-8000-000000000028',
  jsonb_build_object('weekStart', '2026-12-14', 'body', repeat('ă', 4000))) #>> '{value,revision}', '1',
  'C-ID-18 a body of exactly 4,000 characters is saved, never cut');
select is((select char_length(body) from public.identity_weekly_checkins where account_id = '7e000000-0000-4000-8000-0000000000c3'
           and week_start = '2026-12-14'), 4000, 'C-ID-18 the stored body holds all 4,000 characters');

-- Owner-only (T-010, T-013, T-014).
select is(tap.call(:c3, 'select count(*) from public.identity_weekly_checkins'), '2', 'the owner reads her two check-ins');
select is(tap.call(:t, 'select count(*) from public.identity_weekly_checkins'), '0',
  'T-010 a trainer with a nutrition grant reads no check-in');
select is(tap.get_checkin(:t, '2026-12-07'), '{"ok": true, "value": null}'::jsonb,
  'T-013 the trainer''s read of the same week holds nothing of the client''s');
select is(tap.call(:c4, 'select count(*) from public.identity_weekly_checkins'), '0', 'T-010 another account reads no check-in');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000a1', $$ update public.identity_weekly_checkins
  set body = 'x' where account_id = '7e000000-0000-4000-8000-0000000000c3' $$)->>'sqlstate', '42501',
  'T-014 a trainer''s direct update of a client''s check-in is refused');
select is((select body from public.identity_weekly_checkins where account_id = '7e000000-0000-4000-8000-0000000000c3'
           and week_start = '2026-12-07'), 'Actualizat', 'T-014 the check-in is unchanged');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', $$ insert into public.identity_weekly_checkins
  (account_id, week_start, body) values ('7e000000-0000-4000-8000-0000000000c3', '2026-12-21', 'x') $$)->>'sqlstate', '42501',
  'T-018 a direct insert of a check-in is refused');

select * from finish();
rollback;
