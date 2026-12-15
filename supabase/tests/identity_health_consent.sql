-- Health consent and the consent gate (WP-065; F-001 Accounts and sign-in; ADR-028, D-487, D-494): T-286..T-290.
-- Synthetic accounts only. Authorization first: an account reads only its own consent rows and writes them only
-- through C-ID-07 and C-ID-08; without a current consent every journal write answers `consent_required` and stores
-- nothing, a delete stays open, and a trainer's goal for a client follows the client's consent.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(36);

select tap.new_account_without_consent('f6500000-0000-4000-8000-0000000000a1', 'consent-new@example.test');
select tap.new_account_without_consent('f6500000-0000-4000-8000-0000000000a2', 'consent-other@example.test');
\set n '''f6500000-0000-4000-8000-0000000000a1'''
\set o '''f6500000-0000-4000-8000-0000000000a2'''

create function tap.give(p_sub uuid, p_op uuid, p_version text default 'ro-2026-12-15b') returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.identity_give_health_consent(%L::uuid, %L)',
    p_op, p_version))->'value';
$$;
create function tap.withdraw(p_sub uuid, p_op uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.identity_withdraw_health_consent(%L::uuid)', p_op))
    ->'value';
$$;
create function tap.water(p_sub uuid, p_op uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_water(%L::uuid, %L::jsonb)', p_op,
    '{"journalDate":"2026-12-15","amountMl":250,"entryZone":"Europe/Bucharest"}'))->'value';
$$;
create function tap.water_del(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_deleted boolean) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub, format(
    'select public.food_set_water_deleted(%L::uuid, %L::uuid, %L::int, %L::boolean)', p_op, p_id, p_base, p_deleted))
    ->'value';
$$;
create function tap.rows(p_sub uuid, p_sql text) returns text language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql)->>'value';
$$;

-- T-290 (AC-F001-09) authorization first: no direct insert or update by an API role; own rows only.
select is(tap.as_role('authenticated', :n, format($q$ insert into public.identity_health_consents
    (account_id, text_version, created_operation_id) values (%L::uuid, 'ro-2026-12-15', gen_random_uuid()) returning 1 $q$,
    :n))->>'sqlstate', '42501', 'T-290 an account cannot insert a consent row directly');
select is(tap.as_role('anon', null, 'select count(*)::int from public.identity_health_consents')->>'sqlstate', '42501',
  'T-290 anon cannot read consent rows');
select is(tap.as_role('authenticated', :n, $q$ update public.identity_health_consents set withdrawn_at = now()
    returning 1 $q$)->>'sqlstate', '42501', 'T-290 an account cannot change a consent row directly');
select is(tap.as_role('authenticated', :n, $q$ delete from public.identity_health_consents returning 1 $q$)->>'sqlstate',
  '42501', 'T-290 an account cannot delete a consent row directly');

-- T-287 (AC-F001-06): without consent, each kind of journal write answers consent_required and stores nothing.
select is(tap.water(:n, 'f6500000-0000-4000-8000-000000000001')#>> '{error,kind}', 'consent_required',
  'T-287 a water save without consent is refused');
select is(tap.rows(:n, 'select count(*)::int from public.food_water_entries'), '0', 'T-287 no water entry is stored');
select is((select count(*)::int from public.platform_operations
    where operation_id = 'f6500000-0000-4000-8000-000000000001'), 0, 'T-287 no receipt is written for the refusal');
select is(tap.as_role('authenticated', :n, format('select public.food_save_entry(%L::uuid, %L::jsonb)',
    'f6500000-0000-4000-8000-000000000002', '{}'))#>> '{value,error,kind}', 'consent_required',
  'T-287 a food entry save without consent is refused before validation');
select is(tap.as_role('authenticated', :n, format('select public.strength_create_exercise(%L::uuid, %L)',
    'f6500000-0000-4000-8000-000000000003', 'Genuflexiuni'))#>> '{value,error,kind}', 'consent_required',
  'T-287 a strength command without consent is refused');
select is(tap.rows(:n, 'select count(*)::int from public.strength_exercises'), '0', 'T-287 no exercise is stored');
select is(tap.as_role('authenticated', :n, format('select public.transfer_import_batch(%L::uuid, %L::jsonb)',
    'f6500000-0000-4000-8000-000000000004', 'null'))#>> '{value,error,kind}', 'consent_required',
  'T-287 an import without consent is refused');
select is(tap.as_role('authenticated', :n, format('select public.identity_update_display_name(%L::uuid, %L)',
    'f6500000-0000-4000-8000-000000000005', 'Ana'))#>> '{value,ok}', 'true',
  'T-287 a profile command is not gated');

