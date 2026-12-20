-- Recall state (Task 222, PT-420; PF-052; F-121; C-ID-15 identity_get_recall_state, C-ID-16 identity_dismiss_recall),
-- migration 20261230030100. Owner-only: reads by the owner, anon refused, a trainer with a grant reads nothing (BR-025).
-- One operation id stores one row; dismissing on D stores D plus one month and a new operation id adds one revision; a
-- date more than two days from the server date, a malformed date and a missing date are typed `invalid` and store
-- nothing (QG-15); an account that never dismissed reads null. The command is outside the health-consent gate.
-- Synthetic accounts only (FX-01, FX-02): c3 shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(30);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'recall-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''

create function tap.dismiss(p_sub uuid, p_op uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.identity_dismiss_recall(%L::uuid, %L::jsonb)', p_op, p_input));
$$;
create function tap.get_state(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select public.identity_get_recall_state()');
$$;
create function tap.dismissed_on(p_offset int) returns jsonb language sql as $$
  select jsonb_build_object('dismissedOn', (current_date + p_offset)::text);
$$;
create function tap.rows_of(p_account uuid) returns bigint language sql as $$
  select count(*) from public.identity_recall_state where account_id = p_account $$;

-- Authorization first.
select is(tap.as_role('anon', null, $$ select public.identity_get_recall_state() $$)->>'sqlstate', '42501',
  'T-020 an anonymous read of the recall state is refused');
select is(tap.as_role('anon', null, $$ select public.identity_dismiss_recall(gen_random_uuid(), '{}'::jsonb) $$)->>'sqlstate',
  '42501', 'T-020 an anonymous dismissal is refused');
select is(tap.as_role('anon', null, 'select count(*) from public.identity_recall_state')->>'sqlstate', '42501',
  'T-020 anon reads no recall row');
select is(tap.get_state(null) #>> '{error,kind}', 'unauthenticated', 'C-ID-15 a read without a signed-in actor is refused');
select is(tap.dismiss(null, '7e222000-0000-4000-8000-000000000001', tap.dismissed_on(0)) #>> '{error,kind}', 'unauthenticated',
  'C-ID-16 a dismissal without a signed-in actor is refused');

-- No row reads as null.
select is(tap.get_state(:c3), '{"ok": true, "value": null}'::jsonb, 'C-ID-15 an account that never dismissed reads null');

-- First dismissal: D plus one month, revision 1.
create temp table d1 as select tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000010', tap.dismissed_on(0)) as r;
select is((select r #> '{value}' from d1),
  jsonb_build_object('revision', 1, 'recallDismissedUntil', (current_date + interval '1 month')::date),
  'C-ID-16 dismissing on D stores D plus one month, revision 1');
select is(tap.get_state(:c3) #> '{value}', (select r #> '{value}' from d1), 'C-ID-15 the read returns the stored state');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-ID-16 one row is stored');

-- Replay: the first result, one row, no extra revision; a changed payload is a conflict.
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000010', tap.dismissed_on(0)), (select r from d1),
  'BR-019 a retry with the same operation id answers the first result');
select is((select revision from public.identity_recall_state where account_id = '7e000000-0000-4000-8000-0000000000c3'), 1,
  'BR-019 the retry added no revision');
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000010', tap.dismissed_on(1)) #>> '{error,kind}', 'operation_conflict',
  'T-026 the same id with another date is operation_conflict');

-- A new operation id adds one revision and replaces the date.
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000011', tap.dismissed_on(-1)) #> '{value}',
  jsonb_build_object('revision', 2, 'recallDismissedUntil', (current_date - 1 + interval '1 month')::date),
  'C-ID-16 a new operation id replaces the date and adds one revision');
select is(tap.rows_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-ID-16 still one row per account');

-- The window of two days either side is accepted; beyond it, malformed and missing dates are typed invalid.
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000012', tap.dismissed_on(2)) #>> '{value,revision}', '3',
  'C-ID-16 a date two days ahead is accepted');
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000013', tap.dismissed_on(-2)) #>> '{value,revision}', '4',
  'C-ID-16 a date two days back is accepted');
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000014', tap.dismissed_on(3)) #> '{error}',
  '{"kind": "invalid", "field": "dismissedOn", "code": "out_of_range"}'::jsonb, 'C-ID-16 three days ahead is out_of_range');
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000015', tap.dismissed_on(-3)) #>> '{error,code}', 'out_of_range',
  'C-ID-16 three days back is out_of_range');
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000016', '{"dismissedOn":"2026-13-45"}') #> '{error}',
  '{"kind": "invalid", "field": "dismissedOn", "code": "invalid"}'::jsonb, 'C-ID-16 a date that does not exist is invalid');
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000017', '{"dismissedOn":"20.12.2026"}') #> '{error}',
  '{"kind": "invalid", "field": "dismissedOn", "code": "required"}'::jsonb, 'C-ID-16 a malformed date is refused');
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000018', '{}') #>> '{error,code}', 'required',
  'C-ID-16 a missing date is refused');
select is(tap.dismiss(:c3, '7e222000-0000-4000-8000-000000000019', '{"dismissedOn":null}') #>> '{error,code}', 'required',
  'C-ID-16 a null date is refused');
select is(tap.get_state(:c3) #>> '{value,revision}', '4', 'C-ID-16 QG-15 the refusals stored nothing and changed no revision');
select is(tap.get_state(:c3) #>> '{value,recallDismissedUntil}', ((current_date - 2) + interval '1 month')::date::text,
  'C-ID-16 the stored date is the last accepted one, never a clamped value');

-- Owner-only (BR-025).
select is(tap.call(:c3, 'select count(*) from public.identity_recall_state'), '1', 'the owner reads her row');
select is(tap.call(:t, 'select count(*) from public.identity_recall_state'), '0',
  'T-010 BR-025 a trainer with a nutrition grant reads no recall row');
select is(tap.get_state(:t), '{"ok": true, "value": null}'::jsonb, 'T-010 the trainer''s own read shows none of the client''s state');
select is(tap.call(:c4, 'select count(*) from public.identity_recall_state'), '0', 'T-010 another account reads no recall row');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', $$ insert into public.identity_recall_state
  (account_id, recall_dismissed_until, last_operation_id) values ('7e000000-0000-4000-8000-0000000000c4', current_date,
  gen_random_uuid()) $$)->>'sqlstate', '42501', 'T-018 a direct insert of a recall row is refused');

-- Outside the health-consent gate: an account without a health consent dismisses.
select is(tap.dismiss(:nc, '7e222000-0000-4000-8000-000000000030', tap.dismissed_on(0)) #>> '{value,revision}', '1',
  'C-ID-16 the dismissal is outside the health-consent gate');

select * from finish();
rollback;