-- T-286 (AC-F001-05): giving consent stores one record with the text version and time; a stale version is refused.
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000010', 'ro-2026-01-01')#>> '{error,kind}', 'invalid',
  'T-286 a stale text version is refused');
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000010', 'ro-2026-01-01')#>> '{error,code}', 'stale',
  'T-286 the refusal names the stale text');
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000013', 'ro-2026-12-15')#>> '{error,code}', 'stale',
  'T-286 the draft text version is stale once the approved text replaced it (D-502)');
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000011')#>> '{ok}', 'true', 'T-286 consent is given');
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000011')#>> '{value,textVersion}', 'ro-2026-12-15b',
  'T-286 the same operation id answers the same record');
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000012')#>> '{ok}', 'true',
  'T-286 giving consent again while it is current answers the current record');
select is(tap.rows(:n, $$ select jsonb_build_object('rows', count(*), 'version', min(text_version),
    'timed', bool_and(given_at is not null), 'current', bool_and(withdrawn_at is null))::text
    from public.identity_health_consents $$),
  '{"rows": 1, "timed": true, "current": true, "version": "ro-2026-12-15b"}', 'T-286 one current record is stored');
select is(tap.rows(:o, 'select count(*)::int from public.identity_health_consents'), '0',
  'T-290 another account reads none of these rows');

-- T-287: the refused operation id is accepted once after consent (BR-019).
select is(tap.water(:n, 'f6500000-0000-4000-8000-000000000001')#>> '{ok}', 'true',
  'T-287 the refused operation id is accepted after consent');
select is(tap.water(:n, 'f6500000-0000-4000-8000-000000000001')#>> '{ok}', 'true', 'T-287 a repeat replays the answer');
select is(tap.rows(:n, 'select count(*)::int from public.food_water_entries'), '1', 'T-287 one water entry is stored');

-- T-288 (AC-F001-07): after a withdrawal writes are refused, reads stay, a delete stays open, a restore is a write.
select is(tap.withdraw(:n, 'f6500000-0000-4000-8000-000000000020')#>> '{ok}', 'true', 'T-288 consent is withdrawn');
select is(tap.water(:n, 'f6500000-0000-4000-8000-000000000001')#>> '{ok}', 'true',
  'T-288 an operation confirmed before the withdrawal replays its stored answer');
select is(tap.water(:n, 'f6500000-0000-4000-8000-000000000021')#>> '{error,kind}', 'consent_required',
  'T-288 a new write after the withdrawal is refused');
select is(tap.water_del(:n, 'f6500000-0000-4000-8000-000000000022',
    (select id from public.food_water_entries where client_id = :n), 1, true)#>> '{ok}', 'true',
  'T-288 deleting an entry after the withdrawal succeeds');
select is(tap.water_del(:n, 'f6500000-0000-4000-8000-000000000023',
    (select id from public.food_water_entries where client_id = :n), 2, false)#>> '{error,kind}', 'consent_required',
  'T-288 restoring an entry after the withdrawal is refused');
select is(tap.rows(:n, $$ select count(*)::int from public.identity_health_consents where withdrawn_at is not null $$),
  '1', 'T-288 the record keeps its withdrawal time and stays readable to its owner');
select is(tap.withdraw(:n, 'f6500000-0000-4000-8000-000000000024')#>> '{error,kind}', 'not_found',
  'T-288 withdrawing with no current consent answers not_found');

-- T-289 (AC-F001-08): the trainer's goal for C4 (nutrition shared) follows C4's consent.
select tap.withdraw(:c4, 'f6500000-0000-4000-8000-000000000030');
select is(tap.as_role('authenticated', :t, format('select public.food_set_trainer_goal(%L::uuid, %L::uuid, %L::jsonb)',
    'f6500000-0000-4000-8000-000000000031', :c4,
    '{"energy":{"value":"2200","unit":"kcal"},"effectiveFrom":"2026-12-08"}'))#>> '{value,error,kind}',
  'consent_required', 'T-289 a trainer goal for a client without current consent is refused');
select is((select count(*)::int from public.food_goals where client_id = :c4 and set_by = :t), 0,
  'T-289 no trainer goal is stored');
select is((select count(*)::int from public.platform_operations
    where operation_id = 'f6500000-0000-4000-8000-000000000031'), 0, 'T-289 no receipt is written for the refusal');
select is(tap.as_role('authenticated', :t, format('select public.food_set_trainer_goal(%L::uuid, %L::uuid, %L::jsonb)',
    'f6500000-0000-4000-8000-000000000034', :n,
    '{"energy":{"value":"2200","unit":"kcal"},"effectiveFrom":"2026-12-08"}'))#>> '{value,error,kind}',
  'denied', 'T-289 without a grant the answer is denied, whatever the account''s consent (F-003)');
select is(tap.give(:c4, 'f6500000-0000-4000-8000-000000000032')#>> '{ok}', 'true', 'T-289 the client gives consent again');
select is(tap.as_role('authenticated', :t, format('select public.food_set_trainer_goal(%L::uuid, %L::uuid, %L::jsonb)',
    'f6500000-0000-4000-8000-000000000031', :c4,
    '{"energy":{"value":"2200","unit":"kcal"},"effectiveFrom":"2026-12-08"}'))#>> '{value,ok}',
  'true', 'T-289 the refused goal is stored once consent is given again');

select * from finish();
rollback;
